using System.IO.Compression;
using System.Text;
using System.Text.Json;
using DijitalAtolye.Content.API.Bundles;
using FluentAssertions;

namespace DijitalAtolye.Content.Tests;

public sealed class ChunkedUploadStoreTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), $"da-chunk-tests-{Guid.NewGuid():N}");
    private readonly ChunkedUploadStore _store;
    private readonly Guid _user = Guid.NewGuid();

    public ChunkedUploadStoreTests()
    {
        _store = new ChunkedUploadStore(_root);
    }

    public void Dispose()
    {
        if (Directory.Exists(_root))
            Directory.Delete(_root, recursive: true);
    }

    [Fact]
    public void Create_splits_size_into_8_MiB_chunks()
    {
        var session = _store.Create(_user, "oyun.zip", 20L * 1024 * 1024 + 5, "Game");

        session.ChunkSize.Should().Be(8 * 1024 * 1024);
        session.ChunkCount.Should().Be(3);
        ChunkedUploadStore.ExpectedLength(session, 0).Should().Be(8 * 1024 * 1024);
        ChunkedUploadStore.ExpectedLength(session, 2).Should().Be(4L * 1024 * 1024 + 5);
        _store.MissingChunks(session).Should().Equal(0, 1, 2);
    }

    [Fact]
    public async Task Chunks_written_out_of_order_reassemble_into_the_original_file()
    {
        var original = new byte[ChunkedUploadStore.ChunkSize * 2 + 1234];
        new Random(42).NextBytes(original);
        var session = _store.Create(_user, "oyun.zip", original.Length, null);

        foreach (var index in new[] { 2, 0, 1 })
            await _store.WriteChunkAsync(session, index, Slice(original, session, index), CancellationToken.None);

        _store.MissingChunks(session).Should().BeEmpty();
        await using var assembled = _store.BeginComplete(session);
        using var ms = new MemoryStream();
        await assembled.CopyToAsync(ms);
        ms.ToArray().Should().Equal(original);
    }

    [Fact]
    public async Task Resending_a_chunk_overwrites_it()
    {
        var session = _store.Create(_user, "oyun.zip", 10, null);
        await _store.WriteChunkAsync(session, 0, new MemoryStream(new byte[10]), CancellationToken.None);
        await _store.WriteChunkAsync(session, 0, new MemoryStream(Enumerable.Repeat((byte)7, 10).ToArray()), CancellationToken.None);

        await using var assembled = _store.BeginComplete(session);
        var bytes = new byte[10];
        await assembled.ReadExactlyAsync(bytes);
        bytes.Should().OnlyContain(b => b == 7);
    }

    [Theory]
    [InlineData(9, "eksik")]
    [InlineData(11, "büyük")]
    public async Task Chunk_with_wrong_length_is_rejected_and_not_marked(int length, string message)
    {
        var session = _store.Create(_user, "oyun.zip", 10, null);

        var act = () => _store.WriteChunkAsync(session, 0, new MemoryStream(new byte[length]), CancellationToken.None);

        await act.Should().ThrowAsync<ChunkedUploadException>().WithMessage($"*{message}*");
        _store.MissingChunks(session).Should().Equal(0);
    }

    [Fact]
    public async Task Chunk_index_out_of_range_is_rejected()
    {
        var session = _store.Create(_user, "oyun.zip", 10, null);

        var act = () => _store.WriteChunkAsync(session, 1, new MemoryStream(new byte[10]), CancellationToken.None);

        await act.Should().ThrowAsync<ChunkedUploadException>();
    }

    [Fact]
    public void Complete_with_missing_chunks_fails()
    {
        var session = _store.Create(_user, "oyun.zip", ChunkedUploadStore.ChunkSize + 1, null);

        var act = () => _store.BeginComplete(session);

        act.Should().Throw<ChunkedUploadException>().WithMessage("*2 parça eksik*");
    }

    [Fact]
    public async Task Session_can_only_be_completed_once()
    {
        var session = _store.Create(_user, "oyun.zip", 4, null);
        await _store.WriteChunkAsync(session, 0, new MemoryStream(new byte[4]), CancellationToken.None);
        await using var first = _store.BeginComplete(session);

        var act = () => _store.BeginComplete(session);

        act.Should().Throw<ChunkedUploadException>().Which.Conflict.Should().BeTrue();
    }

    [Fact]
    public void Session_is_invisible_to_other_users_and_gone_after_delete()
    {
        var session = _store.Create(_user, "oyun.zip", 4, null);

        _store.Find(session.Id, Guid.NewGuid()).Should().BeNull();
        _store.Find(session.Id, _user).Should().NotBeNull();

        _store.Delete(session.Id);
        _store.Find(session.Id, _user).Should().BeNull();
    }

    [Fact]
    public void DeleteOlderThan_removes_only_stale_sessions()
    {
        var stale = _store.Create(_user, "eski.zip", 4, null);
        var fresh = _store.Create(_user, "yeni.zip", 4, null);
        Directory.SetCreationTimeUtc(Path.Combine(_root, stale.Id.ToString("N")), DateTime.UtcNow.AddHours(-7));

        _store.DeleteOlderThan(ChunkedUploadJanitorAge).Should().Be(1);

        _store.Find(stale.Id, _user).Should().BeNull();
        _store.Find(fresh.Id, _user).Should().NotBeNull();
    }

    [Fact]
    public async Task Reassembled_sample_bundle_passes_validation()
    {
        var zip = CreateValidZip();
        var session = _store.Create(_user, "oyun.zip", zip.Length, "Game");
        await _store.WriteChunkAsync(session, 0, new MemoryStream(zip), CancellationToken.None);

        await using var assembled = _store.BeginComplete(session);
        var result = await BundleValidator.ValidateAsync(assembled, session.FileName, null, CancellationToken.None);

        result.SizeBytes.Should().Be(zip.Length);
        result.ManifestTitle.Should().Be("Parçalı");
    }

    private static readonly TimeSpan ChunkedUploadJanitorAge = TimeSpan.FromHours(6);

    private static MemoryStream Slice(byte[] data, ChunkedUploadSession session, int index)
    {
        var offset = index * session.ChunkSize;
        return new MemoryStream(data, offset, (int)ChunkedUploadStore.ExpectedLength(session, index));
    }

    private static byte[] CreateValidZip()
    {
        using var ms = new MemoryStream();
        using (var archive = new ZipArchive(ms, ZipArchiveMode.Create, true))
        {
            using (var w = archive.CreateEntry("manifest.json").Open())
                w.Write(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new { entry = "index.html", title = "Parçalı", version = "1.0.0" })));
            using (var w = archive.CreateEntry("index.html").Open())
                w.Write(Encoding.UTF8.GetBytes("<html></html>"));
        }
        return ms.ToArray();
    }
}

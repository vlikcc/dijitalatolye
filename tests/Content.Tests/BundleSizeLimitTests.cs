using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using DijitalAtolye.Content.API.Bundles;
using FluentAssertions;

namespace DijitalAtolye.Content.Tests;

public sealed class BundleSizeLimitTests
{
    private const long Mb = 1024 * 1024;

    [Theory]
    [InlineData("oyun.zip", 500 * Mb)]
    [InlineData("OYUN.ZIP", 500 * Mb)]
    [InlineData(".zip", 500 * Mb)]
    [InlineData("oyun.html", 50 * Mb)]
    [InlineData("oyun.htm", 50 * Mb)]
    public void MaxBytesFor_gives_500_MB_for_zip_and_50_MB_for_html(string name, long expected)
    {
        BundleLimits.MaxBytesFor(name).Should().Be(expected);
    }

    [Fact]
    public void Request_limit_leaves_room_for_multipart_overhead()
    {
        BundleLimits.MaxRequestBytes.Should().BeGreaterThan(BundleLimits.MaxZipBytes);
    }

    [Fact]
    public async Task Zip_over_500_MB_is_rejected_before_reading_contents()
    {
        await using var huge = new SizedStream(BundleLimits.MaxZipBytes + 1);

        var act = () => BundleValidator.ValidateAsync(huge, "oyun.zip", null, CancellationToken.None);

        await act.Should().ThrowAsync<BundleValidationException>().WithMessage("*500 MB*");
        huge.BytesRead.Should().Be(0);
    }

    [Fact]
    public async Task Html_over_50_MB_is_rejected()
    {
        await using var big = new SizedStream(BundleLimits.MaxHtmlBytes + 1);

        var act = () => BundleValidator.ValidateAsync(big, "oyun.html", null, CancellationToken.None);

        await act.Should().ThrowAsync<BundleValidationException>().WithMessage("*50 MB*");
    }

    [Fact]
    public async Task Zip_in_temp_file_validates_with_correct_hash_and_size()
    {
        var zipBytes = CreateValidZip();
        await using var file = await TempBundleFile.CopyFromAsync(new MemoryStream(zipBytes), CancellationToken.None);

        var result = await BundleValidator.ValidateAsync(file, "oyun.zip", null, CancellationToken.None);

        result.SizeBytes.Should().Be(zipBytes.Length);
        result.Sha256.Should().Be(Convert.ToHexString(SHA256.HashData(zipBytes)).ToLowerInvariant());
        result.ManifestTitle.Should().Be("Test Title");
    }

    [Fact]
    public async Task Temp_file_is_deleted_when_disposed()
    {
        string path;
        await using (var file = await TempBundleFile.CopyFromAsync(new MemoryStream([1, 2, 3]), CancellationToken.None))
        {
            path = file.Name;
            File.Exists(path).Should().BeTrue();
            file.Position.Should().Be(0);
        }

        File.Exists(path).Should().BeFalse();
    }

    private static byte[] CreateValidZip()
    {
        using var ms = new MemoryStream();
        using (var archive = new ZipArchive(ms, ZipArchiveMode.Create, true))
        {
            using (var w = archive.CreateEntry("manifest.json").Open())
            {
                w.Write(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new { entry = "index.html", title = "Test Title", version = "1.0.0" })));
            }
            using (var w = archive.CreateEntry("index.html").Open())
            {
                w.Write(Encoding.UTF8.GetBytes("<html><body>ok</body></html>"));
            }
        }
        return ms.ToArray();
    }

    /// <summary>Bayt ayırmadan belirli bir uzunluk bildiren akış; okunan bayt sayısını sayar.</summary>
    private sealed class SizedStream(long length) : Stream
    {
        public long BytesRead { get; private set; }
        public override bool CanRead => true;
        public override bool CanSeek => true;
        public override bool CanWrite => false;
        public override long Length => length;
        public override long Position { get; set; }

        public override int Read(byte[] buffer, int offset, int count)
        {
            var n = (int)Math.Min(count, Math.Max(0, length - Position));
            Array.Clear(buffer, offset, n);
            Position += n;
            BytesRead += n;
            return n;
        }

        public override long Seek(long offset, SeekOrigin origin) => Position = origin switch
        {
            SeekOrigin.Begin => offset,
            SeekOrigin.Current => Position + offset,
            _ => length + offset,
        };

        public override void Flush() { }
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }
}

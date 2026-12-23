using DijitalAtolye.Content.API.Bundles;
using FluentAssertions;

namespace DijitalAtolye.Content.Tests;

public sealed class BundleUploadContentTypeTests
{
    private const long FiveMb = 5L * 1024 * 1024;

    [Theory]
    [InlineData("application/javascript; charset=utf-8", FiveMb - 1, "application/javascript; charset=utf-8")]
    [InlineData("application/javascript; charset=utf-8", FiveMb, "application/javascript")]
    [InlineData("text/html; charset=utf-8", 28L * 1024 * 1024, "text/html")]
    [InlineData("audio/mpeg", 28L * 1024 * 1024, "audio/mpeg")]
    public void Charset_is_dropped_only_for_multipart_uploads(string contentType, long length, string expected) =>
        BundleExtractor.ContentTypeForUpload(contentType, length).Should().Be(expected);
}

namespace DijitalAtolye.Search.API.Domain;

public sealed class ContentSearchDocument
{
    public Guid Id { get; set; }
    public Guid ContentId { get; set; }
    public required string Title { get; set; }
    public string? Description { get; set; }
    public required string Slug { get; set; }
    /// <summary>İçerik türü: Game | DigitalContent | EBook (keyword filtresi).</summary>
    public string? Type { get; set; }
    public IReadOnlyCollection<string> Subjects { get; set; } = [];
    public IReadOnlyCollection<int> GradeLevels { get; set; } = [];
    public IReadOnlyCollection<string> OutcomeCodes { get; set; } = [];
    public IReadOnlyCollection<string> Tags { get; set; } = [];
    public string? GameKind { get; set; }
    public string? Theme { get; set; }
    public string? Topic { get; set; }
    /// <summary>Yazarın kullanıcı kimliği, tiresiz ("N") biçimde — yazar adı güncellemelerinde belgeleri bulmak için.</summary>
    public string? AuthorUserId { get; set; }
    public string? AuthorName { get; set; }
    public DateTime PublishedAt { get; set; }
    public int Views { get; set; }
    public int Likes { get; set; }
    public double Popularity { get; set; }
    /// <summary>Kapak görseli var mı; görsel Content servisindeki GET /contents/{ContentId}/cover adresinden alınır.</summary>
    public bool HasCover { get; set; }
}

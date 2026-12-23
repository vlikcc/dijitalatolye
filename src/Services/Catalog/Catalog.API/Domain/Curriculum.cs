using System.Text.Json;

namespace DijitalAtolye.Catalog.API.Domain;

public sealed record CurriculumTheme(string Name, IReadOnlyList<string> Topics);

public sealed record CurriculumEntry(
    string GradeCode, string SubjectCode, string SubjectName, IReadOnlyList<CurriculumTheme> Themes);

/// <summary>
/// TYMM sınıf → ders → tema/ünite → konu ağacı. Salt okunur başvuru verisidir; Seed/tymm-curriculum.json
/// dosyasından yüklenir (scripts/import-kazanimlar/tymm_konular.py üretir).
/// </summary>
public sealed class Curriculum
{
    private readonly ILookup<string, CurriculumEntry> _byGrade;

    public Curriculum(IEnumerable<CurriculumEntry> entries) => _byGrade = entries.ToLookup(e => e.GradeCode);

    public static Curriculum Load(string path)
    {
        using var stream = File.OpenRead(path);
        return new Curriculum(JsonSerializer.Deserialize<List<CurriculumEntry>>(
            stream, new JsonSerializerOptions(JsonSerializerDefaults.Web)) ?? []);
    }

    /// <summary>Dersin kendi programı bulunan 1-12 sınıf seviyeleri (seçmeli programlar hariç).</summary>
    public IEnumerable<int> GradesOf(string subjectCode) => _byGrade
        .Where(g => g.Any(e => string.Equals(e.SubjectCode, subjectCode, StringComparison.OrdinalIgnoreCase)))
        .Select(g => int.TryParse(g.Key, out var n) ? n : 0)
        .Where(n => n is >= 1 and <= 12);

    /// <summary>
    /// Dersin (ad veya kod) verilen sınıftaki temaları, program sırasıyla. 5-8 ve 9-12. sınıflar kademenin
    /// seçmeli programlarını da içerir. Sınıf verilmezse tüm sınıflar; aynı adlı temaların konuları birleşir.
    /// </summary>
    public IReadOnlyList<CurriculumTheme> ThemesOf(string subject, int? grade)
    {
        var s = subject.Trim();
        var codes = grade is null
            ? _byGrade.Select(g => g.Key)
            : new[] { grade.Value.ToString(System.Globalization.CultureInfo.InvariantCulture), GradeScopes.ElectiveCodeFor(grade.Value) }
                .OfType<string>();
        return codes
            .SelectMany(c => _byGrade[c])
            .Where(e => string.Equals(e.SubjectName, s, StringComparison.OrdinalIgnoreCase)
                || string.Equals(e.SubjectCode, s, StringComparison.OrdinalIgnoreCase))
            .SelectMany(e => e.Themes)
            .GroupBy(t => t.Name)
            .Select(g => new CurriculumTheme(g.Key, g.SelectMany(t => t.Topics).Distinct().ToList()))
            .ToList();
    }
}

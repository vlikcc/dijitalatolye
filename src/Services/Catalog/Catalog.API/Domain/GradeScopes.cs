namespace DijitalAtolye.Catalog.API.Domain;

/// <summary>
/// Belirli bir sınıfa bağlı olmayan (seçmeli) öğretim programlarının sınıf kodları ve
/// 1-12. sınıf sorgularına nasıl dahil edildikleri.
/// </summary>
/// <remarks>
/// TYMM'de ortaokul seçmeli dersleri 5-8., ortaöğretim seçmeli dersleri 9-12. sınıflar için tek program
/// olarak yayımlanır. Kazanım kodları sınıf içermediğinden bu dersler ayrı bir "sınıf" altında tutulur;
/// öğretmen ya da AI örneğin 6. sınıf + "Robotik Kodlama" seçtiğinde bu kazanımlar da döner.
/// </remarks>
public static class GradeScopes
{
    public const string MiddleSchoolElective = "ortaokul-secmeli";
    public const string HighSchoolElective = "lise-secmeli";

    /// <summary>Verilen sınıf seviyesinin (Grade.Id 1-12) kapsandığı seçmeli sınıf kodu.</summary>
    public static string? ElectiveCodeFor(int grade) => grade switch
    {
        >= 5 and <= 8 => MiddleSchoolElective,
        >= 9 and <= 12 => HighSchoolElective,
        _ => null,
    };

    /// <summary>Bir sınıf kaydının hangi 1-12 sınıf seviyelerine uygulandığı.</summary>
    public static IEnumerable<int> LevelsOf(Grade grade) => grade.Code switch
    {
        MiddleSchoolElective => Enumerable.Range(5, 4),
        HighSchoolElective => Enumerable.Range(9, 4),
        _ when int.TryParse(grade.Code, out var n) && n is >= 1 and <= 12 => [n],
        _ => [],
    };
}

namespace DijitalAtolye.Content.API.Domain;

/// <summary>Kademeler ve kapsadıkları sınıf seviyeleri (0 = okul öncesi).</summary>
public static class EducationStages
{
    private static readonly (string Name, int[] Grades)[] Stages =
    [
        ("Okul Öncesi", [0]),
        ("İlkokul", [1, 2, 3, 4]),
        ("Ortaokul", [5, 6, 7, 8]),
        ("Lise", [9, 10, 11, 12]),
    ];

    /// <summary>Adı bilinen kademelerin sınıfları, sıralı; bilinmeyen adlar atlanır.</summary>
    public static IReadOnlyList<int> GradesOf(IEnumerable<string> stageNames)
    {
        var names = stageNames.Select(n => n.Trim()).ToHashSet(StringComparer.OrdinalIgnoreCase);
        return Stages.Where(s => names.Contains(s.Name)).SelectMany(s => s.Grades).ToList();
    }
}

namespace DijitalAtolye.Catalog.API.Domain;

/// <summary>
/// Haftalık ders çizelgesindeki temel dersler. Filtre ve formlar yalnızca bunları listeler; seçmeli dersler ile
/// müzik/spor okulu programları katalogda durur ama öğretmene sunulmaz.
/// </summary>
public static class CoreSubjects
{
    private static readonly HashSet<string> Codes = new(StringComparer.OrdinalIgnoreCase)
    {
        "turkce", "turk-dili-edebiyat", "matematik", "hayat-bilgisi", "fen", "fizik", "kimya", "biyoloji",
        "sosyal", "insan-haklari-vatandaslik-demokrasi", "tarih", "inkilap", "cografya", "felsefe",
        "din", "ingilizce", "trafik-guvenligi", "saglik-bilgisi-ve-trafik-kulturu", "bilisim", "teknoloji-tasarim",
        "gorsel-sanatlar", "muzik", "beden-egitimi-ve-oyun", "beden-egitimi-ve-spor",
        // Okul öncesi içeriklerinin tek "dersi".
        "okul-oncesi",
    };

    public static bool Contains(string code) => Codes.Contains(code);

    /// <summary>Öğretim programı katalogda bulunmayan temel derslerin sınıfları.</summary>
    public static IReadOnlyList<int> ExtraGradesOf(string code) =>
        code == "saglik-bilgisi-ve-trafik-kulturu" ? [9] : [];
}

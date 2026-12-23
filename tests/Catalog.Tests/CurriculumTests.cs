using DijitalAtolye.Catalog.API.Domain;
using FluentAssertions;

namespace DijitalAtolye.Catalog.Tests;

public sealed class CurriculumTests
{
    /// <summary>Gerçek seed dosyası (proje başvurusuyla test çıktısına kopyalanır).</summary>
    private static readonly Curriculum Seed = Curriculum.Load(
        Path.Combine(AppContext.BaseDirectory, "Seed", "tymm-curriculum.json"));

    [Fact]
    public void Seed_gives_themes_and_topics_by_subject_name_or_code()
    {
        var themes = Seed.ThemesOf("Matematik", 5);

        themes.Select(t => t.Name).Should().ContainInOrder("İşlemlerle Cebirsel Düşünme", "Geometrik Şekiller");
        themes.Single(t => t.Name == "Geometrik Şekiller").Topics.Should().Contain("Açı Ölçme");
        Seed.ThemesOf("matematik", 5).Should().HaveSameCount(themes);
        Seed.ThemesOf("Yok Böyle Ders", 5).Should().BeEmpty();
    }

    [Fact]
    public void Seed_covers_every_grade_and_topics_fit_content_field()
    {
        for (var grade = 1; grade <= 12; grade++)
            Seed.ThemesOf(grade <= 8 ? "Türkçe" : "Türk Dili ve Edebiyatı", grade).Should().NotBeEmpty($"{grade}. sınıf");
        Seed.ThemesOf("Matematik", null).SelectMany(t => t.Topics).Should().OnlyContain(t => t.Length <= 200);
    }

    [Fact]
    public void Core_subjects_have_grades_and_themes_in_seed()
    {
        Seed.GradesOf("turk-dili-edebiyat").Should().BeEquivalentTo([9, 10, 11, 12]);
        Seed.GradesOf("din").Should().BeEquivalentTo(Enumerable.Range(4, 9));
        Seed.ThemesOf("Din Kültürü ve Ahlak Bilgisi", 5).Select(x => x.Name).Should().Contain("Kur’an-ı Kerim");
        CoreSubjects.Contains("din").Should().BeTrue();
        CoreSubjects.Contains("robotik-kodlama").Should().BeFalse();
    }

    [Fact]
    public void Electives_are_included_and_same_named_themes_are_merged()
    {
        var c = new Curriculum(
        [
            new("6", "x", "X", [new("A", ["1", "2"])]),
            new(GradeScopes.MiddleSchoolElective, "x", "X", [new("A", ["2", "3"]), new("B", [])]),
            new("9", "x", "X", [new("C", [])]),
        ]);

        c.ThemesOf("X", 6).Select(t => t.Name).Should().Equal("A", "B");
        c.ThemesOf("X", 6)[0].Topics.Should().Equal("1", "2", "3");
        c.ThemesOf("X", null).Should().HaveCount(3);
    }
}

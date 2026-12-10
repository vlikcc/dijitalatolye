using DijitalAtolye.Catalog.API.Domain;
using DijitalAtolye.Catalog.API.Persistence;
using Microsoft.EntityFrameworkCore;

namespace DijitalAtolye.Catalog.API.Import;

public sealed class MebCatalogImporter
{
    private readonly CatalogDbContext _db;

    public MebCatalogImporter(CatalogDbContext db) => _db = db;

    /// <summary>
    /// Satırları idempotent biçimde içe aktarır: eksik sınıf/ders/ünite oluşturulur, kodu zaten olan
    /// kazanım atlanır (mevcut kayıtlar güncellenmez). Sorgular satır başına değil, baştan bir kez yapılır.
    /// </summary>
    public async Task<MebImportResult> ImportAsync(IReadOnlyList<MebImportRow> rows, CancellationToken ct)
    {
        var grades = await _db.Grades.ToDictionaryAsync(g => g.Code, ct);
        var subjects = await _db.Subjects.ToDictionaryAsync(s => s.Code, ct);
        var existingUnits = await _db.Units.ToListAsync(ct);
        var units = existingUnits
            .GroupBy(u => (u.SubjectId, u.GradeId, u.Name))
            .ToDictionary(g => g.Key, g => g.First());
        var maxOrder = existingUnits
            .GroupBy(u => (u.SubjectId, u.GradeId))
            .ToDictionary(g => g.Key, g => g.Max(u => u.Order));
        var outcomeCodes = (await _db.Outcomes.Select(o => o.Code).ToListAsync(ct))
            .ToHashSet(StringComparer.Ordinal);
        var nextGradeId = grades.Count == 0 ? 1 : grades.Values.Max(g => g.Id) + 1;

        var imported = 0;
        foreach (var row in rows)
        {
            if (outcomeCodes.Contains(row.OutcomeCode))
                continue;

            if (!grades.TryGetValue(row.GradeCode, out var grade))
            {
                var (name, stage) = DescribeGrade(row.GradeCode);
                grade = new Grade
                {
                    Id = int.TryParse(row.GradeCode, out var gid) && !grades.Values.Any(g => g.Id == gid)
                        ? gid
                        : nextGradeId,
                    Code = row.GradeCode,
                    Name = name,
                    EducationStage = stage,
                };
                nextGradeId = Math.Max(nextGradeId, grade.Id + 1);
                grades[grade.Code] = grade;
                _db.Grades.Add(grade);
            }

            if (!subjects.TryGetValue(row.SubjectCode, out var subject))
            {
                subject = new Subject { Code = row.SubjectCode, Name = row.SubjectName ?? row.SubjectCode };
                subjects[subject.Code] = subject;
                _db.Subjects.Add(subject);
            }

            if (!units.TryGetValue((subject.Id, grade.Id, row.UnitName), out var unit))
            {
                // (SubjectId, GradeId, Order) unique; kaynak ünite numaraları benzersiz olmayabileceği
                // ve birleşen kaynaklarda çakışabileceği için sıradaki boş order'ı ata.
                var order = maxOrder.GetValueOrDefault((subject.Id, grade.Id)) + 1;
                maxOrder[(subject.Id, grade.Id)] = order;
                unit = new Unit { SubjectId = subject.Id, GradeId = grade.Id, Name = row.UnitName, Order = order };
                units[(subject.Id, grade.Id, row.UnitName)] = unit;
                _db.Units.Add(unit);
            }

            _db.Outcomes.Add(new Outcome
            {
                UnitId = unit.Id,
                Code = row.OutcomeCode,
                Description = row.OutcomeDescription,
            });
            outcomeCodes.Add(row.OutcomeCode);
            imported++;

            if (imported % 1000 == 0)
                await _db.SaveChangesAsync(ct);
        }

        await _db.SaveChangesAsync(ct);
        return new MebImportResult(imported, rows.Count);
    }

    /// <summary>
    /// Öğretim programı olan tüm dersleri ekler (kazanımı henüz olmayan dersler dahil); mevcut dersler
    /// (ad, içeriklerde ders adı olarak saklandığı için) değiştirilmez.
    /// </summary>
    public async Task<int> EnsureSubjectsAsync(IReadOnlyList<MebSubjectRow> rows, CancellationToken ct)
    {
        var codes = (await _db.Subjects.Select(s => s.Code).ToListAsync(ct)).ToHashSet(StringComparer.Ordinal);
        var names = (await _db.Subjects.Select(s => s.Name).ToListAsync(ct)).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var added = 0;
        foreach (var row in rows)
        {
            if (string.IsNullOrWhiteSpace(row.Code) || string.IsNullOrWhiteSpace(row.Name))
                continue;
            if (codes.Contains(row.Code) || names.Contains(row.Name))
                continue;
            _db.Subjects.Add(new Subject { Code = row.Code, Name = row.Name });
            codes.Add(row.Code);
            names.Add(row.Name);
            added++;
        }
        await _db.SaveChangesAsync(ct);
        return added;
    }

    /// <summary>Sayısal olmayan sınıf kodlarının görünen adını düzeltir (eski import "hazirlik. Sınıf" yazıyordu).</summary>
    public async Task FixGradeNamesAsync(CancellationToken ct)
    {
        foreach (var code in new[] { "hazirlik", "okul-oncesi", GradeScopes.MiddleSchoolElective, GradeScopes.HighSchoolElective })
        {
            var (name, stage) = DescribeGrade(code);
            await _db.Grades
                .Where(g => g.Code == code && g.Name != name)
                .ExecuteUpdateAsync(s => s.SetProperty(g => g.Name, name).SetProperty(g => g.EducationStage, stage), ct);
        }
    }

    internal static (string Name, string? Stage) DescribeGrade(string code) => code switch
    {
        "hazirlik" => ("Hazırlık Sınıfı", "Lise"),
        "okul-oncesi" => ("Okul Öncesi", "Okul Öncesi"),
        GradeScopes.MiddleSchoolElective => ("Ortaokul Seçmeli Dersler", "Ortaokul"),
        GradeScopes.HighSchoolElective => ("Lise Seçmeli Dersler", "Lise"),
        _ when int.TryParse(code, out var n) => ($"{n}. Sınıf", n <= 4 ? "İlkokul" : n <= 8 ? "Ortaokul" : "Lise"),
        _ => (code, null),
    };
}

public sealed record MebImportRow(
    string GradeCode,
    string SubjectCode,
    string? SubjectName,
    string UnitName,
    int UnitOrder,
    string OutcomeCode,
    string OutcomeDescription);

public sealed record MebSubjectRow(string Code, string Name);

public sealed record MebImportResult(int Imported, int TotalRows);

namespace DijitalAtolye.Identity.IntegrationTests;

/// <summary>
/// Aynı veritabanını kullanan test sınıfları sırayla çalışır. Her biri kendi uygulamasını açıp migration +
/// seed çalıştırdığı için paralel açılış boş veritabanında rol / admin kaydını iki kez eklemeye çalışır
/// ("RoleNameIndex" ihlali, "Admin seed başarısız").
/// </summary>
[CollectionDefinition(Name)]
public sealed class IdentityDbCollection
{
    public const string Name = "identity-db";
}

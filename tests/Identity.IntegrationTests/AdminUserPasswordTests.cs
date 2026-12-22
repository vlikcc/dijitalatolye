using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using FluentAssertions;
using Npgsql;

namespace DijitalAtolye.Identity.IntegrationTests;

/// <summary>Admin'in Editör hesaplarına yeni şifre belirlemesi (POST /admin/users/{id}/password).</summary>
[Collection(IdentityDbCollection.Name)]
public sealed class AdminUserPasswordTests
{
    // Testing ortamında IdentitySeeder'ın oluşturduğu admin.
    private const string AdminEmail = "admin@dijitalatolye.local";
    private const string AdminPassword = "Admin123!";
    private const string OldPassword = "Eski1234!Aa";
    private const string NewPassword = "Yeni5678!Bb";

    private static bool PostgresAvailable()
    {
        try
        {
            var cs = Environment.GetEnvironmentVariable("ConnectionStrings__Test")
                ?? "Host=127.0.0.1;Port=5432;Database=identity_test;Username=gha_test";
            using var conn = new NpgsqlConnection(cs);
            conn.Open();
            return true;
        }
        catch
        {
            return false;
        }
    }

    [Fact]
    public async Task Admin_sets_new_password_for_editor()
    {
        if (!PostgresAvailable())
            return;

        await using var factory = new IdentityWebAppFactory();
        using var client = factory.CreateClient();
        var adminToken = await LoginAsync(client, AdminEmail, AdminPassword);
        var (editorId, editorEmail) = await CreateUserAsync(client, adminToken, makeEditor: true);

        // Editörün açık bir oturumu ve hatalı denemelerden kalan kilidi olsun.
        var editorLogin = await client.PostAsJsonAsync("/auth/login", new { email = editorEmail, password = OldPassword });
        var editorCookie = RefreshCookie(editorLogin);
        for (var i = 0; i < 5; i++)
        {
            await client.PostAsJsonAsync("/auth/login", new { email = editorEmail, password = "Yanlis999!" });
        }
        (await client.PostAsJsonAsync("/auth/login", new { email = editorEmail, password = OldPassword }))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden, "hesap hatalı denemelerle kilitlendi");
        (await ListAsync(client, adminToken, editorEmail)).Single().IsLockedOut.Should().BeTrue();

        var set = await PostAsync(client, adminToken, $"/admin/users/{editorId}/password", new { newPassword = NewPassword });
        set.StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await client.PostAsJsonAsync("/auth/login", new { email = editorEmail, password = NewPassword }))
            .StatusCode.Should().Be(HttpStatusCode.OK, "yeni şifre geçerli ve kilit kalkmış olmalı");
        (await client.PostAsJsonAsync("/auth/login", new { email = editorEmail, password = OldPassword }))
            .StatusCode.Should().Be(HttpStatusCode.Unauthorized, "eski şifre artık geçersiz");
        (await ListAsync(client, adminToken, editorEmail)).Single().IsLockedOut.Should().BeFalse();

        var refresh = new HttpRequestMessage(HttpMethod.Post, "/auth/refresh") { Content = JsonContent.Create(new { }) };
        refresh.Headers.Add("Cookie", editorCookie);
        (await client.SendAsync(refresh)).StatusCode.Should().Be(HttpStatusCode.Unauthorized, "eski oturumlar kapatılır");
    }

    [Fact]
    public async Task Weak_password_is_rejected_with_reason()
    {
        if (!PostgresAvailable())
            return;

        await using var factory = new IdentityWebAppFactory();
        using var client = factory.CreateClient();
        var adminToken = await LoginAsync(client, AdminEmail, AdminPassword);
        var (editorId, editorEmail) = await CreateUserAsync(client, adminToken, makeEditor: true);

        var set = await PostAsync(client, adminToken, $"/admin/users/{editorId}/password", new { newPassword = "kisa" });

        set.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await set.Content.ReadFromJsonAsync<ProblemResponse>())!.Detail.Should().Contain("Şifre en az 8 karakter olmalı.");
        (await client.PostAsJsonAsync("/auth/login", new { email = editorEmail, password = OldPassword }))
            .StatusCode.Should().Be(HttpStatusCode.OK, "reddedilen istek mevcut şifreyi değiştirmez");
    }

    [Fact]
    public async Task Password_of_non_editor_cannot_be_set()
    {
        if (!PostgresAvailable())
            return;

        await using var factory = new IdentityWebAppFactory();
        using var client = factory.CreateClient();
        var adminToken = await LoginAsync(client, AdminEmail, AdminPassword);
        var (teacherId, teacherEmail) = await CreateUserAsync(client, adminToken, makeEditor: false);

        var set = await PostAsync(client, adminToken, $"/admin/users/{teacherId}/password", new { newPassword = NewPassword });

        set.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await client.PostAsJsonAsync("/auth/login", new { email = teacherEmail, password = OldPassword }))
            .StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Password_of_admin_cannot_be_set()
    {
        if (!PostgresAvailable())
            return;

        await using var factory = new IdentityWebAppFactory();
        using var client = factory.CreateClient();
        var adminToken = await LoginAsync(client, AdminEmail, AdminPassword);
        var admin = (await ListAsync(client, adminToken, AdminEmail)).Single();

        var set = await PostAsync(client, adminToken, $"/admin/users/{admin.Id}/password", new { newPassword = NewPassword });

        set.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await client.PostAsJsonAsync("/auth/login", new { email = AdminEmail, password = AdminPassword }))
            .StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Only_admin_can_set_passwords()
    {
        if (!PostgresAvailable())
            return;

        await using var factory = new IdentityWebAppFactory();
        using var client = factory.CreateClient();
        var adminToken = await LoginAsync(client, AdminEmail, AdminPassword);
        var (targetId, targetEmail) = await CreateUserAsync(client, adminToken, makeEditor: true);
        var (_, otherEditorEmail) = await CreateUserAsync(client, adminToken, makeEditor: true);
        var editorToken = await LoginAsync(client, otherEditorEmail, OldPassword);

        var asEditor = await PostAsync(client, editorToken, $"/admin/users/{targetId}/password", new { newPassword = NewPassword });
        var anonymous = await client.PostAsJsonAsync($"/admin/users/{targetId}/password", new { newPassword = NewPassword });

        asEditor.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        anonymous.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await client.PostAsJsonAsync("/auth/login", new { email = targetEmail, password = OldPassword }))
            .StatusCode.Should().Be(HttpStatusCode.OK);
    }

    private static async Task<(string Id, string Email)> CreateUserAsync(HttpClient client, string adminToken, bool makeEditor)
    {
        var email = $"pw{Guid.NewGuid():N}@meb.k12.tr";
        var register = await client.PostAsJsonAsync("/auth/register", new
        {
            email,
            password = OldPassword,
            displayName = "Sifre Test",
            role = "Teacher",
        });
        register.StatusCode.Should().Be(HttpStatusCode.Created);
        var id = (await register.Content.ReadFromJsonAsync<RegisterResponse>())!.UserId;

        if (makeEditor)
        {
            var grant = await PostAsync(client, adminToken, $"/admin/users/{id}/roles/grant", new { role = "Editor" });
            grant.StatusCode.Should().Be(HttpStatusCode.NoContent);
        }

        return (id, email);
    }

    private static async Task<string> LoginAsync(HttpClient client, string email, string password)
    {
        var login = await client.PostAsJsonAsync("/auth/login", new { email, password });
        login.StatusCode.Should().Be(HttpStatusCode.OK);
        return (await login.Content.ReadFromJsonAsync<SessionResponse>())!.AccessToken;
    }

    private static Task<HttpResponseMessage> PostAsync(HttpClient client, string token, string path, object body)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, path) { Content = JsonContent.Create(body) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client.SendAsync(request);
    }

    private static async Task<List<UserRow>> ListAsync(HttpClient client, string token, string query)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, $"/admin/users?q={Uri.EscapeDataString(query)}");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var response = await client.SendAsync(request);
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        return (await response.Content.ReadFromJsonAsync<List<UserRow>>())!;
    }

    private static string RefreshCookie(HttpResponseMessage response) =>
        response.Headers.GetValues("Set-Cookie").Select(v => v.Split(';')[0])
            .First(v => v.StartsWith("da_rt=", StringComparison.Ordinal));

    private sealed record SessionResponse(string AccessToken);

    private sealed record RegisterResponse(string UserId);

    private sealed record UserRow(string Id, string Email, bool IsLockedOut);

    private sealed record ProblemResponse(string? Detail);
}

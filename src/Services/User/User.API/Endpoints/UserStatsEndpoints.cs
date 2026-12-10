using DijitalAtolye.BuildingBlocks.Authentication;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.User;
using DijitalAtolye.BuildingBlocks.Outbox;
using DijitalAtolye.User.API.Persistence;
using Microsoft.EntityFrameworkCore;

namespace DijitalAtolye.User.API.Endpoints;

public static class UserStatsEndpoints
{
    public static IEndpointRouteBuilder MapUserStatsEndpoints(this IEndpointRouteBuilder routes)
    {
        routes.MapGet("/users/admin/stats", async (UserDbContext db, CancellationToken ct) =>
        {
            var totalUsers = await db.Profiles.CountAsync(ct);
            var teachers = await db.Profiles.CountAsync(p => p.PrimaryRole == "Teacher", ct);
            var activeEditors = await db.Profiles.CountAsync(p => p.PrimaryRole == "Editor", ct);
            return Results.Ok(new { totalUsers, teachers, activeEditors });
        }).RequireAuthorization(Policies.AdminOnly).WithTags("Admin");

        // Tek seferlik geri doldurma: tüm görünen adları yeniden yayınlar. Search, bu özellikten önce kayıtlı
        // kullanıcıların yazar adlarını öğrenir ve yayımlanmış içeriklerine yazar. Tekrar çalıştırmak zararsızdır.
        routes.MapPost("/users/admin/republish-profiles", async (UserDbContext db, IOutboxWriter outbox, CancellationToken ct) =>
        {
            var profiles = await db.Profiles.AsNoTracking()
                .Where(p => p.DisplayName != "")
                .Select(p => new { p.UserId, p.DisplayName })
                .ToListAsync(ct);
            foreach (var p in profiles)
            {
                await outbox.WriteAsync(new UserProfileUpdatedV1 { UserId = p.UserId, DisplayName = p.DisplayName }, ct: ct);
            }
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { published = profiles.Count });
        }).RequireAuthorization(Policies.AdminOnly).WithTags("Admin");

        return routes;
    }
}

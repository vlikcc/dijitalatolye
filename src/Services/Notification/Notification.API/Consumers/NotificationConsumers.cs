using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Assignment;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Identity;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Review;
using DijitalAtolye.Notification.API.Domain;
using DijitalAtolye.Notification.API.Email;
using DijitalAtolye.Notification.API.Persistence;
using DijitalAtolye.Notification.API.Realtime;
using MassTransit;
using Microsoft.AspNetCore.SignalR;

namespace DijitalAtolye.Notification.API.Consumers;

public abstract class BaseNotificationConsumer
{
    protected readonly NotificationDbContext Db;
    protected readonly IEmailSender Email;
    protected readonly IHtmlTemplateRenderer Templates;
    protected readonly IHubContext<NotificationsHub> Hub;
    protected readonly ILogger Logger;
    protected readonly DijitalAtolye.Notification.API.Push.IPushSender Push;

    protected BaseNotificationConsumer(
        NotificationDbContext db,
        IEmailSender email,
        IHtmlTemplateRenderer templates,
        IHubContext<NotificationsHub> hub,
        ILogger logger,
        DijitalAtolye.Notification.API.Push.IPushSender push)
    {
        Db = db;
        Email = email;
        Templates = templates;
        Hub = hub;
        Logger = logger;
        Push = push;
    }

    protected async Task EmitAsync(Guid userId, string type, string title, string body, string? link, CancellationToken ct)
    {
        var n = new InAppNotification
        {
            UserId = userId,
            Type = type,
            Title = title,
            Body = body,
            Link = link,
        };
        Db.Notifications.Add(n);
        await Db.SaveChangesAsync(ct);
        await Hub.Clients.Group($"user-{userId}").SendAsync("notification", n, ct);

        // Web push (abonelik varsa); hata bildirim akışını bozmaz.
        try
        {
            await Push.SendToUserAsync(userId, title, body, link, type, ct);
        }
        catch (Exception ex)
        {
            Logger.LogWarning(ex, "Web push emit failed for {UserId}", userId);
        }
    }

    protected async Task SendEmailSafeAsync(string toEmail, string subject, string template, string html, CancellationToken ct)
    {
        var log = new EmailLog { ToEmail = toEmail, Subject = subject, Template = template };
        try
        {
            await Email.SendAsync(toEmail, subject, html, ct);
            log.Success = true;
        }
        catch (Exception ex)
        {
            Logger.LogError(ex, "Email send failed for {To}", toEmail);
            log.Success = false;
            log.Error = ex.Message;
        }
        Db.EmailLogs.Add(log);
        await Db.SaveChangesAsync(ct);
    }
}

public sealed class UserRegisteredConsumer : BaseNotificationConsumer, IConsumer<UserRegisteredV1>
{
    private readonly IConfiguration _configuration;

    public UserRegisteredConsumer(
        NotificationDbContext db,
        IEmailSender email,
        IHtmlTemplateRenderer templates,
        IHubContext<NotificationsHub> hub,
        ILogger<UserRegisteredConsumer> logger,
        IConfiguration configuration,
        DijitalAtolye.Notification.API.Push.IPushSender push)
        : base(db, email, templates, hub, logger, push)
    {
        _configuration = configuration;
    }

    public async Task Consume(ConsumeContext<UserRegisteredV1> context)
    {
        var msg = context.Message;
        await EmitAsync(msg.UserId, "UserRegistered", "Hoş geldiniz!",
            $"DijitalAtölye'ye kaydınız tamamlandı, {msg.DisplayName}.", "/", context.CancellationToken);
        var html = await Templates.RenderAsync("UserRegistered", new Dictionary<string, string>
        {
            ["DisplayName"] = msg.DisplayName,
            ["AppUrl"] = _configuration["App:Url"] ?? "http://localhost:4200",
        }, context.CancellationToken);
        await SendEmailSafeAsync(msg.Email, "DijitalAtölye'ye Hoş Geldiniz", "user-registered", html, context.CancellationToken);
    }
}

public sealed class EmailVerificationRequestedConsumer : BaseNotificationConsumer, IConsumer<EmailVerificationRequestedV1>
{
    private readonly IConfiguration _configuration;

    public EmailVerificationRequestedConsumer(
        NotificationDbContext db,
        IEmailSender email,
        IHtmlTemplateRenderer templates,
        IHubContext<NotificationsHub> hub,
        ILogger<EmailVerificationRequestedConsumer> logger,
        IConfiguration configuration,
        DijitalAtolye.Notification.API.Push.IPushSender push)
        : base(db, email, templates, hub, logger, push)
    {
        _configuration = configuration;
    }

    public async Task Consume(ConsumeContext<EmailVerificationRequestedV1> context)
    {
        var msg = context.Message;
        var urlBase = _configuration["EmailVerification:UrlBase"]
            ?? "http://localhost:4200/verify-email";
        var encodedToken = Uri.EscapeDataString(msg.Token);
        var encodedEmail = Uri.EscapeDataString(msg.Email);
        var verifyUrl = $"{urlBase}?email={encodedEmail}&token={encodedToken}";

        var html = await Templates.RenderAsync("EmailVerification", new Dictionary<string, string>
        {
            ["VerifyUrl"] = verifyUrl,
        }, context.CancellationToken);

        await SendEmailSafeAsync(
            msg.Email,
            "E-posta adresinizi doğrulayın",
            "email-verification",
            html,
            context.CancellationToken);
    }
}

public sealed class PasswordResetRequestedConsumer : BaseNotificationConsumer, IConsumer<PasswordResetRequestedV1>
{
    private readonly IConfiguration _configuration;

    public PasswordResetRequestedConsumer(
        NotificationDbContext db,
        IEmailSender email,
        IHtmlTemplateRenderer templates,
        IHubContext<NotificationsHub> hub,
        ILogger<PasswordResetRequestedConsumer> logger,
        IConfiguration configuration,
        DijitalAtolye.Notification.API.Push.IPushSender push)
        : base(db, email, templates, hub, logger, push)
    {
        _configuration = configuration;
    }

    public async Task Consume(ConsumeContext<PasswordResetRequestedV1> context)
    {
        var msg = context.Message;
        var urlBase = _configuration["PasswordReset:UrlBase"]
            ?? "http://localhost:4200/reset-password";
        var resetUrl = $"{urlBase}?email={Uri.EscapeDataString(msg.Email)}&token={Uri.EscapeDataString(msg.Token)}";

        var html = await Templates.RenderAsync("PasswordReset", new Dictionary<string, string>
        {
            ["ResetUrl"] = resetUrl,
        }, context.CancellationToken);

        await SendEmailSafeAsync(
            msg.Email,
            "Şifre sıfırlama isteği",
            "password-reset",
            html,
            context.CancellationToken);
    }
}

public sealed class ContentSubmittedConsumer : BaseNotificationConsumer, IConsumer<ContentSubmittedV1>
{
    public ContentSubmittedConsumer(NotificationDbContext db, IEmailSender email, IHtmlTemplateRenderer templates, IHubContext<NotificationsHub> hub, ILogger<ContentSubmittedConsumer> logger, DijitalAtolye.Notification.API.Push.IPushSender push)
        : base(db, email, templates, hub, logger, push) { }

    public async Task Consume(ConsumeContext<ContentSubmittedV1> context)
    {
        var msg = context.Message;
        await EmitAsync(msg.AuthorUserId, "ContentSubmitted", "İçerik incelemeye gönderildi",
            $"\"{msg.Title}\" başlıklı içeriğiniz inceleme kuyruğuna alındı.",
            $"/teacher/contents/{msg.ContentId}", context.CancellationToken);
    }
}

public sealed class EditorDecisionConsumer : BaseNotificationConsumer, IConsumer<EditorDecisionMadeV1>
{
    public EditorDecisionConsumer(NotificationDbContext db, IEmailSender email, IHtmlTemplateRenderer templates, IHubContext<NotificationsHub> hub, ILogger<EditorDecisionConsumer> logger, DijitalAtolye.Notification.API.Push.IPushSender push)
        : base(db, email, templates, hub, logger, push) { }

    public async Task Consume(ConsumeContext<EditorDecisionMadeV1> context)
    {
        var msg = context.Message;
        Logger.LogInformation("EditorDecisionMade: content={Content} decision={Decision}", msg.ContentId, msg.Decision);

        var notice = BuildNotice(msg);
        if (notice is null)
            return;
        if (msg.AuthorUserId is not { } authorId)
        {
            // Yazar alanı eklenmeden önce yayınlanmış mesaj: kime gideceği bilinmiyor.
            Logger.LogWarning("EditorDecisionMade yazar bilgisi içermiyor, bildirim atlandı: content={Content}", msg.ContentId);
            return;
        }

        await EmitAsync(authorId, notice.Value.Type, notice.Value.Title, notice.Value.Body,
            $"/teacher/contents/{msg.ContentId}", context.CancellationToken);
    }

    /// <summary>
    /// Karar bildirimi. Onay için <c>null</c>: onaylanan içerik hemen yayına alınır ve yazara
    /// <see cref="ContentPublishedConsumer"/> "İçeriğiniz yayında!" bildirimini zaten gönderir.
    /// </summary>
    internal static (string Type, string Title, string Body)? BuildNotice(EditorDecisionMadeV1 msg)
    {
        var name = string.IsNullOrWhiteSpace(msg.Title) ? "İçeriğiniz" : $"\"{msg.Title}\" içeriğiniz";
        var note = string.IsNullOrWhiteSpace(msg.Comment) ? string.Empty : $" Editör notu: {msg.Comment.Trim()}";
        return msg.Decision switch
        {
            EditorDecision.RevisionRequested => ("ContentRevisionRequested", "Revizyon istendi",
                $"{name} için editör revizyon istedi.{note} Düzenleyip yeniden gönderebilirsiniz."),
            EditorDecision.Rejected => ("ContentRejected", "İçeriğiniz reddedildi",
                $"{name} editör tarafından reddedildi.{note}"),
            _ => null,
        };
    }
}

public sealed class ContentPublishedConsumer : BaseNotificationConsumer, IConsumer<ContentPublishedV1>
{
    public ContentPublishedConsumer(NotificationDbContext db, IEmailSender email, IHtmlTemplateRenderer templates, IHubContext<NotificationsHub> hub, ILogger<ContentPublishedConsumer> logger, DijitalAtolye.Notification.API.Push.IPushSender push)
        : base(db, email, templates, hub, logger, push) { }

    public async Task Consume(ConsumeContext<ContentPublishedV1> context)
    {
        var msg = context.Message;
        if (msg.IsReplay)
            return; // arama dizini yeniden doldurma: yazara tekrar bildirim gitmesin
        await EmitAsync(msg.AuthorUserId, "ContentPublished", "İçeriğiniz yayında!",
            $"\"{msg.Title}\" içeriğiniz yayınlandı: {msg.PlayUrl}", msg.PlayUrl, context.CancellationToken);
    }
}

public sealed class ContentUnpublishedConsumer : BaseNotificationConsumer, IConsumer<ContentUnpublishedV1>
{
    public ContentUnpublishedConsumer(NotificationDbContext db, IEmailSender email, IHtmlTemplateRenderer templates, IHubContext<NotificationsHub> hub, ILogger<ContentUnpublishedConsumer> logger, DijitalAtolye.Notification.API.Push.IPushSender push)
        : base(db, email, templates, hub, logger, push) { }

    public async Task Consume(ConsumeContext<ContentUnpublishedV1> context)
    {
        var msg = context.Message;
        var reason = string.IsNullOrWhiteSpace(msg.Reason) ? string.Empty : $" Gerekçe: {msg.Reason}";
        await EmitAsync(msg.AuthorUserId, "ContentUnpublished", "İçeriğiniz yayından kaldırıldı",
            $"\"{msg.Title}\" içeriğiniz editör ekibi tarafından yayından kaldırıldı.{reason}",
            $"/teacher/contents/{msg.ContentId}", context.CancellationToken);
    }
}

public sealed class ContentDeletedConsumer : BaseNotificationConsumer, IConsumer<ContentDeletedV1>
{
    public ContentDeletedConsumer(NotificationDbContext db, IEmailSender email, IHtmlTemplateRenderer templates, IHubContext<NotificationsHub> hub, ILogger<ContentDeletedConsumer> logger, DijitalAtolye.Notification.API.Push.IPushSender push)
        : base(db, email, templates, hub, logger, push) { }

    public async Task Consume(ConsumeContext<ContentDeletedV1> context)
    {
        var msg = context.Message;
        if (msg.DeletedByUserId is null || msg.DeletedByUserId == msg.AuthorUserId)
            return; // yazar kendi içeriğini sildi
        var reason = string.IsNullOrWhiteSpace(msg.Reason) ? string.Empty : $" Gerekçe: {msg.Reason}";
        await EmitAsync(msg.AuthorUserId, "ContentDeleted", "İçeriğiniz silindi",
            $"\"{msg.Title}\" içeriğiniz editör ekibi tarafından kalıcı olarak silindi.{reason}",
            "/teacher/contents", context.CancellationToken);
    }
}

public sealed class AssignmentCompletedConsumer : BaseNotificationConsumer, IConsumer<AssignmentCompletedV1>
{
    public AssignmentCompletedConsumer(NotificationDbContext db, IEmailSender email, IHtmlTemplateRenderer templates, IHubContext<NotificationsHub> hub, ILogger<AssignmentCompletedConsumer> logger, DijitalAtolye.Notification.API.Push.IPushSender push)
        : base(db, email, templates, hub, logger, push) { }

    public async Task Consume(ConsumeContext<AssignmentCompletedV1> context)
    {
        var msg = context.Message;
        var ct = context.CancellationToken;
        var scoreText = msg.Score is { } s ? $" (skor: {s})" : string.Empty;

        await EmitAsync(msg.TeacherUserId, "AssignmentCompleted", "Ödev tamamlandı",
            $"{msg.StudentEmail}, \"{msg.AssignmentTitle}\" ödevini tamamladı{scoreText}.",
            $"/teacher/assignments/{msg.AssignmentId}", ct);

        if (!string.IsNullOrWhiteSpace(msg.TeacherEmail))
        {
            var html = $"<p>{msg.StudentEmail}, <strong>{msg.AssignmentTitle}</strong> ödevini tamamladı{scoreText}.</p>";
            await SendEmailSafeAsync(msg.TeacherEmail, "Ödev tamamlandı", "assignment-completed", html, ct);
        }
    }
}

public sealed class AssignmentAssignedConsumer : BaseNotificationConsumer, IConsumer<AssignmentAssignedV1>
{
    public AssignmentAssignedConsumer(NotificationDbContext db, IEmailSender email, IHtmlTemplateRenderer templates, IHubContext<NotificationsHub> hub, ILogger<AssignmentAssignedConsumer> logger, DijitalAtolye.Notification.API.Push.IPushSender push)
        : base(db, email, templates, hub, logger, push) { }

    public async Task Consume(ConsumeContext<AssignmentAssignedV1> context)
    {
        var msg = context.Message;
        var ct = context.CancellationToken;
        var dueText = msg.DueAtUtc is { } d ? $" Son tarih: {d:dd.MM.yyyy}." : string.Empty;

        await EmitAsync(msg.StudentUserId, "AssignmentAssigned", "Yeni ödev",
            $"\"{msg.AssignmentTitle}\" ödevi sana atandı.{dueText}", "/assignments", ct);

        if (!string.IsNullOrWhiteSpace(msg.StudentEmail))
        {
            var html = $"<p><strong>{msg.AssignmentTitle}</strong> ödevi sana atandı.{dueText}</p>";
            await SendEmailSafeAsync(msg.StudentEmail, "Yeni ödev atandı", "assignment-assigned", html, ct);
        }
    }
}

public sealed class AssignmentReminderConsumer : BaseNotificationConsumer, IConsumer<AssignmentReminderV1>
{
    public AssignmentReminderConsumer(NotificationDbContext db, IEmailSender email, IHtmlTemplateRenderer templates, IHubContext<NotificationsHub> hub, ILogger<AssignmentReminderConsumer> logger, DijitalAtolye.Notification.API.Push.IPushSender push)
        : base(db, email, templates, hub, logger, push) { }

    public async Task Consume(ConsumeContext<AssignmentReminderV1> context)
    {
        var msg = context.Message;
        var ct = context.CancellationToken;
        var dueText = msg.DueAtUtc is { } d ? $" Son tarih: {d:dd.MM.yyyy HH:mm}." : string.Empty;

        await EmitAsync(msg.StudentUserId, "AssignmentReminder", "Ödev son tarihi yaklaşıyor",
            $"\"{msg.AssignmentTitle}\" ödevini henüz tamamlamadın.{dueText}", "/assignments", ct);

        if (!string.IsNullOrWhiteSpace(msg.StudentEmail))
        {
            var html = $"<p><strong>{msg.AssignmentTitle}</strong> ödevini henüz tamamlamadın.{dueText}</p>";
            await SendEmailSafeAsync(msg.StudentEmail, "Ödev hatırlatması", "assignment-reminder", html, ct);
        }
    }
}

using DijitalAtolye.AIModeration.API.Llm;
using DijitalAtolye.AIModeration.API.Persistence;
using DijitalAtolye.AIModeration.API.StaticAnalysis;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Moderation;
using Minio;
using Minio.DataModel.Args;

namespace DijitalAtolye.AIModeration.API.Pipeline;

/// <summary>
/// Statik analiz + LLM analizi orkestrasyonu. Karar matrisi PRD §6.3 uyarınca uygulanır.
/// </summary>
public sealed class ModerationPipeline
{
    private readonly IMinioClient _minio;
    private readonly IStaticAnalyzer _analyzer;
    private readonly ILlmProvider _llm;
    private readonly IModerationReportStore _store;
    private readonly ILogger<ModerationPipeline> _logger;
    private readonly IConfiguration _config;

    public ModerationPipeline(
        IMinioClient minio,
        IStaticAnalyzer analyzer,
        ILlmProvider llm,
        IModerationReportStore store,
        ILogger<ModerationPipeline> logger,
        IConfiguration config)
    {
        _minio = minio;
        _analyzer = analyzer;
        _llm = llm;
        _store = store;
        _logger = logger;
        _config = config;
    }

    public async Task<(AIModerationCompletedV1 Event, ModerationReport Report)> AnalyzeAsync(ContentSubmittedV1 submitted, CancellationToken ct)
    {
        // 1) ZIP'i indir
        var bucket = _config["Storage:ContentBucket"] ?? "dijitalatolye-content";
        await using var bundle = await DownloadObjectAsync(bucket, submitted.StorageKey, ct);

        // 2) Manifest entry HTML + JS dosyalarını çıkar
        var contents = ModerationPromptBuilder.ReadBundle(bundle, submitted.ManifestEntry);
        var (entryHtml, jsFiles) = (contents.EntryHtml, contents.JsFiles);

        // 3) Statik analiz
        var staticReport = await _analyzer.AnalyzeAsync(entryHtml, jsFiles, ct);

        // 4) LLM analiz (Türkçe pedagojik + güvenlik)
        var systemPrompt = PromptTemplates.SystemPromptFor(submitted.ContentType);
        var userPrompt = ModerationPromptBuilder.BuildUserPrompt(submitted, staticReport, entryHtml, jsFiles);
        // LLM'e ulaşılamazsa (kota, zaman aşımı, model kesintisi) içerik reddedilmez: istisna yukarı çıkar,
        // MassTransit mesajı yeniden dener; o da tükenirse Content'teki StuckModerationRequeuer içeriği
        // daha sonra tekrar gönderir. Rapor kaydı (ContentId, VersionId) başına idempotent olduğundan güvenli.
        LlmResponse llmResponse;
        try
        {
            llmResponse = await _llm.CompleteJsonAsync(systemPrompt, userPrompt, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            _logger.LogWarning(ex, "LLM çağrısı başarısız; moderasyon yeniden denenecek: content={Content}", submitted.ContentId);
            throw;
        }

        // 5) Karar matrisi
        var review = PreReviewCriteria.Combine(
            submitted.ContentType, PreReviewCriteria.CheckBundle(contents), llmResponse.RawJson);
        var decision = ModerationDecisionRules.Decide(
            review.Score, staticReport.CriticalIssues.Count, review.BlockingIssue is not null, review.SensitivityWarning is not null);

        var report = new ModerationReport
        {
            ContentId = submitted.ContentId,
            VersionId = submitted.VersionId,
            ProviderName = _llm.Name,
            ProviderModel = _llm.Model,
            Score = review.Score,
            Decision = decision,
            CriticalFlags = [.. staticReport.CriticalIssues],
            Warnings = review.SensitivityWarning is null ? [.. staticReport.Warnings] : [review.SensitivityWarning, .. staticReport.Warnings],
            ExternalUrls = [.. staticReport.ExternalUrls],
            SuggestedCsp = staticReport.SuggestedCsp,
            LlmRawJson = review.ReportJson,
            PromptTokens = llmResponse.PromptTokens,
            CompletionTokens = llmResponse.CompletionTokens,
            EstimatedCostUsd = llmResponse.EstimatedCostUsd,
        };
        await _store.SaveAsync(report, ct);
        DijitalAtolye.BuildingBlocks.WebHostExtensions.DomainMetrics.ModerationCompleted.Add(1);
        DijitalAtolye.BuildingBlocks.WebHostExtensions.DomainMetrics.ModerationCostUsd.Record((double)report.EstimatedCostUsd);

        var evt = new AIModerationCompletedV1
        {
            ContentId = submitted.ContentId,
            VersionId = submitted.VersionId,
            ReportId = report.Id,
            Decision = decision,
            Score = review.Score,
            CriticalFlags = report.CriticalFlags.AsReadOnly(),
            Warnings = report.Warnings.AsReadOnly(),
            ProviderName = report.ProviderName,
            ProviderModel = report.ProviderModel,
            Summary = review.Summary,
            BlockingIssue = review.BlockingIssue,
        };

        _logger.LogInformation("Moderation done: content={Content} score={Score} decision={Decision} cost=${Cost}",
            submitted.ContentId, review.Score, decision, report.EstimatedCostUsd);

        return (evt, report);
    }

    /// <summary>
    /// Paketi kapatılınca silinen geçici dosyaya indirir: ZIP paketleri 500 MB'a kadar çıkabildiği için belleğe alınmaz.
    /// </summary>
    private async Task<FileStream> DownloadObjectAsync(string bucket, string key, CancellationToken ct)
    {
        var file = new FileStream(
            Path.Combine(Path.GetTempPath(), $"da-moderation-{Guid.NewGuid():N}.tmp"),
            FileMode.CreateNew,
            FileAccess.ReadWrite,
            FileShare.None,
            bufferSize: 81920,
            FileOptions.DeleteOnClose | FileOptions.Asynchronous);
        try
        {
            await _minio.GetObjectAsync(new GetObjectArgs()
                .WithBucket(bucket)
                .WithObject(key)
                .WithCallbackStream(async (stream, token) => await stream.CopyToAsync(file, token)), ct);
            file.Position = 0;
            return file;
        }
        catch
        {
            await file.DisposeAsync();
            throw;
        }
    }
}

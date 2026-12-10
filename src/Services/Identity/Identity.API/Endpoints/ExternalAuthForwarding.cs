namespace DijitalAtolye.Identity.API.Endpoints;

/// <summary>
/// Tarayıcı Identity'ye ağ geçidi üzerinden <c>/api/auth/…</c> ile ulaşır; ağ geçidi <c>/api</c> önekini kaldırır ve
/// Host başlığını iç adrese çevirir. OAuth akışında sağlayıcıya verilen dönüş adresi ve doğrulama çerezinin yolu
/// tarayıcının gördüğü adresle aynı olmalıdır; bu ara katman yalnızca dış giriş yollarında isteği dış adrese uyarlar:
/// PathBase = <c>OAuth:PathPrefix</c> (varsayılan <c>/api</c>), şema/host = <c>OAuth:PublicBaseUrl</c>
/// (verilmemişse proxy'nin <c>X-Forwarded-Host</c> başlığı).
/// </summary>
public static class ExternalAuthForwarding
{
    private static readonly string[] Paths = ["/auth/google", "/auth/microsoft"];

    public static IApplicationBuilder UseExternalAuthForwarding(this IApplicationBuilder app, IConfiguration configuration)
    {
        var prefix = configuration["OAuth:PathPrefix"] ?? "/api";
        Uri? publicBase = Uri.TryCreate(configuration["OAuth:PublicBaseUrl"], UriKind.Absolute, out var u) ? u : null;

        return app.Use((http, next) =>
        {
            if (Paths.Any(p => http.Request.Path.StartsWithSegments(p, StringComparison.OrdinalIgnoreCase)))
            {
                Apply(http.Request, prefix, publicBase);
            }
            return next(http);
        });
    }

    internal static void Apply(HttpRequest request, string prefix, Uri? publicBase)
    {
        if (!string.IsNullOrEmpty(prefix) && !request.PathBase.HasValue)
        {
            request.PathBase = new PathString(prefix);
        }

        if (publicBase is not null)
        {
            request.Scheme = publicBase.Scheme;
            // Varsayılan port yazılmaz: sağlayıcılar dönüş adresini kayıtlı adresle birebir karşılaştırır.
            request.Host = publicBase.IsDefaultPort ? new HostString(publicBase.Host) : new HostString(publicBase.Host, publicBase.Port);
            return;
        }

        var forwardedHost = request.Headers["X-Forwarded-Host"].ToString().Split(',')[0].Trim();
        if (!string.IsNullOrEmpty(forwardedHost))
        {
            request.Host = new HostString(forwardedHost);
        }
    }
}

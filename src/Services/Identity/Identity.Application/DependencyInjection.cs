using System.Globalization;
using DijitalAtolye.Identity.Application.Common;
using FluentValidation;
using MediatR;
using Microsoft.Extensions.DependencyInjection;

namespace DijitalAtolye.Identity.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddIdentityApplication(this IServiceCollection services)
    {
        var assembly = typeof(DependencyInjection).Assembly;

        services.AddMediatR(cfg =>
        {
            cfg.RegisterServicesFromAssembly(assembly);
            cfg.AddOpenBehavior(typeof(ValidationBehavior<,>));
        });
        services.AddValidatorsFromAssembly(assembly);
        // Doğrulama mesajları kullanıcıya gösterilir; sunucu kültüründen bağımsız Türkçe olsun.
        ValidatorOptions.Global.LanguageManager.Culture = new CultureInfo("tr");

        return services;
    }
}

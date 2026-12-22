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
        UseTurkishValidationMessages();

        return services;
    }

    /// <summary>
    /// Doğrulama mesajları kullanıcıya gösterilir; sunucu kültüründen bağımsız Türkçe olsun.
    /// Globalization-invariant modda (ör. ICU'suz Alpine imajı) "tr" kültürü oluşturulamaz; mesaj dili
    /// için servisin açılışı engellenmez — açıkça yazılmış Türkçe mesajlar yine geçerlidir, yalnızca
    /// kütüphanenin varsayılan metinleri İngilizce kalır.
    /// </summary>
    private static void UseTurkishValidationMessages()
    {
        try
        {
            ValidatorOptions.Global.LanguageManager.Culture = CultureInfo.GetCultureInfo("tr");
        }
        catch (CultureNotFoundException)
        {
            // Varsayılan dil kullanılır.
        }
    }
}

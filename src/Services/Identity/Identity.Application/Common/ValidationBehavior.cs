using System.Reflection;
using DijitalAtolye.BuildingBlocks.Common.Results;
using FluentValidation;
using MediatR;

namespace DijitalAtolye.Identity.Application.Common;

/// <summary>
/// İstek handler'a ulaşmadan önce FluentValidation kurallarını çalıştırır; ihlalde handler çağrılmaz ve
/// ilk hata <see cref="Result"/> olarak döner. Bu davranış olmadan doğrulayıcılar yalnızca DI'a kayıtlı kalır
/// ve hiçbir kural (ör. kayıtta izin verilen roller) uygulanmaz.
/// </summary>
public sealed class ValidationBehavior<TRequest, TResponse> : IPipelineBehavior<TRequest, TResponse>
    where TRequest : notnull
{
    private static readonly MethodInfo GenericFailure = typeof(Result)
        .GetMethods(BindingFlags.Public | BindingFlags.Static)
        .Single(m => m.Name == nameof(Result.Failure) && m.IsGenericMethodDefinition);

    private readonly IEnumerable<IValidator<TRequest>> _validators;

    public ValidationBehavior(IEnumerable<IValidator<TRequest>> validators)
    {
        _validators = validators;
    }

    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken cancellationToken)
    {
        foreach (var validator in _validators)
        {
            var result = await validator.ValidateAsync(request, cancellationToken);
            if (result.IsValid)
            {
                continue;
            }

            var failure = result.Errors[0];
            var error = Error.Validation($"validation.{failure.PropertyName}", failure.ErrorMessage);
            return ToResponse(error, result);
        }

        return await next();
    }

    private static TResponse ToResponse(Error error, FluentValidation.Results.ValidationResult result)
    {
        var responseType = typeof(TResponse);
        if (responseType == typeof(Result))
        {
            return (TResponse)(object)Result.Failure(error);
        }

        if (responseType.IsGenericType && responseType.GetGenericTypeDefinition() == typeof(Result<>))
        {
            return (TResponse)GenericFailure
                .MakeGenericMethod(responseType.GetGenericArguments()[0])
                .Invoke(null, [error])!;
        }

        throw new ValidationException(result.Errors);
    }
}

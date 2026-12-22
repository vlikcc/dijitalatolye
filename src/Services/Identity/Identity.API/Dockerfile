ARG DOTNET_VERSION=10.0
FROM mcr.microsoft.com/dotnet/sdk:${DOTNET_VERSION}-alpine AS build
WORKDIR /src

COPY DijitalAtolye.sln Directory.Build.props Directory.Packages.props NuGet.config global.json ./
COPY src/BuildingBlocks/ ./src/BuildingBlocks/
COPY src/Services/Identity/ ./src/Services/Identity/

RUN dotnet restore src/Services/Identity/Identity.API/Identity.API.csproj
RUN dotnet publish src/Services/Identity/Identity.API/Identity.API.csproj \
    -c Release -o /app/publish --no-restore /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:${DOTNET_VERSION}-alpine AS runtime
RUN apk add --no-cache icu-libs icu-data-full tzdata curl
# Alpine imaji globalization-invariant modda gelir; kapatilmazsa CultureInfo("tr") acilista servisi cokertir.
ENV ASPNETCORE_URLS=http://+:8080 \
    DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=false \
    DOTNET_RUNNING_IN_CONTAINER=true \
    TZ=Europe/Istanbul
WORKDIR /app
EXPOSE 8080
COPY --from=build /app/publish/ ./
# DataProtection anahtar dizini (compose volume buraya baglanir; yeni volume bu sahipligi devralir)
RUN mkdir -p /app/dp-keys && chown $APP_UID /app/dp-keys
# Root olmayan kullanici (aspnet imajlarinda APP_UID=1654 tanimli)
USER $APP_UID
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS http://localhost:8080/health/live || exit 1
ENTRYPOINT ["dotnet", "DijitalAtolye.Identity.API.dll"]

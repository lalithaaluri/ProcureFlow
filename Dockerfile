FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /source

COPY src/ProcureFlow.Api/ProcureFlow.Api.csproj src/ProcureFlow.Api/
RUN dotnet restore src/ProcureFlow.Api/ProcureFlow.Api.csproj

COPY src/ProcureFlow.Api/ src/ProcureFlow.Api/
RUN dotnet publish src/ProcureFlow.Api/ProcureFlow.Api.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish \
    /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

COPY --from=build /app/publish .

ENV ASPNETCORE_HTTP_PORTS=8080
ENV ASPNETCORE_ENVIRONMENT=Production

EXPOSE 8080
RUN mkdir -p /app/keys \
    && chown app:app /app/keys \
    && chmod 700 /app/keys

ENV DataProtection__KeysPath=/app/keys
USER app

ENTRYPOINT ["dotnet", "ProcureFlow.Api.dll"]
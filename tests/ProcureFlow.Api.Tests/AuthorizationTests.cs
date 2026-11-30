using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Xunit;

namespace ProcureFlow.Api.Tests;

public class AuthorizationTests
{
    [Theory]
    [InlineData("/api/purchase-requests")]
    [InlineData("/api/purchase-orders")]
    [InlineData("/api/suppliers")]
    [InlineData("/api/goods-receipts/1")]
    [InlineData("/api/invoices")]
    public async Task AnonymousRequest_ReturnsUnauthorized(string path)
    {
        using var factory = new ProcureFlowApiFactory();
        using var client = CreateClient(factory);

        using var response = await client.GetAsync(path);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task RegisteredUser_CanReadSuppliers()
    {
        using var factory = new ProcureFlowApiFactory();
        using var client = CreateClient(factory);

        await RegisterAndLoginAsync(client);

        using var response = await client.GetAsync("/api/suppliers");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task UserWithoutRole_CannotChangeSupplierStatus()
    {
        using var factory = new ProcureFlowApiFactory();
        using var client = CreateClient(factory);

        await RegisterAndLoginAsync(client);

        using var request = new HttpRequestMessage(
            HttpMethod.Patch,
            "/api/suppliers/0/status")
        {
            Content = JsonContent.Create(new { isActive = true })
        };

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData("/api/purchase-requests/0/approve")]
    [InlineData("/api/purchase-requests/0/reject")]
    [InlineData("/api/purchase-orders/0/issue")]
    [InlineData("/api/invoices/0/match")]
    [InlineData("/api/invoices/0/approve")]
    public async Task UserWithoutRole_CannotPerformRestrictedAction(
        string path)
    {
        using var factory = new ProcureFlowApiFactory();
        using var client = CreateClient(factory);

        await RegisterAndLoginAsync(client);

        using var response = await client.PostAsync(path, null);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    private static HttpClient CreateClient(
        ProcureFlowApiFactory factory)
    {
        return factory.CreateClient(
            new Microsoft.AspNetCore.Mvc.Testing
                .WebApplicationFactoryClientOptions
            {
                BaseAddress = new Uri("https://localhost"),
                AllowAutoRedirect = false,
                HandleCookies = false
            });
    }

    private static async Task RegisterAndLoginAsync(HttpClient client)
    {
        var credentials = new
        {
            email = $"test-{Guid.NewGuid():N}@example.com",
            password = $"Test!9a-{Guid.NewGuid():N}"
        };

        using var registration = await client.PostAsJsonAsync(
            "/api/auth/register",
            credentials);

        registration.EnsureSuccessStatusCode();

        using var login = await client.PostAsJsonAsync(
            "/api/auth/login?useCookies=false",
            credentials);

        login.EnsureSuccessStatusCode();

        var json = await login.Content
            .ReadFromJsonAsync<JsonElement>();

        var token = json.GetProperty("accessToken").GetString();

        Assert.False(string.IsNullOrWhiteSpace(token));

        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", token);
    }
}
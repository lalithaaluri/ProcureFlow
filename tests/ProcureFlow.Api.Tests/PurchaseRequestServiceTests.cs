using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using ProcureFlow.Api.Contracts;
using ProcureFlow.Api.Data;
using ProcureFlow.Api.Models;
using ProcureFlow.Api.Services;
using Xunit;

namespace ProcureFlow.Api.Tests;

public class PurchaseRequestServiceTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ProcureFlowDbContext _db;
    private readonly HttpContextAccessor _accessor;
    private readonly PurchaseRequestService _service;

    public PurchaseRequestServiceTests()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<ProcureFlowDbContext>()
            .UseSqlite(_connection)
            .Options;

        _db = new ProcureFlowDbContext(options);
        _db.Database.EnsureCreated();

        _accessor = new HttpContextAccessor();
        SignIn("employee-a");

        _service = new PurchaseRequestService(_db, _accessor);
    }

    [Fact]
    public async Task Create_UsesAuthenticatedUserAsOwner()
    {
        var input = new CreatePurchaseRequest
        {
            Title = "  Office supplies  ",
            TotalAmount = 100,
            Currency = "NZD"
        };

        var created = await _service.CreateAsync(input);

        _db.ChangeTracker.Clear();
        var saved = await _db.PurchaseRequests.SingleAsync();

        Assert.Equal(created.Id, saved.Id);
        Assert.Equal("employee-a", saved.CreatedByUserId);
        Assert.Equal("Office supplies", saved.Title);
        Assert.Equal("Draft", saved.Status);
    }

    [Fact]
    public async Task Owner_CanEditDraft()
    {
        var id = await SeedRequestAsync("employee-a", "Draft");

        var updated = await _service.UpdateDraftAsync(
            id,
            new CreatePurchaseRequest
            {
                Title = "Updated title",
                TotalAmount = 120,
                Currency = "NZD"
            });

        Assert.NotNull(updated);

        _db.ChangeTracker.Clear();
        var saved = await _db.PurchaseRequests.FindAsync(id);

        Assert.NotNull(saved);
        Assert.Equal("Updated title", saved.Title);
        Assert.Equal(120m, saved.TotalAmount);
        Assert.Equal("Draft", saved.Status);
        Assert.Equal("employee-a", saved.CreatedByUserId);
    }

    [Fact]
    public async Task OtherEmployee_CannotEditDraft()
    {
        var id = await SeedRequestAsync("employee-b", "Draft");

        var result = await _service.UpdateDraftAsync(
            id,
            new CreatePurchaseRequest
            {
                Title = "Unauthorized change",
                TotalAmount = 999,
                Currency = "NZD"
            });

        Assert.Null(result);

        _db.ChangeTracker.Clear();
        var saved = await _db.PurchaseRequests.FindAsync(id);

        Assert.NotNull(saved);
        Assert.Equal("Original title", saved.Title);
        Assert.Equal(100m, saved.TotalAmount);
        Assert.Equal("employee-b", saved.CreatedByUserId);
    }

    [Fact]
    public async Task OtherEmployee_CannotSubmitDraft()
    {
        var id = await SeedRequestAsync("employee-b", "Draft");

        var result = await _service.SubmitAsync(id);

        Assert.Null(result);

        _db.ChangeTracker.Clear();
        var saved = await _db.PurchaseRequests.FindAsync(id);

        Assert.NotNull(saved);
        Assert.Equal("Draft", saved.Status);
    }

    [Fact]
    public async Task Owner_CanSubmitDraft()
    {
        var id = await SeedRequestAsync("employee-a", "Draft");

        var result = await _service.SubmitAsync(id);

        Assert.NotNull(result);

        _db.ChangeTracker.Clear();
        var saved = await _db.PurchaseRequests.FindAsync(id);

        Assert.NotNull(saved);
        Assert.Equal("Submitted", saved.Status);
    }

    [Theory]
    [InlineData("Submitted")]
    [InlineData("Approved")]
    [InlineData("Rejected")]
    public async Task Owner_CannotEditNonDraftRequest(string status)
    {
        var id = await SeedRequestAsync("employee-a", status);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _service.UpdateDraftAsync(
                id,
                new CreatePurchaseRequest
                {
                    Title = "Blocked change",
                    TotalAmount = 999,
                    Currency = "NZD"
                }));

        _db.ChangeTracker.Clear();
        var saved = await _db.PurchaseRequests.FindAsync(id);

        Assert.NotNull(saved);
        Assert.Equal("Original title", saved.Title);
        Assert.Equal(100m, saved.TotalAmount);
        Assert.Equal(status, saved.Status);
    }

    [Fact]
    public async Task Admin_CanEditLegacyDraftWithoutOwner()
    {
        var id = await SeedRequestAsync(null, "Draft");
        SignIn("admin-user", "Admin");

        var result = await _service.UpdateDraftAsync(
            id,
            new CreatePurchaseRequest
            {
                Title = "Admin update",
                TotalAmount = 150,
                Currency = "NZD"
            });

        Assert.NotNull(result);

        _db.ChangeTracker.Clear();
        var saved = await _db.PurchaseRequests.FindAsync(id);

        Assert.NotNull(saved);
        Assert.Equal("Admin update", saved.Title);
        Assert.Null(saved.CreatedByUserId);
    }

    private void SignIn(string userId, string role = "Employee")
    {
        var identity = new ClaimsIdentity(
            new[]
            {
                new Claim(ClaimTypes.NameIdentifier, userId),
                new Claim(ClaimTypes.Role, role)
            },
            authenticationType: "Test");

        _accessor.HttpContext = new DefaultHttpContext
        {
            User = new ClaimsPrincipal(identity)
        };
    }

    private async Task<int> SeedRequestAsync(
        string? ownerId,
        string status)
    {
        var request = new PurchaseRequest
        {
            Title = "Original title",
            TotalAmount = 100,
            Currency = "NZD",
            Status = status,
            CreatedByUserId = ownerId
        };

        _db.PurchaseRequests.Add(request);
        await _db.SaveChangesAsync();
        _db.ChangeTracker.Clear();

        return request.Id;
    }

    public void Dispose()
    {
        _accessor.HttpContext = null;
        _db.Dispose();
        _connection.Dispose();
    }
}
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using ProcureFlow.Api.Data;
using ProcureFlow.Api.Models;
using ProcureFlow.Api.Services;
using Xunit;

namespace ProcureFlow.Api.Tests;

public class InvoiceServiceTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ProcureFlowDbContext _db;
    private readonly InvoiceService _service;

    public InvoiceServiceTests()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<ProcureFlowDbContext>()
            .UseSqlite(_connection)
            .Options;

        _db = new ProcureFlowDbContext(options);
        _db.Database.EnsureCreated();

        _service = new InvoiceService(_db);
    }

    [Fact]
    public async Task Approve_MatchedInvoice_ChangesStatusToApproved()
    {
        var invoice = await SeedInvoiceAsync("Matched");

        var result = await _service.ApproveAsync(invoice.Id);

        Assert.NotNull(result);
        Assert.Equal("Approved", result.Status);

        _db.ChangeTracker.Clear();

        var stored = await _db.Invoices.FindAsync(invoice.Id);

        Assert.NotNull(stored);
        Assert.Equal("Approved", stored.Status);
    }

    [Theory]
    [InlineData("PendingMatch")]
    [InlineData("Approved")]
    public async Task Approve_UnmatchedInvoice_RejectsAndPreservesStatus(
        string status)
    {
        var invoice = await SeedInvoiceAsync(status);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => _service.ApproveAsync(invoice.Id));

        _db.ChangeTracker.Clear();

        var stored = await _db.Invoices.FindAsync(invoice.Id);

        Assert.NotNull(stored);
        Assert.Equal(status, stored.Status);
    }

    [Fact]
    public async Task Approve_MissingInvoice_ReturnsNull()
    {
        var result = await _service.ApproveAsync(999);

        Assert.Null(result);
    }

    [Fact]
    public async Task Match_DifferentAmount_RejectsAndPreservesStatus()
    {
        var invoice = await SeedInvoiceAsync(
            status: "PendingMatch",
            invoiceAmount: 100m,
            orderAmount: 150m);

        var exception = await Assert.ThrowsAsync<InvalidOperationException>(
            () => _service.MatchAsync(invoice.Id));

        Assert.Contains(
            "amount and currency must match",
            exception.Message);

        _db.ChangeTracker.Clear();

        var stored = await _db.Invoices.FindAsync(invoice.Id);

        Assert.NotNull(stored);
        Assert.Equal("PendingMatch", stored.Status);
    }

    [Fact]
    public async Task Match_OrderWithoutItems_RejectsAndPreservesStatus()
    {
        var invoice = await SeedInvoiceAsync("PendingMatch");

        var exception = await Assert.ThrowsAsync<InvalidOperationException>(
            () => _service.MatchAsync(invoice.Id));

        Assert.Contains("no items", exception.Message);

        _db.ChangeTracker.Clear();

        var stored = await _db.Invoices.FindAsync(invoice.Id);

        Assert.NotNull(stored);
        Assert.Equal("PendingMatch", stored.Status);
    }

    [Theory]
    [InlineData("Matched")]
    [InlineData("Approved")]
    public async Task Match_AlreadyProcessedInvoice_Rejects(
        string status)
    {
        var invoice = await SeedInvoiceAsync(status);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => _service.MatchAsync(invoice.Id));

        _db.ChangeTracker.Clear();

        var stored = await _db.Invoices.FindAsync(invoice.Id);

        Assert.NotNull(stored);
        Assert.Equal(status, stored.Status);
    }

    [Fact]
    public async Task Match_MissingInvoice_ReturnsNull()
    {
        var result = await _service.MatchAsync(999);

        Assert.Null(result);
    }

    private async Task<Invoice> SeedInvoiceAsync(
        string status,
        decimal invoiceAmount = 150m,
        decimal orderAmount = 150m)
    {
        var request = new PurchaseRequest
        {
            Title = "Office chairs",
            TotalAmount = orderAmount,
            Currency = "NZD",
            Status = "Approved"
        };

        var supplier = new Supplier
        {
            Name = "Test Supplier",
            Email = "supplier@example.com",
            Phone = "",
            IsActive = true
        };

        var order = new PurchaseOrder
        {
            PurchaseRequest = request,
            Supplier = supplier,
            TotalAmount = orderAmount,
            Currency = "NZD",
            Status = "Issued"
        };

        var invoice = new Invoice
        {
            PurchaseOrder = order,
            InvoiceNumber = "TEST-001",
            InvoiceDate = new DateOnly(2026, 12, 1),
            TotalAmount = invoiceAmount,
            Currency = "NZD",
            Status = status
        };

        _db.Invoices.Add(invoice);
        await _db.SaveChangesAsync();

        return invoice;
    }

    public void Dispose()
    {
        _db.Dispose();
        _connection.Dispose();
    }
}
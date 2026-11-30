using Microsoft.EntityFrameworkCore;
using Npgsql;
using ProcureFlow.Api.Contracts;
using ProcureFlow.Api.Data;
using ProcureFlow.Api.Models;

namespace ProcureFlow.Api.Services;

public class InvoiceService
{
    private readonly ProcureFlowDbContext _db;

    public InvoiceService(ProcureFlowDbContext db)
    {
        _db = db;
    }

    public async Task<List<Invoice>> GetAllAsync()
    {
        return await _db.Invoices
            .AsNoTracking()
            .OrderByDescending(x => x.Id)
            .ToListAsync();
    }

    public async Task<Invoice?> GetByIdAsync(int id)
    {
        return await _db.Invoices
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id);
    }

    public async Task<Invoice> CreateAsync(CreateInvoice input)
    {
        if (string.IsNullOrWhiteSpace(input.InvoiceNumber) ||
            input.InvoiceNumber.Trim().Length < 2)
        {
            throw new ArgumentException("Enter a valid invoice number.");
        }

        if (input.InvoiceDate is null ||
            input.InvoiceDate.Value == DateOnly.MinValue)
        {
            throw new ArgumentException("Enter a valid invoice date.");
        }

        if (input.TotalAmount <= 0 ||
            decimal.Round(input.TotalAmount, 2) != input.TotalAmount)
        {
            throw new ArgumentException(
                "Amount must be positive with up to two decimal places.");
        }

        var order = await _db.PurchaseOrders
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == input.PurchaseOrderId);

        if (order is null)
            throw new ArgumentException("Purchase order not found.");

        if (order.Status != "Issued")
            throw new InvalidOperationException(
                "Invoices can only be recorded against Issued orders.");

        if (input.Currency != order.Currency)
            throw new ArgumentException(
                "Invoice currency must match the purchase order.");

        var exists = await _db.Invoices
            .AnyAsync(x => x.PurchaseOrderId == input.PurchaseOrderId);

        if (exists)
            throw new InvalidOperationException(
                "An invoice already exists for this purchase order.");

        var invoice = new Invoice
        {
            PurchaseOrderId = order.Id,
            InvoiceNumber = input.InvoiceNumber.Trim(),
            InvoiceDate = input.InvoiceDate.Value,
            TotalAmount = input.TotalAmount,
            Currency = input.Currency,
            Status = "PendingMatch",
            CreatedAtUtc = DateTime.UtcNow
        };

        _db.Invoices.Add(invoice);

        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException exception)
            when (exception.InnerException is PostgresException
            {
                SqlState: "23505",
                ConstraintName: "IX_Invoices_PurchaseOrderId"
            })
        {
            throw new InvalidOperationException(
                "An invoice already exists for this purchase order.");
        }

        return invoice;
    }

    public async Task<Invoice?> MatchAsync(int id)
    {
        var invoice = await _db.Invoices
            .FirstOrDefaultAsync(x => x.Id == id);

        if (invoice is null)
            return null;

        if (invoice.Status != "PendingMatch")
            throw new InvalidOperationException(
                "Only PendingMatch invoices can be matched.");

        var order = await _db.PurchaseOrders
            .Include(x => x.Items)
            .FirstOrDefaultAsync(x => x.Id == invoice.PurchaseOrderId);

        if (order is null)
            throw new InvalidOperationException(
                "Purchase order not found.");

        if (order.Status != "Issued")
            throw new InvalidOperationException(
                "The purchase order must be Issued.");

        if (invoice.Currency != order.Currency ||
            invoice.TotalAmount != order.TotalAmount)
        {
            throw new InvalidOperationException(
                "Invoice amount and currency must match the purchase order.");
        }

        if (order.Items.Count == 0)
            throw new InvalidOperationException(
                "The purchase order has no items.");

        var itemTotal = order.Items.Sum(x =>
            decimal.Round(
                x.Quantity * x.UnitPrice,
                2,
                MidpointRounding.AwayFromZero));

        if (itemTotal != order.TotalAmount)
            throw new InvalidOperationException(
                "Order item total must match the purchase order amount.");

        foreach (var item in order.Items)
        {
            var received = await _db.GoodsReceipts
                .Where(x => x.PurchaseOrderItemId == item.Id)
                .SumAsync(x => (decimal?)x.QuantityReceived) ?? 0m;

            if (received != item.Quantity)
            {
                throw new InvalidOperationException(
                    $"Item '{item.Description}' must be fully received before matching.");
            }
        }

        invoice.Status = "Matched";

        await _db.SaveChangesAsync();

        return invoice;
    }
    public async Task<Invoice?> ApproveAsync(int id)
{
    var invoice = await _db.Invoices
        .FirstOrDefaultAsync(x => x.Id == id);

    if (invoice is null)
        return null;

    if (invoice.Status != "Matched")
        throw new InvalidOperationException(
            "Only Matched invoices can be approved.");

    invoice.Status = "Approved";

    await _db.SaveChangesAsync();

    return invoice;
}
}
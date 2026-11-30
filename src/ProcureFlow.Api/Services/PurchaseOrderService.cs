using Microsoft.EntityFrameworkCore;
using Npgsql;
using ProcureFlow.Api.Contracts;
using ProcureFlow.Api.Data;
using ProcureFlow.Api.Models;

namespace ProcureFlow.Api.Services;

public class PurchaseOrderService
{
    private readonly ProcureFlowDbContext _db;

    public PurchaseOrderService(ProcureFlowDbContext db)
    {
        _db = db;
    }

    public async Task<List<PurchaseOrder>> GetAllAsync()
    {
        return await _db.PurchaseOrders
            .AsNoTracking()
            .OrderByDescending(x => x.Id)
            .ToListAsync();
    }

    public async Task<PurchaseOrder?> GetByIdAsync(int id)
    {
        return await _db.PurchaseOrders
            .AsNoTracking()
            .Include(x => x.Items)
            .FirstOrDefaultAsync(x => x.Id == id);
    }

    public async Task<PurchaseOrder> CreateAsync(
        CreatePurchaseOrder input)
    {
        var request = await _db.PurchaseRequests
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == input.PurchaseRequestId);

        if (request is null)
            throw new ArgumentException("Purchase request not found.");

        if (request.Status != "Approved")
            throw new InvalidOperationException(
                "Only Approved requests can become purchase orders.");

        var supplier = await _db.Suppliers
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == input.SupplierId);

        if (supplier is null)
            throw new ArgumentException("Supplier not found.");

        if (!supplier.IsActive)
            throw new InvalidOperationException(
                "The supplier must be active.");

        var alreadyExists = await _db.PurchaseOrders
            .AnyAsync(x => x.PurchaseRequestId == input.PurchaseRequestId);

        if (alreadyExists)
            throw new InvalidOperationException(
                "A purchase order already exists for this request.");

        var order = new PurchaseOrder
        {
            PurchaseRequestId = request.Id,
            SupplierId = supplier.Id,
            TotalAmount = request.TotalAmount,
            Currency = request.Currency,
            Status = "Draft",
            CreatedAtUtc = DateTime.UtcNow
        };

        _db.PurchaseOrders.Add(order);

        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException exception)
            when (exception.InnerException is PostgresException
            {
                SqlState: "23505",
                ConstraintName: "IX_PurchaseOrders_PurchaseRequestId"
            })
        {
            throw new InvalidOperationException(
                "A purchase order already exists for this request.");
        }

        return order;
    }

    public async Task<PurchaseOrder?> IssueAsync(int id)
    {
        var order = await _db.PurchaseOrders
            .Include(x => x.Items)
            .FirstOrDefaultAsync(x => x.Id == id);

        if (order is null)
            return null;

        if (order.Status != "Draft")
            throw new InvalidOperationException(
                "Only Draft purchase orders can be issued.");

        if (order.Items.Count == 0)
            throw new InvalidOperationException(
                "Add at least one item before issuing the order.");

        var itemTotal = order.Items.Sum(x =>
            decimal.Round(
                x.Quantity * x.UnitPrice,
                2,
                MidpointRounding.AwayFromZero));

        if (itemTotal != order.TotalAmount)
            throw new InvalidOperationException(
                "Item total must equal the approved order amount.");

        var supplierIsActive = await _db.Suppliers
            .AnyAsync(x => x.Id == order.SupplierId && x.IsActive);

        if (!supplierIsActive)
            throw new InvalidOperationException(
                "The supplier must be active before issuing the order.");

        order.Status = "Issued";

        await _db.SaveChangesAsync();

        return order;
    }

    public async Task<PurchaseOrder?> SetItemsAsync(
        int id,
        SetPurchaseOrderItems input)
    {
        var order = await _db.PurchaseOrders
            .Include(x => x.Items)
            .FirstOrDefaultAsync(x => x.Id == id);

        if (order is null)
            return null;

        if (order.Status != "Draft")
            throw new InvalidOperationException(
                "Only Draft purchase orders can have their items changed.");

        foreach (var item in input.Items)
        {
            if (string.IsNullOrWhiteSpace(item.Description) ||
                item.Description.Trim().Length < 2)
            {
                throw new ArgumentException(
                    "Each item needs a description of at least two characters.");
            }

            if (item.Quantity <= 0 ||
                decimal.Round(item.Quantity, 3) != item.Quantity)
            {
                throw new ArgumentException(
                    "Quantity must be positive with up to three decimal places.");
            }

            if (item.UnitPrice <= 0 ||
                decimal.Round(item.UnitPrice, 2) != item.UnitPrice)
            {
                throw new ArgumentException(
                    "Unit price must be positive with up to two decimal places.");
            }
        }

        var total = input.Items.Sum(x =>
            decimal.Round(
                x.Quantity * x.UnitPrice,
                2,
                MidpointRounding.AwayFromZero));

        if (total != order.TotalAmount)
            throw new ArgumentException(
                $"Item total must equal the approved amount of {order.TotalAmount:0.00}.");

        _db.PurchaseOrderItems.RemoveRange(order.Items);

        order.Items = input.Items.Select(x => new PurchaseOrderItem
        {
            Description = x.Description.Trim(),
            Quantity = x.Quantity,
            UnitPrice = x.UnitPrice
        }).ToList();

        await _db.SaveChangesAsync();

        return order;
    }

    public async Task<DeliverySummary?> GetDeliverySummaryAsync(int id)
    {
        var orderExists = await _db.PurchaseOrders
            .AnyAsync(x => x.Id == id);

        if (!orderExists)
            return null;

        var quantities = await _db.PurchaseOrderItems
            .AsNoTracking()
            .Where(x => x.PurchaseOrderId == id)
            .OrderBy(x => x.Id)
            .Select(x => new
            {
                x.Id,
                x.Description,
                x.Quantity,
                Received = _db.GoodsReceipts
                    .Where(r => r.PurchaseOrderItemId == x.Id)
                    .Sum(r => (decimal?)r.QuantityReceived) ?? 0m
            })
            .ToListAsync();

        var items = quantities.Select(x => new DeliveryItemSummary(
            x.Id,
            x.Description,
            x.Quantity,
            x.Received,
            x.Quantity - x.Received
        )).ToList();

        var status = "NotReceived";

        if (items.Count == 0)
            status = "NoItems";
        else if (items.All(x => x.QuantityRemaining == 0))
            status = "FullyReceived";
        else if (items.Any(x => x.QuantityReceived > 0))
            status = "PartiallyReceived";

        return new DeliverySummary(id, status, items);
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
        .FirstAsync(x => x.Id == invoice.PurchaseOrderId);

    if (order.Status != "Issued")
        throw new InvalidOperationException(
            "The purchase order must be Issued.");

    if (invoice.Currency != order.Currency ||
        invoice.TotalAmount != order.TotalAmount)
        throw new InvalidOperationException(
            "Invoice amount and currency must match the purchase order.");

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
            throw new InvalidOperationException(
                $"Item '{item.Description}' must be fully received before matching.");
    }

    invoice.Status = "Matched";
    await _db.SaveChangesAsync();

    return invoice;
}
}
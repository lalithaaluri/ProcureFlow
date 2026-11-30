using Microsoft.EntityFrameworkCore;
using ProcureFlow.Api.Contracts;
using ProcureFlow.Api.Data;
using ProcureFlow.Api.Models;

namespace ProcureFlow.Api.Services;

public class GoodsReceiptService
{
    private readonly ProcureFlowDbContext _db;

    public GoodsReceiptService(ProcureFlowDbContext db)
    {
        _db = db;
    }

    public async Task<GoodsReceipt?> GetByIdAsync(int id)
    {
        return await _db.GoodsReceipts
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id);
    }

    public async Task<GoodsReceipt> CreateAsync(CreateGoodsReceipt input)
    {
        if (input.QuantityReceived <= 0 ||
            decimal.Round(input.QuantityReceived, 3) != input.QuantityReceived)
        {
            throw new ArgumentException(
                "Quantity must be positive with up to three decimal places.");
        }

        if (string.IsNullOrWhiteSpace(input.DeliveryReference) ||
            input.DeliveryReference.Trim().Length < 2)
        {
            throw new ArgumentException(
                "Enter a delivery reference of at least two characters.");
        }

        await using var transaction =
            await _db.Database.BeginTransactionAsync();

        var item = await _db.PurchaseOrderItems
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == input.PurchaseOrderItemId);

        if (item is null)
            throw new ArgumentException("Purchase order item not found.");

        // Lock this order while checking and recording the delivery.
        // This prevents simultaneous receipts exceeding the quantity.
        var orders = await _db.PurchaseOrders
            .FromSqlInterpolated(
                $"""SELECT * FROM "PurchaseOrders" WHERE "Id" = {item.PurchaseOrderId} FOR UPDATE""")
            .ToListAsync();

        var order = orders.Single();

        if (order.Status != "Issued")
            throw new InvalidOperationException(
                "Goods can only be received against an Issued order.");

        var alreadyReceived = await _db.GoodsReceipts
            .Where(x => x.PurchaseOrderItemId == item.Id)
            .SumAsync(x => (decimal?)x.QuantityReceived) ?? 0m;

        var remaining = item.Quantity - alreadyReceived;

        if (input.QuantityReceived > remaining)
            throw new InvalidOperationException(
                $"Quantity exceeds the remaining quantity of {remaining}.");

        var receipt = new GoodsReceipt
        {
            PurchaseOrderItemId = item.Id,
            QuantityReceived = input.QuantityReceived,
            DeliveryReference = input.DeliveryReference.Trim(),
            ReceivedAtUtc = DateTime.UtcNow
        };

        _db.GoodsReceipts.Add(receipt);

        await _db.SaveChangesAsync();
        await transaction.CommitAsync();

        return receipt;
    }
}
using System.Text.Json.Serialization;

namespace ProcureFlow.Api.Models;

public class GoodsReceipt
{
    public int Id { get; set; }

    public int PurchaseOrderItemId { get; set; }

    [JsonIgnore]
    public PurchaseOrderItem PurchaseOrderItem { get; set; } = null!;

    public decimal QuantityReceived { get; set; }

    public string DeliveryReference { get; set; } = string.Empty;

    public DateTime ReceivedAtUtc { get; set; } = DateTime.UtcNow;
}

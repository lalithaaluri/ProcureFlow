using System.Text.Json.Serialization;

namespace ProcureFlow.Api.Models;

public class PurchaseOrderItem
{
    public int Id { get; set; }

    public int PurchaseOrderId { get; set; }

    [JsonIgnore]
    public PurchaseOrder PurchaseOrder { get; set; } = null!;

    public string Description { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    public decimal UnitPrice { get; set; }
}
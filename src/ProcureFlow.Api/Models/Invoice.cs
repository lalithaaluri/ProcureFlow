using System.Text.Json.Serialization;

namespace ProcureFlow.Api.Models;

public class Invoice
{
    public int Id { get; set; }

    public int PurchaseOrderId { get; set; }

    [JsonIgnore]
    public PurchaseOrder PurchaseOrder { get; set; } = null!;

    public string InvoiceNumber { get; set; } = string.Empty;

    public DateOnly InvoiceDate { get; set; }

    public decimal TotalAmount { get; set; }

    public string Currency { get; set; } = "NZD";

    public string Status { get; set; } = "PendingMatch";

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
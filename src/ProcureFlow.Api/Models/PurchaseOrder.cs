namespace ProcureFlow.Api.Models;

public class PurchaseOrder
{
    public int Id { get; set; }

    public int PurchaseRequestId { get; set; }

    public PurchaseRequest PurchaseRequest { get; set; } = null!;

    public int SupplierId { get; set; }

    public Supplier Supplier { get; set; } = null!;

    public decimal TotalAmount { get; set; }

    public string Currency { get; set; } = "NZD";

    public string Status { get; set; } = "Draft";

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public List<PurchaseOrderItem> Items { get; set; } = new();
}
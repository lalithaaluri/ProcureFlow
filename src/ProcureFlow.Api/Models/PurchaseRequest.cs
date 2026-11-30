namespace ProcureFlow.Api.Models;

public class PurchaseRequest
{
    public int Id { get; set; }

    public string Title { get; set; } = string.Empty;

    public decimal TotalAmount { get; set; }

    public string Currency { get; set; } = "NZD";

    public string Status { get; set; } = "Draft";

    public string? CreatedByUserId { get; set; }
}
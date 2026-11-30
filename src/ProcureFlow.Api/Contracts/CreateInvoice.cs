using System.ComponentModel.DataAnnotations;

namespace ProcureFlow.Api.Contracts;

public class CreateInvoice
{
    [Range(1, int.MaxValue)]
    public int PurchaseOrderId { get; set; }

    [Required]
    [StringLength(100, MinimumLength = 2)]
    public string InvoiceNumber { get; set; } = string.Empty;

    [Required]
    public DateOnly? InvoiceDate { get; set; }

    [Range(typeof(decimal), "0.01", "10000000")]
    public decimal TotalAmount { get; set; }

    [Required]
    [RegularExpression("^NZD$")]
    public string Currency { get; set; } = "NZD";
}
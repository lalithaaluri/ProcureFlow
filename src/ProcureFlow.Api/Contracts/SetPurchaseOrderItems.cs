using System.ComponentModel.DataAnnotations;

namespace ProcureFlow.Api.Contracts;

public class SetPurchaseOrderItems
{
    [Required]
    [MinLength(1)]
    [MaxLength(100)]
    public List<PurchaseOrderItemInput> Items { get; set; } = new();
}

public class PurchaseOrderItemInput
{
    [Required]
    [StringLength(300, MinimumLength = 2)]
    public string Description { get; set; } = string.Empty;

    [Range(typeof(decimal), "0.001", "1000000")]
    public decimal Quantity { get; set; }

    [Range(typeof(decimal), "0.01", "10000000")]
    public decimal UnitPrice { get; set; }
}
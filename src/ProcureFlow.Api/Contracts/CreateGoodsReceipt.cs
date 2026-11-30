using System.ComponentModel.DataAnnotations;

namespace ProcureFlow.Api.Contracts;

public class CreateGoodsReceipt
{
    [Range(1, int.MaxValue)]
    public int PurchaseOrderItemId { get; set; }

    [Range(typeof(decimal), "0.001", "1000000")]
    public decimal QuantityReceived { get; set; }

    [Required]
    [StringLength(100, MinimumLength = 2)]
    public string DeliveryReference { get; set; } = string.Empty;
}
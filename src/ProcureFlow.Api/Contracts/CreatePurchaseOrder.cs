using System.ComponentModel.DataAnnotations;

namespace ProcureFlow.Api.Contracts;

public class CreatePurchaseOrder
{
    [Range(1, int.MaxValue)]
    public int PurchaseRequestId { get; set; }

    [Range(1, int.MaxValue)]
    public int SupplierId { get; set; }
}
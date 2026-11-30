using System.ComponentModel.DataAnnotations;

namespace ProcureFlow.Api.Contracts;

public class CreatePurchaseRequest
{
    [Required]
    [StringLength(200, MinimumLength = 3)]
    public string Title { get; set; } = string.Empty;

    [Range(typeof(decimal), "0.01", "10000000")]
    public decimal TotalAmount { get; set; }

    [Required]
    [RegularExpression("^NZD$",
        ErrorMessage = "Only NZD is supported currently.")]
    public string Currency { get; set; } = "NZD";
}
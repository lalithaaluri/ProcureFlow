using System.ComponentModel.DataAnnotations;

namespace ProcureFlow.Api.Contracts;

public class UpdateSupplierStatus
{
    [Required]
    public bool? IsActive { get; set; }
}
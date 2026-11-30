using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProcureFlow.Api.Contracts;
using ProcureFlow.Api.Models;
using ProcureFlow.Api.Services;

namespace ProcureFlow.Api.Controllers;

[ApiController]
[Route("api/suppliers")]
[Authorize]
public class SuppliersController : ControllerBase
{
    private readonly SupplierService _service;

    public SuppliersController(SupplierService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<List<Supplier>>> GetAll()
    {
        return Ok(await _service.GetAllAsync());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Supplier>> GetById(int id)
    {
        var supplier = await _service.GetByIdAsync(id);

        if (supplier is null)
            return NotFound(new { message = "Supplier not found." });

        return Ok(supplier);
    }

    [HttpPost]
    [Authorize(Roles = "Procurement,Admin")]
    public async Task<ActionResult<Supplier>> Create(
        [FromBody] CreateSupplier input)
    {
        var supplier = await _service.CreateAsync(input);

        return CreatedAtAction(
            nameof(GetById),
            new { id = supplier.Id },
            supplier);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Procurement,Admin")]
    public async Task<ActionResult<Supplier>> Update(
        int id,
        [FromBody] CreateSupplier input)
    {
        var supplier = await _service.UpdateAsync(id, input);

        if (supplier is null)
            return NotFound(new { message = "Supplier not found." });

        return Ok(supplier);
    }

    [HttpPatch("{id:int}/status")]
    [Authorize(Roles = "Procurement,Admin")]
    public async Task<ActionResult<Supplier>> UpdateStatus(
        int id,
        [FromBody] UpdateSupplierStatus input)
    {
        if (input.IsActive is null)
            return BadRequest(new { message = "IsActive is required." });

        var supplier = await _service.SetActiveAsync(
            id,
            input.IsActive.Value);

        if (supplier is null)
            return NotFound(new { message = "Supplier not found." });

        return Ok(supplier);
    }
}
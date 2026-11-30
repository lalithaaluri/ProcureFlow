using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProcureFlow.Api.Contracts;
using ProcureFlow.Api.Models;
using ProcureFlow.Api.Services;

namespace ProcureFlow.Api.Controllers;

[ApiController]
[Route("api/invoices")]
[Authorize]
public class InvoicesController : ControllerBase
{
    private readonly InvoiceService _service;

    public InvoicesController(InvoiceService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<List<Invoice>>> GetAll()
    {
        return Ok(await _service.GetAllAsync());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Invoice>> GetById(int id)
    {
        var invoice = await _service.GetByIdAsync(id);

        if (invoice is null)
            return NotFound(new { message = "Invoice not found." });

        return Ok(invoice);
    }

    [HttpPost]
    [Authorize(Roles = "Finance,Admin")]
    public async Task<ActionResult<Invoice>> Create(
        [FromBody] CreateInvoice input)
    {
        try
        {
            var invoice = await _service.CreateAsync(input);

            return CreatedAtAction(
                nameof(GetById),
                new { id = invoice.Id },
                invoice);
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new { message = exception.Message });
        }
    }

    [HttpPost("{id:int}/match")]
    [Authorize(Roles = "Finance,Admin")]
    public async Task<ActionResult<Invoice>> Match(int id)
    {
        try
        {
            var invoice = await _service.MatchAsync(id);

            if (invoice is null)
                return NotFound(new { message = "Invoice not found." });

            return Ok(invoice);
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new { message = exception.Message });
        }
    }

    [HttpPost("{id:int}/approve")]
    [Authorize(Roles = "Finance,Admin")]
    public async Task<ActionResult<Invoice>> Approve(int id)
    {
        try
        {
            var invoice = await _service.ApproveAsync(id);

            if (invoice is null)
                return NotFound(new { message = "Invoice not found." });

            return Ok(invoice);
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new { message = exception.Message });
        }
    }
}
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProcureFlow.Api.Contracts;
using ProcureFlow.Api.Models;
using ProcureFlow.Api.Services;

namespace ProcureFlow.Api.Controllers;

[ApiController]
[Route("api/purchase-orders")]
[Authorize]
public class PurchaseOrdersController : ControllerBase
{
    private readonly PurchaseOrderService _service;

    public PurchaseOrdersController(PurchaseOrderService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<List<PurchaseOrder>>> GetAll()
    {
        return Ok(await _service.GetAllAsync());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PurchaseOrder>> GetById(int id)
    {
        var order = await _service.GetByIdAsync(id);

        if (order is null)
            return NotFound(new { message = "Purchase order not found." });

        return Ok(order);
    }

    [HttpPost]
    [Authorize(Roles = "Procurement,Admin")]
    public async Task<ActionResult<PurchaseOrder>> Create(
        [FromBody] CreatePurchaseOrder input)
    {
        try
        {
            var order = await _service.CreateAsync(input);

            return CreatedAtAction(
                nameof(GetById),
                new { id = order.Id },
                order);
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

    [HttpPost("{id:int}/issue")]
    [Authorize(Roles = "Procurement,Admin")]
    public async Task<ActionResult<PurchaseOrder>> Issue(int id)
    {
        try
        {
            var order = await _service.IssueAsync(id);

            if (order is null)
                return NotFound(new { message = "Purchase order not found." });

            return Ok(order);
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new { message = exception.Message });
        }
    }

    [HttpPut("{id:int}/items")]
    [Authorize(Roles = "Procurement,Admin")]
    public async Task<ActionResult<PurchaseOrder>> SetItems(
        int id,
        [FromBody] SetPurchaseOrderItems input)
    {
        try
        {
            var order = await _service.SetItemsAsync(id, input);

            if (order is null)
                return NotFound(new { message = "Purchase order not found." });

            return Ok(order);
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

    [HttpGet("{id:int}/delivery-summary")]
    public async Task<ActionResult<DeliverySummary>> GetDeliverySummary(int id)
    {
        var summary = await _service.GetDeliverySummaryAsync(id);

        if (summary is null)
            return NotFound(new { message = "Purchase order not found." });

        return Ok(summary);
    }
}
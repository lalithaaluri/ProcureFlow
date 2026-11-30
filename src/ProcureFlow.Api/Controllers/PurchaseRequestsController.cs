using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProcureFlow.Api.Contracts;
using ProcureFlow.Api.Models;
using ProcureFlow.Api.Services;

namespace ProcureFlow.Api.Controllers;

[ApiController]
[Route("api/purchase-requests")]
[Authorize]
public class PurchaseRequestsController : ControllerBase
{
    private readonly PurchaseRequestService _service;

    public PurchaseRequestsController(PurchaseRequestService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<List<PurchaseRequest>>> GetAll()
    {
        return Ok(await _service.GetAllAsync());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PurchaseRequest>> GetById(int id)
    {
        var request = await _service.GetByIdAsync(id);

        if (request is null)
            return NotFound(new { message = "Purchase request not found." });

        return Ok(request);
    }

    [HttpPost]
    [Authorize(Roles = "Employee,Admin")]
    public async Task<ActionResult<PurchaseRequest>> Create(
        [FromBody] CreatePurchaseRequest input)
    {
        var request = await _service.CreateAsync(input);

        return CreatedAtAction(
            nameof(GetById),
            new { id = request.Id },
            request);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Employee,Admin")]
    public async Task<ActionResult<PurchaseRequest>> Update(
        int id,
        [FromBody] CreatePurchaseRequest input)
    {
        try
        {
            var request = await _service.UpdateDraftAsync(id, input);

            if (request is null)
                return NotFound(new { message = "Purchase request not found." });

            return Ok(request);
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new { message = exception.Message });
        }
    }

    [HttpPost("{id:int}/submit")]
    [Authorize(Roles = "Employee,Admin")]
    public async Task<ActionResult<PurchaseRequest>> Submit(int id)
    {
        try
        {
            var request = await _service.SubmitAsync(id);

            if (request is null)
                return NotFound(new { message = "Purchase request not found." });

            return Ok(request);
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new { message = exception.Message });
        }
    }

    [HttpPost("{id:int}/approve")]
    [Authorize(Roles = "Manager,Admin")]
    public async Task<ActionResult<PurchaseRequest>> Approve(int id)
    {
        try
        {
            var request = await _service.ApproveAsync(id);

            if (request is null)
                return NotFound(new { message = "Purchase request not found." });

            return Ok(request);
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new { message = exception.Message });
        }
    }

    [HttpPost("{id:int}/reject")]
    [Authorize(Roles = "Manager,Admin")]
    public async Task<ActionResult<PurchaseRequest>> Reject(int id)
    {
        try
        {
            var request = await _service.RejectAsync(id);

            if (request is null)
                return NotFound(new { message = "Purchase request not found." });

            return Ok(request);
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new { message = exception.Message });
        }
    }
}
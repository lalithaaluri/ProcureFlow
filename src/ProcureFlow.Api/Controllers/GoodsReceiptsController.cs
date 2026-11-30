using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProcureFlow.Api.Contracts;
using ProcureFlow.Api.Models;
using ProcureFlow.Api.Services;

namespace ProcureFlow.Api.Controllers;

[ApiController]
[Route("api/goods-receipts")]
[Authorize]
public class GoodsReceiptsController : ControllerBase
{
    private readonly GoodsReceiptService _service;

    public GoodsReceiptsController(GoodsReceiptService service)
    {
        _service = service;
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<GoodsReceipt>> GetById(int id)
    {
        var receipt = await _service.GetByIdAsync(id);

        if (receipt is null)
            return NotFound(new { message = "Goods receipt not found." });

        return Ok(receipt);
    }

    [HttpPost]
    [Authorize(Roles = "Procurement,Admin")]
    public async Task<ActionResult<GoodsReceipt>> Create(
        [FromBody] CreateGoodsReceipt input)
    {
        try
        {
            var receipt = await _service.CreateAsync(input);

            return CreatedAtAction(
                nameof(GetById),
                new { id = receipt.Id },
                receipt);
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
}
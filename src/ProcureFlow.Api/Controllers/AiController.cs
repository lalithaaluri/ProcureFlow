using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ProcureFlow.Api.Data;
using ProcureFlow.Api.Services;

namespace ProcureFlow.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/ai")]
public class AiController : ControllerBase
{
    private readonly ProcureFlowDbContext _db;
    private readonly GeminiService _gemini;

    public AiController(
        ProcureFlowDbContext db,
        GeminiService gemini)
    {
        _db = db;
        _gemini = gemini;
    }

    [HttpPost("requests/{id:int}/summary")]
    [Authorize(Roles = "Employee,Manager,Procurement,Finance,Admin")]
    public async Task<IActionResult> SummariseRequest(
        int id,
        CancellationToken cancellationToken)
    {
        var request = await _db.PurchaseRequests
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.Id == id, cancellationToken);

        if (request is null)
            return NotFound();

        var canReviewOthers =
            User.IsInRole("Admin")
            || User.IsInRole("Manager")
            || User.IsInRole("Procurement")
            || User.IsInRole("Finance");

        if (!canReviewOthers
            && request.CreatedByUserId
                != User.FindFirstValue(ClaimTypes.NameIdentifier))
        {
            return NotFound();
        }

        return await Generate(
            "Summarise this purchase request. Its purpose is known only from its title. Do not invent a justification or recommend automatic approval.",
            new
            {
                request.Id,
                request.Title,
                request.TotalAmount,
                request.Currency,
                request.Status
            },
            cancellationToken);
    }

    [HttpPost("invoices/{id:int}/explanation")]
    [Authorize(Roles = "Finance,Admin")]
    public async Task<IActionResult> ExplainInvoice(
        int id,
        CancellationToken cancellationToken)
    {
        var invoice = await _db.Invoices
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.Id == id, cancellationToken);

        if (invoice is null)
            return NotFound();

        var order = await _db.PurchaseOrders
            .AsNoTracking()
            .Include(x => x.Items)
            .FirstOrDefaultAsync(
                x => x.Id == invoice.PurchaseOrderId,
                cancellationToken);

        if (order is null)
            return NotFound();

        var receipts = await _db.GoodsReceipts
            .AsNoTracking()
            .Where(x =>
                x.PurchaseOrderItem.PurchaseOrderId == order.Id)
            .Select(x => new
            {
                x.PurchaseOrderItemId,
                x.QuantityReceived
            })
            .ToListAsync(cancellationToken);

        var items = order.Items.Select(item => new
        {
            item.Id,
            item.Description,
            QuantityOrdered = item.Quantity,
            item.UnitPrice,
            LineTotal = Math.Round(
                item.Quantity * item.UnitPrice,
                2,
                MidpointRounding.AwayFromZero),
            QuantityReceived = receipts
                .Where(x => x.PurchaseOrderItemId == item.Id)
                .Sum(x => x.QuantityReceived)
        }).ToArray();

        var checks = new List<string>();

        if (invoice.TotalAmount != order.TotalAmount)
            checks.Add("Invoice amount differs from the order amount.");

        if (invoice.Currency != order.Currency)
            checks.Add("Invoice currency differs from the order currency.");

        if (order.Status != "Issued")
            checks.Add("The purchase order is not Issued.");

        if (items.Length == 0)
            checks.Add("The purchase order has no items.");
        else if (items.Sum(x => x.LineTotal) != order.TotalAmount)
            checks.Add("Order item totals differ from the order amount.");

        if (items.Any(x =>
                x.QuantityReceived != x.QuantityOrdered))
            checks.Add("Received quantities do not exactly match ordered quantities.");

        return await Generate(
            """
            Explain this invoice's current status and the supplied matching
            checks. The application calculated the checks; treat them as
            authoritative for this snapshot. An empty checks list means no
            discrepancies were found by these checks, not that the invoice
            has automatically been matched or approved. Explain any difference
            and suggest a next step for a human. Invoice approval is not payment.
            """,
            new
            {
                Invoice = new
                {
                    invoice.Id,
                    invoice.TotalAmount,
                    invoice.Currency,
                    invoice.Status
                },
                Order = new
                {
                    order.Id,
                    order.TotalAmount,
                    order.Currency,
                    order.Status
                },
                AmountDifference =
                    invoice.TotalAmount - order.TotalAmount,
                MatchingChecks = checks,
                Items = items
            },
            cancellationToken);
    }

    private async Task<IActionResult> Generate(
        string task,
        object facts,
        CancellationToken cancellationToken)
    {
        try
        {
            var explanation = await _gemini.ExplainAsync(
                task, facts, cancellationToken);

            return Ok(new
            {
                explanation,
                notice = "AI-generated guidance. Verify against the saved records before taking action.",
                generatedAtUtc = DateTime.UtcNow
            });
        }
        catch (InvalidOperationException exception)
        {
            return Problem(
                title: "AI assistant unavailable",
                detail: exception.Message,
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }
    }
}
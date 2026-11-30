using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using ProcureFlow.Api.Contracts;
using ProcureFlow.Api.Data;
using ProcureFlow.Api.Models;

namespace ProcureFlow.Api.Services;

public class PurchaseRequestService
{
    private readonly ProcureFlowDbContext _db;
    private readonly IHttpContextAccessor _httpContextAccessor;

    public PurchaseRequestService(
        ProcureFlowDbContext db,
        IHttpContextAccessor httpContextAccessor)
    {
        _db = db;
        _httpContextAccessor = httpContextAccessor;
    }

    private ClaimsPrincipal CurrentUser =>
        _httpContextAccessor.HttpContext?.User
        ?? throw new InvalidOperationException(
            "An authenticated user is required.");

    private string GetCurrentUserId()
    {
        var user = CurrentUser;
        var userId = user.FindFirstValue(ClaimTypes.NameIdentifier);

        if (user.Identity?.IsAuthenticated != true ||
            string.IsNullOrWhiteSpace(userId))
        {
            throw new InvalidOperationException(
                "An authenticated user is required.");
        }

        return userId;
    }

    private IQueryable<PurchaseRequest> EditableRequests()
    {
        var userId = GetCurrentUserId();

        if (CurrentUser.IsInRole("Admin"))
            return _db.PurchaseRequests;

        return _db.PurchaseRequests
            .Where(request => request.CreatedByUserId == userId);
    }

    public async Task<List<PurchaseRequest>> GetAllAsync()
    {
        return await _db.PurchaseRequests
            .AsNoTracking()
            .OrderByDescending(request => request.Id)
            .ToListAsync();
    }

    public async Task<PurchaseRequest?> GetByIdAsync(int id)
    {
        return await _db.PurchaseRequests
            .AsNoTracking()
            .FirstOrDefaultAsync(request => request.Id == id);
    }

    public async Task<PurchaseRequest> CreateAsync(
        CreatePurchaseRequest input)
    {
        var request = new PurchaseRequest
        {
            Title = input.Title.Trim(),
            TotalAmount = input.TotalAmount,
            Currency = input.Currency,
            Status = "Draft",
            CreatedByUserId = GetCurrentUserId()
        };

        _db.PurchaseRequests.Add(request);
        await _db.SaveChangesAsync();

        return request;
    }

    public async Task<PurchaseRequest?> UpdateDraftAsync(
        int id,
        CreatePurchaseRequest input)
    {
        var request = await EditableRequests()
            .FirstOrDefaultAsync(request => request.Id == id);

        if (request is null)
            return null;

        if (request.Status != "Draft")
        {
            throw new InvalidOperationException(
                "Only Draft purchase requests can be edited.");
        }

        request.Title = input.Title.Trim();
        request.TotalAmount = input.TotalAmount;
        request.Currency = input.Currency;

        await _db.SaveChangesAsync();

        return request;
    }

    public async Task<PurchaseRequest?> SubmitAsync(int id)
    {
        var request = await EditableRequests()
            .FirstOrDefaultAsync(request => request.Id == id);

        if (request is null)
            return null;

        if (request.Status != "Draft")
        {
            throw new InvalidOperationException(
                "Only Draft requests can be submitted.");
        }

        request.Status = "Submitted";
        await _db.SaveChangesAsync();

        return request;
    }

    public async Task<PurchaseRequest?> ApproveAsync(int id)
    {
        var request = await _db.PurchaseRequests
            .FirstOrDefaultAsync(request => request.Id == id);

        if (request is null)
            return null;

        if (request.Status != "Submitted")
        {
            throw new InvalidOperationException(
                "Only Submitted requests can be approved.");
        }

        request.Status = "Approved";
        await _db.SaveChangesAsync();

        return request;
    }

    public async Task<PurchaseRequest?> RejectAsync(int id)
    {
        var request = await _db.PurchaseRequests
            .FirstOrDefaultAsync(request => request.Id == id);

        if (request is null)
            return null;

        if (request.Status != "Submitted")
        {
            throw new InvalidOperationException(
                "Only Submitted requests can be rejected.");
        }

        request.Status = "Rejected";
        await _db.SaveChangesAsync();

        return request;
    }
}
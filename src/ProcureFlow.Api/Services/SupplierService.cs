using Microsoft.EntityFrameworkCore;
using ProcureFlow.Api.Contracts;
using ProcureFlow.Api.Data;
using ProcureFlow.Api.Models;

namespace ProcureFlow.Api.Services;

public class SupplierService
{
    private readonly ProcureFlowDbContext _db;

    public SupplierService(ProcureFlowDbContext db)
    {
        _db = db;
    }

    public async Task<List<Supplier>> GetAllAsync()
    {
        return await _db.Suppliers
            .AsNoTracking()
            .OrderBy(x => x.Name)
            .ToListAsync();
    }

    public async Task<Supplier?> GetByIdAsync(int id)
    {
        return await _db.Suppliers
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id);
    }

    public async Task<Supplier> CreateAsync(CreateSupplier input)
    {
        var supplier = new Supplier
        {
            Name = input.Name.Trim(),
            Email = input.Email.Trim(),
            Phone = input.Phone.Trim(),
            IsActive = true,
            CreatedAtUtc = DateTime.UtcNow
        };

        _db.Suppliers.Add(supplier);
        await _db.SaveChangesAsync();

        return supplier;
    }
    public async Task<Supplier?> UpdateAsync(int id, CreateSupplier input)
{
    var supplier = await _db.Suppliers
        .FirstOrDefaultAsync(x => x.Id == id);

    if (supplier is null)
        return null;

    supplier.Name = input.Name.Trim();
    supplier.Email = input.Email.Trim();
    supplier.Phone = input.Phone.Trim();

    await _db.SaveChangesAsync();

    return supplier;
}
public async Task<Supplier?> SetActiveAsync(int id, bool isActive)
{
    var supplier = await _db.Suppliers
        .FirstOrDefaultAsync(x => x.Id == id);

    if (supplier is null)
        return null;

    supplier.IsActive = isActive;

    await _db.SaveChangesAsync();

    return supplier;
}
}
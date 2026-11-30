using Microsoft.EntityFrameworkCore;
using ProcureFlow.Api.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;

namespace ProcureFlow.Api.Data;

public class ProcureFlowDbContext : IdentityDbContext<ApplicationUser>
{
    public ProcureFlowDbContext(
        DbContextOptions<ProcureFlowDbContext> options)
        : base(options)
    {
    }

    public DbSet<PurchaseRequest> PurchaseRequests =>
        Set<PurchaseRequest>();

    public DbSet<Supplier> Suppliers =>
        Set<Supplier>();

    public DbSet<PurchaseOrder> PurchaseOrders =>
        Set<PurchaseOrder>();

    public DbSet<PurchaseOrderItem> PurchaseOrderItems =>
        Set<PurchaseOrderItem>();

    public DbSet<GoodsReceipt> GoodsReceipts =>
        Set<GoodsReceipt>();
    public DbSet<Invoice> Invoices => Set<Invoice>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        var request = modelBuilder.Entity<PurchaseRequest>();

        request.HasKey(x => x.Id);

        request.Property(x => x.Title)
            .HasMaxLength(200)
            .IsRequired();

        request.Property(x => x.TotalAmount)
            .HasPrecision(18, 2);

        request.Property(x => x.Currency)
            .HasMaxLength(3)
            .IsRequired();

        request.Property(x => x.Status)
            .HasMaxLength(30)
            .IsRequired();

        var supplier = modelBuilder.Entity<Supplier>();

        supplier.HasKey(x => x.Id);

        supplier.Property(x => x.Name)
            .HasMaxLength(200)
            .IsRequired();

        supplier.Property(x => x.Email)
            .HasMaxLength(254)
            .IsRequired();

        supplier.Property(x => x.Phone)
            .HasMaxLength(30);

        supplier.HasIndex(x => x.Name);

        var order = modelBuilder.Entity<PurchaseOrder>();

        order.HasKey(x => x.Id);

        order.Property(x => x.TotalAmount)
            .HasPrecision(18, 2);

        order.Property(x => x.Currency)
            .HasMaxLength(3)
            .IsRequired();

        order.Property(x => x.Status)
            .HasMaxLength(30)
            .IsRequired();

        order.HasOne(x => x.PurchaseRequest)
            .WithMany()
            .HasForeignKey(x => x.PurchaseRequestId)
            .OnDelete(DeleteBehavior.Restrict);

        order.HasOne(x => x.Supplier)
            .WithMany()
            .HasForeignKey(x => x.SupplierId)
            .OnDelete(DeleteBehavior.Restrict);

        order.HasIndex(x => x.PurchaseRequestId)
            .IsUnique();

        var item = modelBuilder.Entity<PurchaseOrderItem>();

        item.HasKey(x => x.Id);

        item.Property(x => x.Description)
            .HasMaxLength(300)
            .IsRequired();

        item.Property(x => x.Quantity)
            .HasPrecision(12, 3);

        item.Property(x => x.UnitPrice)
            .HasPrecision(18, 2);

        item.HasOne(x => x.PurchaseOrder)
            .WithMany(x => x.Items)
            .HasForeignKey(x => x.PurchaseOrderId)
            .OnDelete(DeleteBehavior.Restrict);

        var invoice = modelBuilder.Entity<Invoice>();

invoice.HasKey(x => x.Id);

invoice.Property(x => x.InvoiceNumber)
    .HasMaxLength(100)
    .IsRequired();

invoice.Property(x => x.TotalAmount)
    .HasPrecision(18, 2);

invoice.Property(x => x.Currency)
    .HasMaxLength(3)
    .IsRequired();

invoice.Property(x => x.Status)
    .HasMaxLength(30)
    .IsRequired();

invoice.HasOne(x => x.PurchaseOrder)
    .WithMany()
    .HasForeignKey(x => x.PurchaseOrderId)
    .OnDelete(DeleteBehavior.Restrict);

invoice.HasIndex(x => x.PurchaseOrderId)
    .IsUnique();
    var receipt = modelBuilder.Entity<GoodsReceipt>();

        receipt.HasKey(x => x.Id);

        receipt.Property(x => x.QuantityReceived)
            .HasPrecision(12, 3);

        receipt.Property(x => x.DeliveryReference)
            .HasMaxLength(100)
            .IsRequired();

        receipt.HasOne(x => x.PurchaseOrderItem)
            .WithMany()
            .HasForeignKey(x => x.PurchaseOrderItemId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
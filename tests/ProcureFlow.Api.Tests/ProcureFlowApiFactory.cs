using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using ProcureFlow.Api.Data;

namespace ProcureFlow.Api.Tests;

public class ProcureFlowApiFactory : WebApplicationFactory<Program>
{
    private readonly SqliteConnection _connection;

    public ProcureFlowApiFactory()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<ProcureFlowDbContext>()
            .UseSqlite(_connection)
            .Options;

        using var db = new ProcureFlowDbContext(options);
        db.Database.EnsureCreated();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // Avoid development-only account assignments during tests.
        builder.UseEnvironment("Testing");

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<ProcureFlowDbContext>();
            services.RemoveAll<
                DbContextOptions<ProcureFlowDbContext>>();
            services.RemoveAll<
                IDbContextOptionsConfiguration<ProcureFlowDbContext>>();

            services.AddDbContext<ProcureFlowDbContext>(options =>
                options.UseSqlite(_connection));
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);

        if (disposing)
            _connection.Dispose();
    }
}
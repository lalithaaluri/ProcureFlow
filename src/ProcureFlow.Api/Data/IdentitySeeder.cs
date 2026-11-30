using Microsoft.AspNetCore.Identity;
using ProcureFlow.Api.Models;

namespace ProcureFlow.Api.Data;

public static class IdentitySeeder
{
    public static async Task SeedRolesAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();

        var roleManager = scope.ServiceProvider
            .GetRequiredService<RoleManager<IdentityRole>>();

        string[] roles =
        [
            "Employee",
            "Manager",
            "Procurement",
            "Finance",
            "Admin"
        ];

        foreach (var role in roles)
        {
            if (await roleManager.RoleExistsAsync(role))
                continue;

            var result = await roleManager.CreateAsync(
                new IdentityRole(role));

            EnsureSucceeded(result);
        }

        var environment = scope.ServiceProvider
            .GetRequiredService<IWebHostEnvironment>();

        if (!environment.IsDevelopment())
            return;

        var configuration = scope.ServiceProvider
            .GetRequiredService<IConfiguration>();

        var userManager = scope.ServiceProvider
            .GetRequiredService<UserManager<ApplicationUser>>();

        await AssignRoleAsync(
            userManager,
            configuration["DevelopmentAdmin:Email"],
            "Admin");

        await AssignRoleAsync(
            userManager,
            configuration["DevelopmentEmployee:Email"],
            "Employee");
    }

    private static async Task AssignRoleAsync(
        UserManager<ApplicationUser> userManager,
        string? email,
        string role)
    {
        if (string.IsNullOrWhiteSpace(email))
            return;

        var user = await userManager.FindByEmailAsync(email.Trim());

        if (user is null)
        {
            throw new InvalidOperationException(
                $"The configured development {role} account was not found. " +
                "Use the email of an existing registered account.");
        }

        if (role == "Employee" &&
            await userManager.IsInRoleAsync(user, "Admin"))
        {
            throw new InvalidOperationException(
                "Choose a separate non-Admin account for Employee testing.");
        }

        if (!await userManager.IsInRoleAsync(user, role))
        {
            var result = await userManager.AddToRoleAsync(user, role);
            EnsureSucceeded(result);
        }
    }

    private static void EnsureSucceeded(IdentityResult result)
    {
        if (!result.Succeeded)
        {
            throw new InvalidOperationException(
                string.Join("; ",
                    result.Errors.Select(x => x.Description)));
        }
    }
}
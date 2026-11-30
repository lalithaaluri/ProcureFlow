# ProcureFlow

A procurement management application built with C#/.NET 10,
ASP.NET Core, Entity Framework Core and PostgreSQL.

Currently a backend prototype. Frontend, automated tests and
deployment are planned.

## Features

- Purchase requests: create, edit, submit, approve and reject.
- Supplier management and activation status.
- Purchase orders with line items and issuing.
- Goods receipts and delivery summaries.
- Invoice recording, matching and approval.
- ASP.NET Core Identity registration and bearer authentication.
- Role-based permissions.
- Request ownership checks for editing and submission.

## Workflow

- Purchase request: Draft → Submitted → Approved or Rejected.
- Purchase order: Draft → Issued.
- Invoice: PendingMatch → Matched → Approved.

## Permissions

| Action | Role |
| --- | --- |
| Read records | Any authenticated user |
| Create, edit and submit requests | Employee or Admin |
| Approve or reject requests | Manager or Admin |
| Manage suppliers, orders and receipts | Procurement or Admin |
| Create, match and approve invoices | Finance or Admin |

Employees can edit and submit only their own requests.
Admin can manage any request. Existing records created before
ownership was introduced have no owner.

Read access currently covers all records for authenticated users.
Department restrictions and prevention of self-approval are not
implemented.

## Project structure

Backend: `src/ProcureFlow.Api`

- Controllers: HTTP endpoints and authorization.
- Contracts: request and response contracts.
- Services: business rules and database operations.
- Models: database entities.
- Data: database context and development role seeding.
- Migrations: database schema changes.

## Local setup

Requires .NET 10 SDK, PostgreSQL and EF Core 10 CLI tools.
Run these commands from the repository root using PowerShell.

### Restore dependencies

```powershell
dotnet restore
```

Install EF tools if needed:

```powershell
dotnet tool install --global dotnet-ef --version "10.*"
```

### Configure PostgreSQL

Create a local database named `procureflow`, then configure your
connection using User Secrets. Replace the example credentials locally.

```powershell
dotnet user-secrets set "ConnectionStrings:ProcureFlow" "Host=localhost;Port=5432;Database=procureflow;Username=YOUR_USER;Password=YOUR_PASSWORD" --project src/ProcureFlow.Api
```

### Apply migrations and run

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet ef database update --project src/ProcureFlow.Api
dotnet run --project src/ProcureFlow.Api --urls http://localhost:5050
```

API: http://localhost:5050

Development OpenAPI document: http://localhost:5050/openapi/v1.json

## Authentication

Register using `POST /api/auth/register` with email and password.

Passwords require at least 10 characters, uppercase, lowercase,
a digit and a symbol.

Log in using `POST /api/auth/login?useCookies=false`.

Send the returned access token in the request header:

```text
Authorization: Bearer <accessToken>
```

Identity bearer tokens are not JWTs.
New accounts do not automatically receive business roles.

## Development role assignment

Register separate Admin and Employee accounts first.
Stop the API, then run in its terminal:

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Development"
$env:DevelopmentAdmin__Email = Read-Host "Registered Admin email"
$env:DevelopmentEmployee__Email = Read-Host "Registered Employee email"
dotnet run --project src/ProcureFlow.Api --urls http://localhost:5050
```

The seeder assigns roles to existing accounts only in Development.
Log in again after assigning roles.

## Verification

Manually tested using PowerShell:

- Authenticated reads and anonymous access denial.
- Supplier changes denied for an account without required roles.
- Employee request creation, owner editing and submission.
- Employee approval denied and Admin approval allowed.

## Next steps

- Test ownership with two separate Employee accounts.
- Add automated API integration tests.
- Build the frontend.
- Add CI and deployment.
- Extend approval policies, audit history and role management.
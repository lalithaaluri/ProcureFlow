# ProcureFlow

A procurement workflow application built with ASP.NET Core,
React, TypeScript and PostgreSQL.

ProcureFlow covers purchase requests, approvals, supplier management,
purchase orders, goods receipts and invoice matching.

## Technology

- ASP.NET Core / .NET 10
- Entity Framework Core and PostgreSQL
- ASP.NET Core Identity with bearer authentication
- React, TypeScript and Vite
- pnpm and ESLint
- xUnit and ASP.NET Core integration tests
- GitHub Actions

## Features

### Purchase requests

- Create and edit drafts.
- Submit requests for approval.
- Approve or reject submitted requests.
- Restrict Employee editing and submission to their own requests.
- Allow Admin accounts to manage drafts.

### Suppliers

- View suppliers.
- Create and edit supplier details.
- Activate or deactivate suppliers.

### Purchase orders

- Create an order from an approved request.
- Select an active supplier.
- Add and edit draft order items.
- Validate item totals against the approved amount.
- Issue orders after their items are saved.

### Goods receipts

- Record deliveries against issued order items.
- Support partial deliveries.
- Show ordered, received and remaining quantities.
- Prevent receipts exceeding the remaining quantity.

### Invoices

- Record supplier invoices against issued orders.
- Allow one invoice per purchase order.
- Match invoice amounts and currencies against purchase orders.
- Require complete delivery before matching.
- Approve matched invoices.

## Workflow

1. An Employee creates a purchase request.
2. The Employee submits the draft.
3. A Manager or Admin approves or rejects it.
4. Procurement creates a purchase order for an approved request.
5. Procurement adds items and issues the order.
6. Procurement records delivery of the goods.
7. Finance records the supplier's invoice.
8. Finance matches the invoice against the order and received goods.
9. Finance approves the matched invoice.

Invoice approval does not mean payment has been made.
Payment processing is not implemented.

## Roles

| Action | Roles |
| --- | --- |
| View procurement records | Any authenticated account |
| Create purchase requests | Employee, Admin |
| Edit and submit drafts | Employee for their own requests, Admin |
| Approve or reject requests | Manager, Admin |
| Manage suppliers | Procurement, Admin |
| Create and issue purchase orders | Procurement, Admin |
| Record goods receipts | Procurement, Admin |
| Create, match and approve invoices | Finance, Admin |

The API enforces permissions independently of the frontend.

Authenticated read access is currently shared across procurement
records. Department-level and ownership-based read filtering are
not implemented.

## Project structure

- `src/ProcureFlow.Api` — backend API
- `src/ProcureFlow.Web` — React frontend
- `tests/ProcureFlow.Api.Tests` — backend tests
- `.github/workflows` — automated checks

## Local requirements

- .NET 10 SDK
- Node.js 24
- pnpm 10
- PostgreSQL

## Backend setup

Create a local PostgreSQL database named `procureflow`.

From the repository root, configure the connection using .NET
User Secrets. Replace the placeholders with your local credentials:

```powershell
dotnet user-secrets set "ConnectionStrings:ProcureFlow" "Host=localhost;Port=5432;Database=procureflow;Username=YOUR_USERNAME;Password=YOUR_PASSWORD" --project src/ProcureFlow.Api
```

Apply database migrations:

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet ef database update --project src/ProcureFlow.Api
```

Run the API:

```powershell
dotnet run --project src/ProcureFlow.Api --urls http://localhost:5050
```

Keep this terminal running.

## Development accounts

Register an account through:

```text
POST /api/auth/register
```

Registration requires an email and password. The configured password
policy requires at least ten characters, including uppercase,
lowercase, a digit and a non-alphanumeric character.

For local development, existing registered accounts can be assigned
Admin or Employee roles through development configuration.

In the API terminal, stop the API and set the relevant values:

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Development"
$env:DevelopmentAdmin__Email = "YOUR_REGISTERED_ADMIN_EMAIL"
$env:DevelopmentEmployee__Email = "YOUR_REGISTERED_EMPLOYEE_EMAIL"
dotnet run --project src/ProcureFlow.Api --urls http://localhost:5050
```

Use different accounts for Admin and Employee testing.

Development role assignment is disabled outside the Development
environment. A production role-management interface is not implemented.

## Frontend setup

Open another terminal:

```powershell
cd src/ProcureFlow.Web
pnpm install --frozen-lockfile
pnpm dev
```

Open:

```text
http://localhost:5173
```

The Vite development server proxies `/api` requests to:

```text
http://localhost:5050
```

Both the frontend and API must be running.

## Authentication

Sign in using an existing registered account.

The frontend keeps the access token in memory. Refreshing the browser
or closing the tab requires signing in again.

ASP.NET Core Identity issues the bearer tokens. They are not JWTs.

## Verification

Run backend tests from the repository root:

```powershell
dotnet test tests/ProcureFlow.Api.Tests
```

Run frontend checks:

```powershell
cd src/ProcureFlow.Web
pnpm lint
pnpm build
```

The backend test suite includes purchase request ownership and
HTTP authentication/authorization checks.

The main procurement workflow has also been checked manually.
Automated coverage of the complete order, delivery and invoice
workflow remains a next step.

## Continuous integration

GitHub Actions runs backend build/tests and frontend build/lint
checks on pushes and pull requests to `main`.

## Current limitations

- NZD is the only supported currency.
- One purchase order per purchase request.
- One invoice per purchase order.
- Order item totals must equal the approved request amount.
- Issued order items cannot be edited.
- Invoice matching requires all order items to be fully received.
- No payment processing, supplier portal or automatic invoice generation.
- No approval audit history or self-approval prevention.
- No AI features implemented.
- Production deployment remains to be configured.

## Next steps

- Expand automated workflow tests.
- Improve visibility of success and error messages.
- Add audit history and stronger approval policies.
- Add production role management.
- Configure deployment and production authentication settings.
## Running with Docker

The React frontend runs in Nginx, which forwards `/api/` requests to
the ASP.NET Core API. The API connects to PostgreSQL on the host machine.

### Requirements

- Docker Desktop running.
- Host PostgreSQL running with the database and migrations already configured.
- Containers initially created using `compose.yaml` and a valid
  `ConnectionStrings__ProcureFlow` environment variable.
- Existing Docker volume `procureflow-keys` for authentication keys.

### Start existing containers

```powershell
docker start procureflow-api-local
docker start procureflow-web-local
```

Open http://127.0.0.1:8088 and sign in.

### Stop existing containers

```powershell
docker stop procureflow-web-local procureflow-api-local
```

### View logs

```powershell
docker logs --tail 50 procureflow-api-local
docker logs --tail 50 procureflow-web-local
```

### Configuration notes

- The API is available locally on http://127.0.0.1:5051.
- The database remains on the host; it is not included in Compose.
- Authentication keys persist in the `procureflow-keys` volume.
- Creating or rebuilding containers with Compose requires the database
  connection environment variable in the same terminal.
- Compose commands validate that variable, including `start` and `stop`.
  The direct Docker commands above restart existing containers without it.
- Keep database passwords and connection strings out of Git.
- This configuration is for local use. Public hosting and HTTPS remain
  to be configured.
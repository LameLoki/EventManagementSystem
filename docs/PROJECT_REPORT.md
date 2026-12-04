# Event Management System (EMS) — Project Report & Architecture Documentation

**Prepared for:** XYZ Events Pvt Ltd (Individual Capstone Project)  
**Repository:** https://github.com/LameLoki/EventManagementSystem  

---

## 1. Problem Statement & Objectives

XYZ Events Pvt Ltd previously managed technical conferences, workshops, webinars, and hackathons manually using Excel spreadsheets, emails, and Microsoft Teams messages. This manual process caused four major operational issues:

1. **Duplicate registrations** from manual entry across multiple channels.
2. **No seat/capacity enforcement**, leading to overbooking.
3. **No secure authentication or role separation**, leaving event and participant data unprotected.
4. **Difficulty tracking participants and generating reports** in real time.

The objective of this project is to deliver a secure, full-stack digital **Event Management System (EMS)** with role-based access control, automated booking & capacity management, analytics dashboards, automated unit tests, CI/CD with GitHub Actions, and cloud deployment on Azure App Service.

---

## 2. System Architecture

The application follows a decoupled client-server architecture packaged together for single-origin production hosting on Azure App Service:

```
┌───────────────────────────┐          HTTPS / JSON (JWT)          ┌───────────────────────────────┐
│   React 18 SPA Frontend   │  ─────────────────────────────────►  │  ASP.NET Core 10 Web API      │
│  (Vite + Tailwind CSS)    │                                      │  (EMS.API)                    │
│                           │  ◄─────────────────────────────────  │                               │
│  - AuthContext (JWT)      │     Served from wwwroot/ in prod     │  - Controllers (Auth, Events, │
│  - RoleRoute / Protected  │                                      │    Bookings, Reports, Users)  │
│  - Recharts Dashboard     │                                      │  - ExceptionMiddleware        │
└───────────────────────────┘                                      │  - TokenService (JWT)         │
                                                                   └───────────────┬───────────────┘
                                                                                   │ EF Core 8
                                                                                   ▼
                                                                   ┌───────────────────────────────┐
                                                                   │       SQLite Database         │
                                                                   │  (Local: ems.db |             │
                                                                   │   Azure: /home/ems.db)        │
                                                                   └───────────────────────────────┘
```

### Technology Stack

| Layer | Technology |
|-------|------------|
| **Backend API** | ASP.NET Core (.NET 10) Web API |
| **ORM & Database** | Entity Framework Core 8 + SQLite |
| **Authentication** | ASP.NET Core Identity + JWT Bearer Tokens |
| **API Documentation** | Swagger / Swashbuckle (with JWT Bearer support) |
| **Frontend SPA** | React 18, Vite, Tailwind CSS v4 |
| **Frontend Libraries** | Axios (JWT interceptor), React Router v6, `jwt-decode`, Recharts, `react-hot-toast` |
| **Testing** | xUnit (`EMS.Tests`) |
| **CI/CD** | GitHub Actions (`.github/workflows/ci-cd.yml`) |
| **Cloud Hosting** | Azure App Service (Linux) |

---

## 3. Repository & Code Structure

```
EventManagementSystem/
├── .github/workflows/ci-cd.yml      # CI/CD build, test, and Azure deploy workflow
├── docs/PROJECT_REPORT.md           # Project report & architecture notes
├── EMS.API/                         # ASP.NET Core Web API backend
│   ├── Controllers/
│   │   ├── AuthController.cs        # Register, login, profile endpoints
│   │   ├── EventsController.cs      # Event CRUD, publish, cancel, search
│   │   ├── BookingsController.cs    # Book, cancel, my bookings, event participants
│   │   ├── ReportsController.cs     # Dashboard metrics, event report, popular events
│   │   └── UsersController.cs       # SuperAdmin user list, role changes, deletion
│   ├── Data/
│   │   ├── ApplicationDbContext.cs  # EF Core DbContext & entity constraints/indexes
│   │   └── DbSeeder.cs              # Seeds roles and default SuperAdmin user
│   ├── DTOs/                        # Request/Response DTOs (never expose entities)
│   ├── Middleware/
│   │   └── ExceptionMiddleware.cs   # Global exception handler (ProblemDetails JSON)
│   ├── Models/                      # ApplicationUser, Event, Booking, Enums
│   ├── Services/
│   │   ├── ITokenService.cs
│   │   └── TokenService.cs          # JWT token generation with role & user claims
│   └── Program.cs                   # DI, Identity, JWT, CORS, Swagger, SPA fallback
├── EMS.Tests/                       # Automated xUnit test suite
│   ├── TestDbFixture.cs             # Isolated SQLite in-memory/file test fixture
│   ├── EventsControllerTests.cs     # Event lifecycle, ownership & RBAC tests
│   └── BookingsControllerTests.cs   # Capacity, duplicate prevention & cancel tests
├── ems-frontend/                    # React + Vite + Tailwind frontend
│   └── src/
│       ├── components/              # Navbar, ProtectedRoute, RoleRoute, StatusBadge, LoadingSpinner
│       ├── context/AuthContext.jsx  # JWT persistence, decoding & role state
│       ├── pages/                   # Login, Register, Dashboard, EventList, EventDetail,
│       │                            # CreateEvent, MyBookings, AdminPanel
│       └── services/api.js          # Axios client with Bearer token & 401 interceptor
├── EventManagementSystem.sln
└── README.md
```

---

## 4. Database Design & Entities

Defined in `EMS.API/Models/` and configured in `ApplicationDbContext`:

1. **`ApplicationUser`** (extends `IdentityUser`)
   - `Id`, `Email`, `FullName` (max 150, required), `CreatedAt`
   - Navigation: `OrganisedEvents`, `Bookings`
2. **`Event`**
   - `Id`, `Title` (max 200), `Description` (max 2000), `EventDate`, `Location` (max 300), `Capacity`, `AvailableSeats`, `Status` (`Draft`, `Published`, `Completed`, `Cancelled`), `OrganiserId` (FK to `ApplicationUser`, `Restrict` delete), `CreatedAt`, `UpdatedAt`
   - Indexes on `Status`, `EventDate`, `OrganiserId`
3. **`Booking`**
   - `Id`, `EventId` (FK to `Event`, `Cascade` delete), `UserId` (FK to `ApplicationUser`, `Restrict` delete), `BookingDate`, `Status` (`Confirmed`, `Cancelled`)
   - Indexes on `EventId`, `UserId`, and composite `(EventId, UserId)`

---

## 5. Authentication, Authorization & Key Design Decisions

### Role-Based Access Control (RBAC)
Three roles are seeded on startup by `DbSeeder.SeedAsync`:
- **`SuperAdmin`**: Full system access, view dashboard & reports, manage any event, list users, change user roles, and delete users.
- **`EventOrganiser`**: Create/edit/publish/cancel/delete own events, view participant booking lists for own events, and access reports.
- **`Participant`**: Default role assigned upon public registration; browse published events, book available seats, view booking history, and cancel bookings.

### Key Architectural Decisions
- **DTO Isolation**: Every API endpoint accepts and returns typed DTOs (`DTOs/Auth`, `DTOs/Events`, `DTOs/Bookings`, `DTOs/Reports`) rather than exposing EF Core entity models directly.
- **Transactional Seat & Duplicate Control**: `BookingsController.CreateBooking` and `CancelBooking` execute inside explicit database transactions (`BeginTransactionAsync()`), verifying `EventStatus.Published`, `AvailableSeats > 0`, and absence of an existing `Confirmed` booking (`409 Conflict` on duplicate) before updating `AvailableSeats`.
- **Stateless JWT Auth**: `TokenService` issues HMAC-SHA256 signed JWT tokens carrying `userId`, `email`, `fullName`, and `role` claims, validated on every request via `JwtBearerDefaults`.
- **Global Error Handling**: `ExceptionMiddleware` catches unhandled exceptions and returns standardized `application/problem+json` `ProblemDetails` responses without leaking stack traces in production.
- **Same-Origin Production Hosting**: During CI/CD, the built React `dist/` bundle is placed inside the backend's `wwwroot/` directory (`app.UseStaticFiles()` + `MapFallbackToFile("index.html")`), allowing a single Azure Web App to serve both UI and API cleanly over `/api`.
- **Persistent Azure SQLite Path**: When running on Azure App Service (`WEBSITE_SITE_NAME` detected), `Program.cs` stores the SQLite file at `/home/ems.db` so data persists outside the deployment package directory.

---

## 6. API Endpoints Summary

| Module | Endpoint | Method | Access |
|--------|----------|--------|--------|
| **Auth** | `/api/auth/register` | `POST` | Public |
| | `/api/auth/login` | `POST` | Public |
| | `/api/auth/profile` | `GET` | Authenticated |
| **Events** | `/api/events` | `GET` | Public (Published) / Admin & Organiser (All) |
| | `/api/events/{id}` | `GET` | Public (Published) / Admin & Organiser (All) |
| | `/api/events` | `POST` | `EventOrganiser`, `SuperAdmin` |
| | `/api/events/{id}` | `PUT` / `DELETE` | Owner or `SuperAdmin` |
| | `/api/events/{id}/publish` | `PUT` | Owner or `SuperAdmin` |
| | `/api/events/{id}/cancel` | `PUT` | Owner or `SuperAdmin` |
| **Bookings** | `/api/bookings` | `POST` | `Participant` |
| | `/api/bookings/{id}` | `DELETE` | Booking Owner |
| | `/api/bookings/my` | `GET` | Authenticated |
| | `/api/bookings/event/{eventId}` | `GET` | Event Owner or `SuperAdmin` |
| **Reports** | `/api/reports/dashboard` | `GET` | `SuperAdmin`, `EventOrganiser` |
| | `/api/reports/event/{id}` | `GET` | `SuperAdmin`, `EventOrganiser` |
| | `/api/reports/popular-events` | `GET` | `SuperAdmin`, `EventOrganiser` |
| **Users** | `/api/users` | `GET` | `SuperAdmin` |
| | `/api/users/change-role` | `PUT` | `SuperAdmin` |
| | `/api/users/{id}` | `DELETE` | `SuperAdmin` |

---

## 7. Automated Testing

The `EMS.Tests` project uses **xUnit** with an isolated SQLite fixture (`TestDbFixture`) to verify core business rules without mocks hiding DB behavior:
- **Booking Tests (`BookingsControllerTests`)**: Seat decrement on valid booking, capacity-full rejection (`400 BadRequest`), unpublished event rejection (`Draft`/`Cancelled`/`Completed`), duplicate confirmed booking prevention (`409 Conflict` with seat preservation), multi-participant capacity enforcement, and cancellation seat restoration.
- **Event Tests (`EventsControllerTests`)**: New event creation defaults (`Draft`, `AvailableSeats == Capacity`), owner publish transition, invalid state publish rejection, cross-organiser authorization (`Forbid`), `SuperAdmin` override, and event cancellation cancelling confirmed bookings and restoring seats.

---

## 8. CI/CD Pipeline & Azure Deployment

The GitHub Actions workflow (`.github/workflows/ci-cd.yml`) runs on pushes and pull requests to `main`:
1. **`build-backend`**: Sets up `.NET 10`, restores `EventManagementSystem.sln`, builds in `Release`, runs `dotnet test --no-build --configuration Release`, publishes `EMS.API`, and uploads `backend-app`.
2. **`build-frontend`**: Sets up Node.js 20, installs dependencies via `npm ci`, builds production assets (`npm run build`), and uploads `frontend-app`.
3. **`deploy`** *(on `push` to `main` when `vars.AZURE_WEBAPP_NAME` is configured)*: Combines `backend-app` and `frontend-app` (`./deploy/wwwroot`) and deploys to Azure App Service via `azure/webapps-deploy@v3` using GitHub Secrets (`AZURE_WEBAPP_PUBLISH_PROFILE`).

Production secrets (`Jwt__Key`, `Jwt__Issuer`, `Jwt__Audience`) are stored in Azure App Service Environment Variables and never committed to source control.

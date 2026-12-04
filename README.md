# 🎫 Event Management System (EMS)

A full-stack web application for managing events, bookings, and participants. Built with **ASP.NET Core 10 Web API** (backend) and **React 18 + Vite + Tailwind CSS** (frontend).

## 📋 Features

### Role-Based Access Control
| Role | Capabilities |
|------|-------------|
| **Super Admin** | Manage all events, users, view reports, change roles |
| **Event Organiser** | Create/edit/publish events, view bookings for own events |
| **Participant** | Browse events, book/cancel registrations, view booking history |

### Core Functionality
- 🔐 **Secure Authentication** — JWT-based login with role claims
- 📅 **Event Management** — Create, edit, publish, cancel events with capacity tracking
- 🎟️ **Booking System** — Register for events with duplicate prevention & capacity control
- 📊 **Dashboard & Reports** — Statistics, popular events chart, utilization metrics
- 👥 **User Management** — Admin panel to manage users and assign roles

## 🏗️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | ASP.NET Core 10 Web API |
| Frontend | React 18 + Vite |
| Styling | Tailwind CSS |
| Database | SQLite (dev) / Azure SQL (prod) |
| Auth | ASP.NET Identity + JWT |
| ORM | Entity Framework Core |
| CI/CD | GitHub Actions |
| Hosting | Azure App Service (Free Tier) |

## 🚀 Getting Started

### Prerequisites
- [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0)
- [Node.js 20+](https://nodejs.org/)
- [Git](https://git-scm.com/)

### Backend Setup

```bash
cd EMS.API
dotnet restore
dotnet ef database update    # Apply migrations (or the app auto-creates the DB)
dotnet run                   # Runs on http://localhost:5000
```

### Frontend Setup

```bash
cd ems-frontend
npm install
npm run dev                  # Runs on http://localhost:5173
```

### Default Admin Credentials
| Email | Password |
|-------|----------|
| admin@ems.com | Admin@123 |

## 📁 Project Structure

```
EventManagementSystem/
├── .github/workflows/       # CI/CD pipeline
│   └── ci-cd.yml
├── EMS.API/                 # ASP.NET Core 10 Backend
│   ├── Controllers/         # API endpoints
│   ├── Models/              # Entity models
│   ├── DTOs/                # Data transfer objects
│   ├── Data/                # DbContext & seed data
│   ├── Services/            # Business logic (TokenService)
│   ├── Middleware/           # Exception handling
│   ├── Program.cs           # App configuration
│   └── appsettings.json     # Configuration
├── ems-frontend/            # React Frontend
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   ├── context/         # Auth context provider
│   │   ├── pages/           # Page components
│   │   ├── services/        # API service layer
│   │   ├── App.jsx          # Route definitions
│   │   └── main.jsx         # Entry point
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## 🔌 API Endpoints

### Authentication
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/api/auth/register` | Public | Register new user |
| POST | `/api/auth/login` | Public | Login & get JWT token |
| GET | `/api/auth/profile` | Authenticated | Get current user profile |

### Events
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/events` | Public | List events (with search) |
| GET | `/api/events/{id}` | Public | Get event details |
| POST | `/api/events` | Organiser/Admin | Create new event |
| PUT | `/api/events/{id}` | Owner/Admin | Update event |
| DELETE | `/api/events/{id}` | Owner/Admin | Delete event |
| PUT | `/api/events/{id}/publish` | Owner/Admin | Publish event |
| PUT | `/api/events/{id}/cancel` | Owner/Admin | Cancel event |

### Bookings
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/api/bookings` | Participant | Book an event |
| DELETE | `/api/bookings/{id}` | Owner | Cancel booking |
| GET | `/api/bookings/my` | Authenticated | My bookings |
| GET | `/api/bookings/event/{id}` | Organiser/Admin | Event participants |

### Reports
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/reports/dashboard` | Organiser/Admin | Dashboard stats |
| GET | `/api/reports/event/{id}` | Organiser/Admin | Event report |
| GET | `/api/reports/popular-events` | Organiser/Admin | Top 5 popular events |

### User Management
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/users` | SuperAdmin | List all users |
| PUT | `/api/users/change-role` | SuperAdmin | Change user role |
| DELETE | `/api/users/{id}` | SuperAdmin | Delete user |

## ⚙️ CI/CD Pipeline

The GitHub Actions workflow (`.github/workflows/ci-cd.yml`) runs on every push/PR to `main`:

1. **Build Backend** — Restore, build, publish .NET app
2. **Build Frontend** — Install deps, build React app
3. **Deploy** — Deploy to Azure App Service (on push to main only)

### Setup Secrets
Add these in GitHub → Settings → Secrets and variables → Actions:
- `AZURE_WEBAPP_PUBLISH_PROFILE` — Download from Azure App Service → Overview → Get Publish Profile

Add this in GitHub → Settings → Secrets and variables → Actions → Variables:
- `AZURE_WEBAPP_NAME` — Your Azure App Service name

## ☁️ Azure Deployment

1. Create a **Resource Group** in Azure Portal
2. Create an **App Service** (F1 Free tier, .NET 10, Linux)
3. Create an **Azure SQL Database** (Free tier: 32GB)
4. Configure App Service → Configuration → Application Settings:
   - `ConnectionStrings__DefaultConnection`: your Azure SQL connection string
   - `Jwt__Key`: your secret key
   - `Jwt__Issuer`: EMS.API
   - `Jwt__Audience`: EMS.Client
5. Download Publish Profile → Add to GitHub Secrets
6. Push to main → Auto-deploys via GitHub Actions

## 📝 License

This project is built as a Capstone Project for educational purposes.

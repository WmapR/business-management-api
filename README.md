# WMSI Business Management System

A full-stack business management application for managing customers, products, orders, inventory, users, and business analytics.

Developed by **Walter Rubén Marín** — WMSI Soluciones.

![Backend](https://img.shields.io/badge/Backend-FastAPI-009688)
![Database](https://img.shields.io/badge/Database-PostgreSQL%2017-336791)
![Frontend](https://img.shields.io/badge/Frontend-React%20%2B%20TypeScript-3178C6)
![Tests](https://img.shields.io/badge/Tests-770%20passing-brightgreen)
![Backend coverage](https://img.shields.io/badge/Backend%20coverage-93%25-brightgreen)

## Overview

This project demonstrates the design and implementation of a business application across the full software stack: relational database modeling, REST API development, authentication and authorization, transactional inventory management, responsive web interfaces, and automated testing.

The backend uses FastAPI and PostgreSQL. The frontend is a React and TypeScript single-page application with a Spanish-language interface.

## Features

- **Authentication:** JWT access tokens, password hashing, token invalidation through versioning, login rate limiting, and password changes.
- **User administration:** Role-based access control, account activation/deactivation, and protection against removing the last active administrator.
- **Customer management:** Create, view, update, search, paginate, and deactivate customer records.
- **Product management:** Maintain product information, prices, and inventory availability.
- **Order management:** Create orders with multiple line items, confirm orders, and cancel orders.
- **Inventory management:** Record stock entries and exits and maintain an auditable movement history.
- **Business dashboard:** View confirmed sales, order statistics, low-stock products, top-selling products, and inventory valuation.
- **Data integrity:** Database transactions, row-level locking for critical stock operations, and concurrency tests.
- **Database migrations:** Version-controlled PostgreSQL schema with Alembic.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Backend | Python, FastAPI, Pydantic, Uvicorn |
| Database | PostgreSQL 17, SQLAlchemy, Psycopg, Alembic |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| UI and visualization | Lucide React, Recharts |
| API client | Axios |
| Authentication | JWT, password hashing with pwdlib |
| Testing | Pytest, Vitest, React Testing Library |
| Static analysis | Bandit, ESLint |
| Infrastructure | Docker, Docker Compose |

## Application screenshots

### Dashboard

![Dashboard](docs/screenshots/dashboard.png)

### Authentication

![Login](docs/screenshots/login.png)

### Customers

![Customers](docs/screenshots/customers.png)

### Products

![Products](docs/screenshots/products.png)

### Orders

![Orders](docs/screenshots/orders.png)

### Inventory

![Inventory](docs/screenshots/inventory.png)

### User administration

![Users](docs/screenshots/users.png)

### Interactive API documentation

![Swagger API](docs/screenshots/api-docs.png)

## Architecture

```mermaid
flowchart LR
    UI["React / TypeScript"] -->|"HTTP / JSON / JWT"| API["FastAPI routers"]
    API --> DEP["Authentication and permissions"]
    API --> SVC["Business services"]
    SVC --> ORM["SQLAlchemy"]
    ORM --> DB[("PostgreSQL")]
    MIG["Alembic migrations"] --> DB
```

The backend separates request handling, data validation, business rules, and persistence. The frontend separates page components, authentication state, layouts, typed data models, and API services.

### Order and inventory workflow

1. Create an order in the pending state.
2. Confirm the order after checking availability.
3. Deduct stock and record stock movements in the same transaction.
4. If a confirmed order is cancelled, restore stock and record compensating movements.

Pending orders do not deduct stock. Critical inventory operations use PostgreSQL row locks to prevent conflicting updates.

## Project structure

```text
business-management-api/
├── app/
│   ├── cli/            # Administrative and maintenance commands
│   ├── core/           # Authentication and authorization
│   ├── models/         # SQLAlchemy models
│   ├── routers/        # REST API endpoints
│   ├── schemas/        # Pydantic schemas
│   ├── services/       # Business logic
│   ├── config.py
│   ├── database.py
│   └── main.py
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── contexts/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── test/
│   │   └── types/
│   └── package.json
├── migrations/
│   └── versions/
├── tests/
├── .env.example
├── alembic.ini
├── docker-compose.yml
├── requirements.txt
├── requirements-dev.txt
└── README.md
```

## Getting started

The following instructions describe the local Windows PowerShell development workflow. Install Python, Node.js with npm, Docker with Compose, and Git first. Use runtime versions compatible with the dependency manifests.

### 1. Clone the repository

```powershell
git clone https://github.com/WmapR/business-management-api.git
cd business-management-api
```

### 2. Configure the Python environment

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

If PowerShell blocks activation, you can use the virtual environment's Python executable directly or adjust execution policy for the current process only.

### 3. Configure environment variables

```powershell
Copy-Item .env.example .env
```

Edit the local .env file. Set the database connection URL, a unique JWT secret, and any other required settings listed in the example configuration. Make the PostgreSQL credentials consistent with the Compose configuration.

Generate a random secret locally:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

Do not commit real credentials or local environment files.

### 4. Start PostgreSQL

Start Docker and inspect the Compose service names:

```powershell
docker compose config --services
```

Start the PostgreSQL service:

```powershell
docker compose up -d db
docker compose ps
```

The local development setup uses PostgreSQL on host port 5433.

### 5. Apply database migrations

```powershell
python -m alembic upgrade head
python -m alembic current
```

Use the administrative CLI to provision an administrator according to its prompts or command-line usage:

```powershell
python -m app.cli.create_admin
```

### 6. Run the API

```powershell
python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

| Resource | Local URL |
| --- | --- |
| API | http://127.0.0.1:8001 |
| Interactive Swagger documentation | http://127.0.0.1:8001/docs |
| ReDoc | http://127.0.0.1:8001/redoc |
| Health check | http://127.0.0.1:8001/health |
| Database health check | http://127.0.0.1:8001/health/database |

Swagger and ReDoc are available when enabled in the application settings.

### 7. Run the frontend

Open a second terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173** and log in with your local administrator account.

The Vite development proxy forwards requests from /api to the backend on port 8001.

## REST API overview

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | /auth/register | Register a user |
| POST | /auth/login | Authenticate and obtain an access token |
| GET | /auth/me | Retrieve authenticated user information |
| GET, POST | /customers | List or create customers |
| GET, PUT, DELETE | /customers/{id} | Retrieve, update, or deactivate a customer |
| GET, POST | /products | List or create products |
| GET, PUT, DELETE | /products/{id} | Retrieve, update, or deactivate a product |
| GET, POST | /orders | List or create orders |
| GET | /orders/{id} | Retrieve order details |
| POST | /orders/{id}/confirm | Confirm an order |
| POST | /orders/{id}/cancel | Cancel an order |
| GET | /inventory/movements | List stock movements |
| GET | /inventory/products/{id} | Retrieve product movement history |
| POST | /inventory/entry | Register a stock entry |
| POST | /inventory/exit | Register a stock exit |
| GET | /dashboard/summary | Retrieve business metrics |
| GET | /dashboard/low-stock | Retrieve low-stock products |
| GET | /dashboard/top-products | Retrieve top-selling products |
| GET | /users | List users |
| PATCH | /users/{id}/role | Update a user's role |
| PATCH | /users/{id}/status | Update a user's account status |
| PUT | /users/me/password | Change the current user's password |

Protected endpoints require bearer-token authentication and, where applicable, administrator permissions. See the generated OpenAPI documentation for request and response schemas.

## Testing and quality

Latest local validation reported on **December 18, 2026**:

| Check | Result |
| --- | --- |
| Backend tests | 292 passed |
| Frontend tests | 478 passed |
| Total automated tests | 770 passed |
| Backend coverage (including branches) | 93% |
| Frontend line coverage | 51.17% |
| Frontend API service coverage | 100% |
| Frontend production build | Passed |
| ESLint | No errors reported |
| Bandit (medium/high severity scan) | No issues identified |
| Alembic migration status | At head |

Backend tests include authentication, authorization, configuration, administrative commands, CRUD operations, stock transactions, concurrency, rate limiting, and token invalidation. Frontend tests cover authentication, API services, navigation, layouts, and several core pages.

### Backend tests

Install the development dependencies from the project root:

```powershell
python -m pip install -r requirements-dev.txt
```

Before running tests, create a separate PostgreSQL database named `business_test_db` and configure a private `.env.test` file using the test database URL and a test-only JWT secret. The test configuration checks the database name, host (127.0.0.1), port (5433), and PostgreSQL backend before running database operations.

**Never run database tests against a database containing real business data.** The integration tests clear tables in the isolated test database.

```powershell
python -m pytest -q --cov=app --cov-branch --cov-report=term-missing
python -m bandit -r app -ll
```

### Frontend tests and build

```powershell
cd frontend
npm run test
npm run test:coverage
npm run lint
npm run build
```

The production assets are generated in `frontend/dist/`. Serving the frontend outside the Vite development server requires a web server configured for SPA routing and an /api reverse proxy to the API.

## Security and development status

- Passwords are stored as hashes.
- JWTs have expiration and token version checks.
- Administrator-only operations enforce backend authorization.
- Login attempts are rate limited using database-backed counters.
- Database credentials and JWT secrets are configured outside source control.

The project is at the first portfolio release milestone. Static analysis and test coverage are useful quality indicators, not guarantees of security or production readiness.

Remaining work includes direct frontend page tests for orders, inventory, users, and settings; end-to-end browser tests; continuous integration; and public deployment with production-specific configuration.

## Author

**Walter Rubén Marín**  
Software Developer | University Programmer

- GitHub: [WmapR](https://github.com/WmapR)
- LinkedIn: [Walter Rubén Marín](https://www.linkedin.com/in/wmsiwaltermarin/)
- WMSI Soluciones: [wmsisoluciones.net](https://wmsisoluciones.net)

## License

See the [LICENSE](LICENSE) file in the repository.


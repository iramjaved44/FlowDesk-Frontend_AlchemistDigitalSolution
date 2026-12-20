# FlowDesk — Client Portal, Project Tracker & Invoice Management UI

A responsive, production-grade frontend for software agencies and digital studios to manage clients, track projects & milestones, run an interactive Kanban task board, and create / print professional invoices — all in one place.

Built with **React 18**, **TypeScript**, **Vite** and **Tailwind CSS**. It is designed to pair directly with the **FlowDesk Backend REST API**, and ships with a complete **mock-data fallback** so it can be demoed instantly without a server (switch with one environment variable).

| | |
| :--- | :--- |
| 🔗 **Live demo** | https://flowdesk-frontendalchemistdigitalso.vercel.app |
| 💻 **GitHub repository** | https://github.com/iramjaved44/FlowDesk-Frontend_AlchemistDigitalSolution |

---

## ✨ Key Features

### 1. Authentication & Role-Based Views
- **One single entry point** — the public Home page has just one **“Login to FlowDesk”** button. Admin and Client use the **same login form**; after signing in the app recognises the role and shows the matching dashboard.
- **Login & Registration** pages with client-side validation, **password visibility toggle**, password-strength checklist, confirm-password check and **clear inline error messages** under every field. *Create account* and *Forgot password?* are secondary links on the Login page.
- **Public registration creates Client accounts only.** Nobody can self-register as an Admin — admin accounts are provisioned by the agency / backend.
- **Protected routes** — unauthenticated users are redirected to `/login` (and sent back to the page they wanted after signing in). Logged-in users are kept away from `/login` and `/register`.
- **Session handling** — the session survives a refresh, is cleared on logout (also in other open tabs) or when the API answers `401`, and the Back button can never re-open a protected page after logout.
- **Token storage** — two modes: (1) default: Bearer token in `sessionStorage` / `localStorage` ("Keep me signed in"); (2) **recommended for production:** `VITE_USE_COOKIE_AUTH=true` — the backend keeps the session in an **HttpOnly + Secure + SameSite cookie**, so JavaScript never touches a token.
- Two roles with **role-specific navigation and permissions**:
  - **Admin Dashboard** – total clients, active projects, pending tasks, overdue invoices, revenue & outstanding balance, revenue chart, projects by status, deadlines. Can manage all clients, create / edit / delete projects, assign tasks, create / edit invoices, mark invoices sent / paid, and see agency-wide summary metrics.
  - **Client Dashboard** – *My Projects, My Tasks, Upcoming Milestones, My Invoices* only. Sees **only their own projects**, tracks milestone progress, **comments on tasks**, and views / prints **their own invoices** (drafts are never shown to clients). Kanban is read-only for clients.

### 2. Projects Dashboard & Kanban Task Board
- **Dashboard** with KPI cards — *Active Projects, Pending Tasks, Overdue Invoices, Total Revenue / Outstanding Balance* — plus charts: monthly revenue (paid vs outstanding), projects-by-status donut, task pipeline, upcoming deadlines and overdue-invoice alerts. All numbers are calculated from live data.
- **Project Detail** page:
  - Overall progress, **visual milestone progress bars** (with overdue / completed states) and a **timeline / deadline indicator** (start → today → deadline, "on track / behind schedule", days left).
  - **Interactive Kanban board** — *To Do · In Progress · Review · Done* — with **drag-and-drop** status updates (optimistic UI with rollback on error) and **status dropdowns** for mobile / touch screens.
  - **Task Detail modal** — description, priority badge, due date, assignee, status and a **comments section**. Admins can edit / delete tasks and assign them to team members.
- **Search, status filter and priority filter** on both the Projects list and the Kanban board.

### 3. Invoice Management & Print-Ready Preview
- **Invoices page** listing invoice number, client, issue date, due date, total and **status badge (Draft · Sent · Paid · Overdue)** with summary cards, status tabs, search, a table on desktop and cards on mobile. "Sent" invoices past their due date are automatically shown as **Overdue**.
- **Create / Edit Invoice form** (Admin) with **dynamic line items** (description, quantity, unit price), live **subtotal, tax and grand total**, full validation (unique invoice number, due date ≥ issue date, qty > 0, price ≥ 0 …).
- **Print-ready Invoice Preview** with a **Print / Save as PDF** button and dedicated `@media print` CSS (A4, no app chrome, always-light colours, "PAID" stamp, page-break control).

### 4. API Integration, UX Polish & Responsiveness
- **One single API service layer** — `src/services/api.ts` — configured through `VITE_API_URL`. Nothing else in the app calls `fetch`.
- **Loading skeletons**, **empty states** (no projects / invoices / tasks / search results), **inline error states with retry**, a global + per-route **Error Boundary**, and **toast notifications** for every success / failure.
- **Dark / Light mode** toggle (remembers your choice, follows the OS by default, no flash on load).
- Fully **responsive** on desktop, tablet and mobile (collapsible drawer navigation, bottom-sheet modals, stacked form rows).
- **Accessibility**: labelled controls, `aria-invalid` + error messages, focus-trapped modals closable with `Esc`, visible focus rings, `prefers-reduced-motion` support.

---

## 🔑 Demo Login Credentials (Mock Mode)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin (Agency Owner)** | `admin@flowdesk.io` | `Admin@123` |
| **Client (Acme Corp)** | `client@acme.com` | `Client@123` |

> Both log in through the **same** login page. New users can *Create account* (client only); admin accounts are not self-service.

*(In mock mode the Login page also has one-click **Demo Admin / Demo Client** buttons. You can also register a brand-new account — a new client gets their own empty workspace.)*

---

## 🚀 Local Setup Instructions

1. **Clone the repository**
   ```bash
   git clone https://github.com/YOUR_USERNAME/FlowDesk-Frontend_AlchemistDigitalSolution.git
   cd FlowDesk-Frontend_AlchemistDigitalSolution
   ```

2. **Install dependencies** (Node 18+)
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   ```env
   # Base URL of the FlowDesk Backend REST API (no trailing slash)
   VITE_API_URL=http://localhost:5000/api/v1

   # true  = built-in mock data (no backend needed)
   # false = use the live backend at VITE_API_URL
   VITE_USE_MOCK=true

   # Live mode only: true = HttpOnly cookie session (recommended in production)
   VITE_USE_COOKIE_AUTH=false
   ```
   > `.env` is git-ignored — never commit real URLs with secrets. Only `.env.example` is committed.

4. **Run the dev server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173`.

5. **Type-check & build for production**
   ```bash
   npm run typecheck
   npm run build      # output in dist/
   npm run preview    # serve the production build locally
   ```

### Mock mode vs. live mode (important)
- `VITE_USE_MOCK=true` → the app runs entirely on built-in demo data stored in the browser (`localStorage`). No server needed.
- `VITE_USE_MOCK=false` → every call goes to the real backend at `VITE_API_URL`.
- The app **does not silently fall back** to mock data when a live backend is down — it shows a clear error state with a *Try again* button (GET requests are retried automatically with back-off, and every request has a 15 s timeout).

### Connecting to the live FlowDesk Backend
Set `VITE_USE_MOCK=false` and `VITE_API_URL=https://your-backend/api/v1`, then restart. The service layer accepts both plain JSON and `{ data: ... }` envelopes, and both `id` and `_id` identifiers. Expected endpoints:

| Area | Endpoints |
| :--- | :--- |
| Auth | `POST /auth/login`, `POST /auth/register` (client-only) → `{ token, user }` · `POST /auth/logout` · `POST /auth/forgot-password` · `PATCH /auth/me` · `POST /auth/change-password` |
| Clients | `GET /clients`, `POST /clients`, `PUT /clients/:id` |
| Projects | `GET /projects`, `POST /projects`, `GET/PUT/DELETE /projects/:id` |
| Tasks | `GET /tasks`, `GET /projects/:id/tasks`, `POST /tasks`, `PATCH/DELETE /tasks/:id`, `POST /tasks/:id/comments` |
| Invoices | `GET /invoices`, `POST /invoices`, `GET/PUT/PATCH/DELETE /invoices/:id` |
| Team *(optional)* | `GET /team` – falls back to a static roster if missing |

Requests carry `Authorization: Bearer <token>` (or the HttpOnly cookie in cookie mode); a `401` response signs the user out and redirects to `/login`.

> 🔐 **Backend requirement:** the UI hides what a role must not see, but **real security must be enforced by the backend** — verify the role and ownership on every request (clients may only read their own projects, tasks and non-draft invoices; only admins may create / update / delete), and reject `role: "admin"` on public registration.

---

## 📸 Screenshots

### Home & Login
| Home (single login button) | Login | Register (client only) |
| :---: | :---: | :---: |
| ![Home](docs/screenshots/home-desktop.png) | ![Login](docs/screenshots/login-desktop.png) | ![Register](docs/screenshots/register-desktop.png) |

### Dashboard
| Admin — Desktop | Admin — Mobile |
| :---: | :---: |
| ![Dashboard desktop](docs/screenshots/dashboard-desktop.png) | <img src="docs/screenshots/dashboard-mobile.png" width="260" alt="Dashboard mobile" /> |

| Client — Desktop | Client — Mobile |
| :---: | :---: |
| ![Client dashboard](docs/screenshots/client-dashboard-desktop.png) | <img src="docs/screenshots/client-dashboard-mobile.png" width="260" alt="Client dashboard mobile" /> |

### Kanban Board (Project Detail)
| Desktop | Mobile |
| :---: | :---: |
| ![Kanban desktop](docs/screenshots/kanban-desktop.png) | <img src="docs/screenshots/kanban-mobile.png" width="260" alt="Kanban mobile" /> |

### Invoice Preview (print-ready)
| Desktop | Mobile |
| :---: | :---: |
| ![Invoice preview desktop](docs/screenshots/invoice-preview-desktop.png) | <img src="docs/screenshots/invoice-preview-mobile.png" width="260" alt="Invoice preview mobile" /> |

### More
| Task detail modal | Create invoice form | Dark mode |
| :---: | :---: | :---: |
| ![Task modal](docs/screenshots/task-detail-modal-desktop.png) | ![Invoice form](docs/screenshots/invoice-form-desktop.png) | ![Dark dashboard](docs/screenshots/dashboard-dark-desktop.png) |

| Invoices list (desktop) | Invoices list (mobile) |
| :---: | :---: |
| ![Invoices desktop](docs/screenshots/invoices-desktop.png) | <img src="docs/screenshots/invoices-mobile.png" width="200" alt="Invoices mobile" /> |

---

## 🌐 Deployment (Vercel / Netlify)

Both `vercel.json` and `netlify.toml` are included so deep links such as `/dashboard` or `/invoices/inv-2` keep working after a refresh.

- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables:** set `VITE_API_URL` and `VITE_USE_MOCK` in the project dashboard (use `VITE_USE_MOCK=true` for a standalone demo).

**Live URL:** _Add your deployed Vercel / Netlify URL here_

---

## 📁 Project Structure

```text
src/
├── components/
│   ├── ui/              # Modal, Form fields, Skeletons, Empty/Error states, Progress, Charts
│   ├── AppLayout.tsx    # Sidebar, top bar, theme toggle, route-level error boundary
│   ├── Badges.tsx       # Status / priority / deadline badges
│   ├── ErrorBoundary.tsx
│   ├── ProjectFormModal.tsx · TaskFormModal.tsx · TaskDetailModal.tsx · InvoiceFormModal.tsx
├── context/             # AuthContext, ThemeContext, ToastContext
├── data/                # Mock dataset for demo / fallback mode
├── hooks/               # useAsync (loading / error / reload), usePageTitle
├── lib/utils.ts         # Dates, currency, invoice maths, validation helpers
├── pages/               # Home, Login, Register, ForgotPassword, Dashboard (Admin + Client),
│                        # Projects, ProjectDetail, Clients, Invoices, InvoicePreview, Settings, NotFound
├── services/api.ts      # ★ The single API layer (live REST + mock backend)
├── types/               # TypeScript interfaces
├── App.tsx              # Routes, ProtectedRoute / PublicOnlyRoute
└── index.css            # Tailwind layers, component classes, print stylesheet
```

---

## ✅ Tested Scenarios
Verified with automated browser tests (Playwright) against the production build:

- Home page has exactly one login entry; no public Admin registration; every portal route redirects to `/login` when signed out.
- Session survives refresh; logout blocks the Back button; logged-in users are bounced away from `/login`.
- Client isolation: cannot open other clients' projects/invoices (by URL either), never sees Draft invoices, Kanban is read-only, `/clients` is admin-only.
- Kanban: drag-and-drop, mobile status dropdown, combined search + priority filter, **rollback of a card when the API update fails**, comment validation, milestone edits recalculating project progress.
- Invoices: duplicate number, quantity ≤ 0, negative price and due-date-before-issue-date are rejected; totals update live; print output is a single clean A4 page without app chrome.
- Mobile (390 px): drawer opens/closes, no horizontal overflow on any page, modals fit the screen.

## 🔒 Code & Secret Hygiene
- No `.env` files or secrets are committed; `.env` is in `.gitignore` and `.env.example` documents the variables.
- Mock-mode credentials are demo data only and live in `src/data/mockData.ts`.

## 📝 Tech Notes
- Extra features included beyond the brief: Forgot password, Settings (profile + change password), confirmation dialogs before deleting, API retry/timeout handling, multi-tab session sync.
- Authentication tokens in mock mode are not real JWTs — they expire after 8 hours to mimic session behaviour.
- In mock mode data is persisted in `localStorage`; clear site data to reset the demo.

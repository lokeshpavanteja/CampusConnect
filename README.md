# CampusConnect — Smart Campus Transportation Platform

> **Smarter Routes. Safer Journeys. Better Campus Life.**  
> Interactive ideathon prototype for **Aditya University** (Surampalem region, Andhra Pradesh — illustrative demo routes).

---

## Prototype Transparency Notice

CampusConnect is a **100% frontend-only working prototype**.

- **No backend server, database, API keys, or paid services** are required.
- All buses, routes, stops, drivers, 300 students, 30-day analytics history, and GPS telemetry are **synthetic / simulated**.
- Persistence uses browser **LocalStorage** with cross-tab synchronization via the `storage` event.
- Smart Intelligence features (ETA, overcrowding forecast, bus recommendations, nearest-neighbour route optimization, and the bilingual English/Telugu assistant) are **deterministic local algorithms**, not trained ML models or external AI APIs.
- Emergency SOS, driver emergencies, breakdowns, and QR boarding verification are **simulated** — no real calls, SMS, or camera scans occur.
- Route coordinates, schedules, and fuel/time savings are **illustrative estimates only**.

---

## Key Features Implemented

### 1. Role-Based Entry & Seamless Switching
- Clean smart-city welcome screen with CampusConnect branding, live corridor schematic preview, **Demo Mode** indicator, and **Launch Demo (10-Stage Guided Tour)**.
- Switch anytime between **Student**, **Driver**, and **Transport Administrator** dashboards without credentials.
- Responsive desktop collapsible sidebar, mobile bottom navigation, light/dark mode toggle, and animated toast notifications.

### 2. Student Dashboard (`/student`)
- **Overview**: Profile, assigned bus/route/stop, Smart ETA, available seats, overcrowding forecast banner, alert feed, and quick live tracking.
- **Live Bus Tracking**: Interactive **Leaflet + OpenStreetMap** map with moving bus markers, route polylines, stops, campus hub, speed, direction, remaining distance, ETA, and automatic **offline SVG Schematic Route fallback** (also toggleable manually).
- **Smart Seat Availability**: Interactive 2+aisle+2 cabin map (green available, red occupied, blue reserved, grey unavailable), duplicate reservation prevention, overbooking protection, and cancellation synced across all roles.
- **Bus Schedule**: Searchable/filterable morning & evening trips with driver info and open seat counts.
- **Alternative Bus Recommendations**: Ranked backup corridors showing score, open seats, estimated wait time, extra walking distance, clear reasons, and 1-click transfer request.
- **Smart Transport Assistant**: Local rule-based conversational assistant supporting English and basic Telugu queries (e.g., `"నా బస్సు ఎక్కడ ఉంది?"`, `"Where is my bus?"`, `"Are seats available?"`).
- **Notifications & Feedback**: Read/unread notifications and feedback submission synced directly to the Admin dashboard.
- **Simulated Student SOS**: Confirmation-gated emergency alert publishing simulated GPS coordinates to the Admin Control Center.

### 3. Driver Operations Cockpit (`/driver`)
- Mobile-friendly controls with stationary safety reminder banner and demo driver switcher.
- Start / Pause / Resume / End trip lifecycle controls.
- Mark Next Stop Reached with live stop progression.
- Safe passenger Boarding (+1) / Exit (-1) counters preventing negative counts or exceeding usable capacity.
- **Simulated QR Boarding Verification** using predefined demo student IDs (e.g., `AU24CSE001`, `AU24ECE014`).
- Traffic delay slider / ETA broadcast, vehicle breakdown reporting, and simulated emergency reporting (with confirmation modals).

### 4. Transport Administrator Control Center (`/admin`)
- **Overview**: 9 KPI cards (total/active buses, students, routes, open seats, overcrowded, delayed, completed trips, active incidents, pending transfers) + live fleet snapshot map + pending transfer queue.
- **Fleet Management**: Add buses, reassign routes/drivers, change status/maintenance, remove eligible buses (protected against deleting buses with assigned students).
- **Route Management**: Create routes, add intermediate stops, reorder stops up/down, and run one-click route optimization.
- **Student Allocation & Transfers**: Search/filter 300 synthetic students, reassign with capacity checks, approve/reject transfer requests, and bulk-redistribute students from overcrowded buses.
- **Live Fleet Map**: Monitor all 10 buses simultaneously with distinct status markers and a selectable detail panel.
- **Analytics (Recharts)**: Interactive charts for bus occupancy, route demand, on-time arrival % & avg delay, peak travel hours, estimated fuel consumption, and feedback categories — responsive to live demo events.
- **Smart Intelligence**: Live ETA & overcrowding predictor matrix, nearest-neighbour route optimizer with estimated distance/time/fuel savings, predictive demand analysis, and embedded assistant.
- **Incidents & Feedback**: Acknowledge incidents, assign replacement buses, notify affected students, resolve incidents, and moderate student feedback.

### 5. Ideathon Demo Control Panel & 10-Stage Guided Judge Demo
- Accessible from the header on every dashboard via **Demo Controls**.
- Playback controls (Pause/Resume, `1x` / `2x` / `4x` speed) and **10 one-click scenarios**:
  1. Start normal bus journey
  2. Simulate traffic congestion (`1.75x`)
  3. Simulate bus delay (`CC-01 +14 min`)
  4. Simulate overcrowding (`CC-01 96%+`)
  5. Simulate vehicle breakdown
  6. Trigger simulated student SOS
  7. Generate alternative bus recommendation
  8. Demonstrate route optimization
  9. Simulate peak-hour demand (`+25%`)
  10. Reset entire demo
- **Guided Judge Demo**: 2–3 minute interactive walkthrough (Stages 1–10) with Next, Previous, Restart, and Exit controls that automatically transition between Student, Driver, and Admin views.

---

## Seeded Demo Dataset (Synthetic)

| Entity | Count | Details |
| --- | --- | --- |
| College Buses | 10 | `CC-01` – `CC-10` (varied capacities 40–55, normal, delayed, overcrowded, 1 maintenance) |
| Routes | 8 | Inspired by Kakinada, Samalkot, Pithapuram, Rajahmundry, Peddapuram, Anaparthi, Jaggampeta, Yeleswaram → Aditya University Campus (Surampalem) |
| Boarding Stops | 40 | 5 stops per route with morning/evening times & expected demand |
| Driver Profiles | 10 | Synthetic placeholder profiles |
| Student Records | 300 | Distributed across active buses (featured demo IDs: `AU24CSE001`, `AU24ECE014`) |
| Historical Analytics | 30 days | Daily riders, on-time %, delays, fuel estimates, peak-hour counts |

---

## Architecture Overview

```text
src/
  config/         Configurable branding (project name, institution, campus coords)
  types/          Shared strongly-typed TypeScript interfaces
  utils/          Geo helpers (Haversine, bearing, interpolation) & formatters
  data/           Deterministic seeded dataset generator (seed.ts)
  services/       Local deterministic AI/algorithmic engines (intelligence.ts)
  store/          Zustand store with versioned LocalStorage persistence + cross-tab sync
  layouts/        DashboardLayout (collapsible sidebar, header, role switcher, mobile nav)
  components/     Reusable UI (CampusMap + Schematic fallback, BusSeatMap, ConfirmModal, Logo, Badges, Toasts)
  features/
    admin/        Recharts Analytics module
    intelligence/ Smart Intelligence panel & Bilingual Assistant
    simulation/   Ideathon Demo Control Panel & 10-Stage Guided Demo Bar
  pages/          WelcomePage, StudentDashboard, DriverDashboard, AdminDashboard
  tests/          Vitest setup & unit tests (algorithms + store)
e2e/              Playwright browser tests & screenshot capture
```

---

## Implemented vs Simulated vs Future Production

| Capability | Current Prototype | Future Production Upgrade |
| --- | --- | --- |
| Multi-role UI & workflows | Fully implemented in React | Same UI backed by SSO/RBAC auth |
| Data persistence | Browser LocalStorage + cross-tab sync | PostgreSQL / PostGIS + WebSocket API |
| GPS bus tracking | Predefined coordinates + timer simulation | Hardware GPS / OBD-II MQTT telemetry |
| ETA & Overcrowding | Deterministic local formulas | Historical ML models + live traffic API |
| Route optimization | Nearest-neighbour stop ordering | Road-network graph solver (OSRM/Valhalla) |
| QR boarding verification | Manual / quick-chip demo roll numbers | Signed rotating QR tokens + camera scanner |
| Emergency SOS / Alerts | In-app notifications & incident log | SMS/WhatsApp/push gateway + campus security dispatch |
| Smart Assistant | Local keyword/rule engine (EN + TE) | Grounded LLM with real-time fleet tool calling |

---

## Local Execution

```bash
npm install
npm run dev          # Starts dev server at http://localhost:5173
npm run typecheck    # TypeScript validation
npm run lint         # ESLint check
npm test             # Vitest unit tests
npm run build        # Production build to dist/
npm run preview      # Preview production bundle at http://localhost:4173
npm run test:e2e     # Playwright end-to-end tests + screenshots
```

> Note: First-time Playwright runs require Chromium: `npx playwright install chromium`.

---

## Static Deployment

Because CampusConnect has no backend, deploy the built `dist/` folder directly to any static host:

- **Vercel / Netlify**: Build command `npm run build`, output directory `dist`. Configure SPA rewrite fallback to `/index.html`.
- **GitHub Pages / Cloudflare Pages**: Publish `dist/` with SPA fallback enabled.
- **Any static HTTP server**: `npx serve -s dist`.

---

## Screenshots

Captured via Playwright into `screenshots/` (after running `npm run test:e2e`):
- `01-welcome.png` — Role selection welcome page
- `02-student-overview.png` — Student dashboard overview
- `03-student-tracking.png` — Live tracking / offline schematic map
- `04-driver-cockpit.png` — Driver operations cockpit
- `05-admin-overview.png` — Transport Administrator control center
- `06-admin-analytics.png` — Recharts analytics suite
- `07-admin-dark-mode.png` — Dark mode theme verification
- `08-mobile-view.png` — Responsive mobile bottom navigation

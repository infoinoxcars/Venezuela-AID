# Project Alerta La Guaira 🗺️🚨

An open-source, lightweight, crowd-sourced crisis-response and missing-persons locator system designed for the community of La Guaira, Venezuela, following the recent earthquake.

This application is built as a **static-site solution** optimized for fast deployment, zero server costs, and seamless collaboration. It can be hosted on any static provider, including **GitHub Pages**.

---

## 🛠️ Tech Stack & Philosophy
- **Core Strategy**: Keep It Simple, Stupid (KISS). Flat structure, zero compile/build steps, minimal external dependencies.
- **Frontend Layer**: Vanilla HTML5, CSS3 (using modern layouts: Grid, Flexbox, custom variables, glassmorphism), and client-side JavaScript.
- **Mapping**: [Leaflet.js](https://leafletjs.com/) mapping library with OpenStreetMap tile sources.
- **Data Model**: JSON-based schema (`schema.json`). For the MVP, the "live" state runs within the browser's `localStorage`. Administrators can review reports in the triage queue and download the updated database as a JSON file to commit back to the repository.

---

## 📂 Repository Structure

The workspace is organized flatly to adhere to GitHub Pages static deployment guidelines:

- 📄 [config.js](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/config.js) — The centralized global configuration file. Defines the application name, target region, Leaflet map center/zoom coordinates, localStorage keys, and active incident details.
- 📄 [index.html](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/index.html) — The public-facing portal. Displays the Leaflet map with color-coded markers, a searchable side-panel list of missing persons, status filter toggles, and a "Report Missing Person" submission form.
- 📄 [admin.html](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/admin.html) — The triage portal for volunteers and coordinators. Features a validation queue to approve, reject, or edit submissions before they display on the public map.
- 📄 [schema.json](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/schema.json) — The formal database schema detailing fields, constraints, and valid enums.
- 📂 `data/`
  - 📄 [reports.json](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/data/reports.json) — The initial database seed file containing sample missing, found, and hospitalized reports.
- 📄 [app.css](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/app.css) — Styling definitions containing CSS variables, premium dark mode styling, custom scrollbars, layout configurations, and responsive controls.
- 📄 [app.js](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/app.js) — Client-side JS driving the Leaflet map, search filtering, custom icons, form submission, and local storage state updates.
- 📄 [admin.js](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/admin.js) — Portal JS executing validation checks, state modifications for the triage queue, and administrative JSON backup exports.

---

## ⚙️ Schema Specifications

Database records conform to [schema.json](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/schema.json) with these essential fields:

| Field Name | Type | Valid Enums / Values | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Unique identifier (e.g. timestamp or UUID) | Identifier |
| `fullName` | `string` | Text | Name of the person |
| `status` | `string` | `Missing`, `Found`, `Safe`, `Hospitalized`, `Deceased` | Current status tag (color-coded) |
| `lastSeenLocation` | `object` | `{ latitude: number, longitude: number, description: string }` | GPS Coordinates and landmark text |
| `photoUrl` | `string` | Image URL or base64 data string | Visual identifier |
| `reportedAt` | `string` | ISO 8601 Date String | Timestamp of report |
| `reportedBy` | `object` | `{ name: string, contact: string }` | Contact details for volunteer verification |
| `medicalCondition` | `string` | Text (optional) | Special medical needs or known injuries |
| `triageStatus` | `string` | `Pending`, `Approved`, `Rejected` | Status in the validation pipeline |

---

## 🚀 How to Run Locally

1. Clone or download the repository to your local machine.
2. Open [index.html](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/index.html) directly in any modern web browser.
3. Alternately, serve the folder locally using a web server of choice, such as:
   ```bash
   # Python 3
   python -m http.server 8000
   
   # Node.js
   npx http-server . -p 8000
   ```
4. Access the public portal at `http://localhost:8000` and the triage dashboard at `http://localhost:8000/admin.html`.

---

## ☁️ Deployment to GitHub Pages

1. Push this repository to a public GitHub repository.
2. Navigate to **Settings** -> **Pages**.
3. Under **Build and deployment**, select **Deploy from a branch** and set the source branch to `main` (or `master`) and directory to `/ (root)`.
4. Click **Save**. The page will be online in a few minutes.

---

## ⚙️ Customization and Future Region Adaptation

The application is parameterized to allow easy redeployment for other cities or events (e.g., "Alerta Caracas"). To adapt the system:

1. Open [config.js](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/config.js).
2. Modify the properties in `APP_CONFIG`:
   ```javascript
   const APP_CONFIG = {
     region: "Caracas",                     // Updates site branding titles & translation keys
     appNameBase: "Alerta",                 // Base name prefix
     mapCenter: [10.4806, -66.9036],         // Map default coordinates (Caracas)
     mapZoom: 13,
     seedDataPath: './data/reports.json',
     localStorageKey: 'alerta_reports_caracas', // Isolates local browser storage keys
     eventDetails: {
       es: "Lluvias 2026",
       en: "Flooding 2026"
     }
   };
   ```
3. The page titles, translations, local storage scopes, and mapping focus points will dynamically update instantly!

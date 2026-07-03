# Project Alertave 🗺️🚨 (v2.0: Decentralized Consensus & Deduplication Engine)

An open-source, lightweight, crowd-sourced crisis-response and missing-persons locator system designed for communities across Venezuela, following severe earthquakes and humanitarian emergencies.

Version 2.0 evolves the application from a centralized administrative triage queue into a **Decentralized Community Consensus & Smart Deduplication Engine**. By leveraging peer-to-peer verification scores, algorithmic duplicate detection, and chronological "Living Profiles," the system eliminates single points of failure, protects volunteer privacy, and prevents time-sensitive emergency data from being bottlenecked during internet blackouts.

This application is built as an **offline-first, static-site solution** optimized for fast deployment, zero server costs, and seamless collaboration. It can be hosted on any static provider, including **GitHub Pages**, with optional real-time cloud synchronization via **Supabase**.

---

## 🛠️ Tech Stack & Architecture Philosophy
- **Core Strategy**: Keep It Simple, Stupid (KISS). Flat structure, zero compile/build steps, minimal external dependencies, offline-first execution.
- **Decentralized Consensus**: Day-to-day triage is handled autonomously via sybil-resistant community voting (+3 threshold auto-verifies reports; -3 threshold auto-flags/removes spam).
- **Smart Deduplication**: 3-Layer deduplication engine combining search-before-create UI autocomplete, exact National ID (`cedula`) matching, and fuzzy Levenshtein distance phonetic matching ($\ge 80\%$ similarity).
- **Living Profiles Timeline**: Append-only chronological event logs (`timeline`) track person movement, clinical updates, and sightings over time rather than overriding static status tags.
- **Frontend Layer**: Vanilla HTML5, CSS3 (modern Grid, Flexbox, custom variables, premium glassmorphism, responsive dark/light theme toggle), and client-side JavaScript.
- **Mapping**: [Leaflet.js](https://leafletjs.com/) mapping library with OpenStreetMap tile sources and custom SVG status markers.
- **Data Model & Cloud Sync**: JSON-based schema (`schema.json`). Runs locally in browser `localStorage` with real-time cloud synchronization via Supabase Auth & Database. Administrators and community auditors can export JSON database snapshots to commit back to the GitHub repository.

---

## 📂 Repository Structure

The workspace is organized flatly to adhere to GitHub Pages static deployment guidelines:

- 📄 [PRD_v2.md](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/PRD_v2.md) — **[NEW v2.0]** Product Requirements Document detailing the architectural justification for decentralization, the 3-Layer Smart Deduplication Engine, Living Profiles timeline architecture, and anonymous sybil-resistant voting.
- 📄 [config.js](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/config.js) — Centralized global configuration defining site branding, regional map center/zoom coordinates, localStorage keys, and optional Supabase cloud connection parameters.
- 📄 [index.html](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/index.html) — The public-facing portal. Displays the Leaflet map with color-coded markers, searchable side-panel list of missing persons, status filter toggles, community upvote/flag controls, and report submission forms.
- 📄 [admin.html](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/admin.html) — The **Community Audit & Data Export Dashboard**. Evolved from a blocking triage queue into an audit console where coordinators monitor verification stats, review suggested duplicate merges (`potentialDuplicates`), execute profile merges, and export JSON database snapshots.
- 📄 [schema.json](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/schema.json) — Formal database schema specifying v2.0 fields, constraints, and valid enums.
- 📄 [supabase_guide.md](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/supabase_guide.md) — Documentation and architectural guide for configuring real-time Supabase cloud persistence and Row Level Security (RLS).
- 📄 [supabase_setup.sql](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/supabase_setup.sql) — SQL migration script to initialize Postgres tables, indexes, and RLS policies for cloud deployment.
- 📂 `data/`
  - 📄 [reports.json](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/data/reports.json) — The offline seed database containing initial sample reports.
- 📄 [app.css](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/app.css) — Styling definitions containing CSS variables, premium dark/light mode styling, glassmorphism, custom scrollbars, and responsive layouts.
- 📄 [app.js](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/app.js) — Client-side JS driving the Leaflet map, search filtering, custom icons, form submission, local storage state updates, and Supabase cloud synchronization.
- 📄 [admin.js](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/admin.js) — Dashboard JS executing consensus auditing, automated Cédula/Levenshtein duplicate detection, merge voting execution, and administrative JSON backup exports.

---

## ⚙️ Schema Specifications (v2.0)

Database records conform to [schema.json](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/schema.json) and local storage structures with these essential fields:

| Field Name | Type | Valid Enums / Values | Purpose & Specification |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Unique identifier (e.g. timestamp or UUIDv4) | Immutable primary record identifier |
| `fullName` | `string` | Text (1-100 characters) | Full name of the affected person |
| **`cedula`** | `string` | `V-XXXXXXX`, `E-XXXXXXX`, or `null` | **[NEW v2.0]** Venezuelan National Identity Number for exact identity matching and deduplication |
| `status` | `string` | `Missing`, `Found`, `Safe`, `Hospitalized`, `Deceased` | Current primary status tag (color-coded on map) |
| `lastSeenLocation` | `object` | `{ latitude: number, longitude: number, description: string }` | GPS Coordinates and landmark description |
| `photoUrl` | `string` | Image URL or base64 data string (`null` optional) | Visual identifier / photograph |
| `reportedAt` | `string` | ISO 8601 Date String | Timestamp of initial profile creation |
| `reportedBy` | `object` | `{ name: string, contact: string }` | Contact details for verification |
| `medicalCondition` | `string` | Text (`null` optional) | Special medical needs, injuries, or insulin dependency |
| **`verificationScore`**| `number` | Integer (e.g., `-5` to `+100`, default `0`) | **[NEW v2.0]** Net community consensus score (+1 upvote, -1 flag). $\ge +3$ auto-verifies; $\le -3$ flags/removes |
| `triageStatus` | `string` | `Pending`, `Approved` (Verified), `Rejected` (Flagged), `Merged` | Stage in the consensus pipeline. Controlled autonomously by community score or manually by auditors |
| **`timeline`** | `array` | Array of Event Objects `[{ id, status, location, timestamp, note, reportedBy }]` | **[NEW v2.0]** Chronological append-only history of sightings, hospitalizations, and status updates |
| **`mergedIntoId`** | `string` | UUID/ID string or `null` | **[NEW v2.0]** Reference to the canonical profile ID if this report was merged as a duplicate |
| **`potentialDuplicates`**| `array`| Array of ID strings (`[]` default) | **[NEW v2.0]** List of candidate duplicate IDs detected via Cédula exact match or Levenshtein distance |

---

## 🚀 How to Run Locally & Decentralized Workflow

1. Clone or download the repository to your local machine.
2. Open [index.html](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/index.html) directly in any modern web browser, or serve the folder locally using a web server:
   ```bash
   # Python 3
   python -m http.server 8000
   
   # Node.js
   npx http-server . -p 8000
   ```
3. Access the public portal at `http://localhost:8000` and the Community Audit Dashboard at `http://localhost:8000/admin.html`.
4. **Decentralized Triage in Action**: 
   - New reports start with a `verificationScore` of `0` (`Pending`).
   - As community members upvote a report, once it reaches **`+3`**, it automatically becomes **`Verified` (`Approved`)** and displays prominently on the map without requiring coordinator intervention!
   - If community members flag a report as spam and it drops to **`-3`**, it is automatically marked **`Flagged` (`Rejected`)** and hidden.
   - In the Audit Dashboard (`admin.html`), auditors can review automated duplicate detections (`potentialDuplicates`), execute profile merges, monitor community verification stats, and export JSON snapshots for offline backups or Git repository synchronization.

---

## ☁️ Deployment to GitHub Pages & Supabase Cloud

1. **Static Deployment**: Push this repository to a public GitHub repository. Under **Settings** -> **Pages**, select **Deploy from a branch** (`main`, `/ (root)`). The site will be online in minutes.
2. **Supabase Real-Time Cloud (Optional)**: To enable multi-device synchronization across field hospitals and rescue teams, execute [supabase_setup.sql](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/supabase_setup.sql) in your Supabase SQL Editor and update the credentials in [config.js](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/config.js).

---

## ⚙️ Customization and Future Region Adaptation

The application is parameterized to allow instant redeployment for specific states or humanitarian emergencies (e.g., adapting to Caracas or Maracaibo). To adapt the system:

1. Open [config.js](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/config.js).
2. Modify the properties in `APP_CONFIG`:
   ```javascript
   const APP_CONFIG = {
     region: "Venezuela",                   // Updates fallback region display
     appNameBase: "Alertave",               // Brand name (alertave.org)
     mapCenter: [10.4806, -66.9036],         // Map default coordinates (Caracas)
     mapZoom: 13,
     seedDataPath: './data/reports.json',
     localStorageKey: 'alertave_reports',   // Isolates local browser storage keys
     eventDetails: {
       es: "Emergencia 2026",
       en: "Emergency 2026"
     }
   };
   ```
3. Page titles, bilingual translations, local storage scopes, and mapping focus points dynamically update instantly!

# Product Requirements Document (PRD) v2.0
**Project Name:** Alertave / Venezuela-AID v2.0  
**Title:** Decentralized Community Consensus & Smart Deduplication Engine  
**Status:** Approved / In Implementation  
**Date:** July 2026  
**Target Region:** Venezuela (Adaptable to specific states and crisis regions)

---

## 1. Executive Summary

Alertave / Venezuela-AID v2.0 evolves the open-source crisis-response and missing-persons locator from a centralized triage model into a **Decentralized Community Consensus & Smart Deduplication Engine**. Following natural disasters such as earthquakes or political/humanitarian crises, time-sensitive emergency data must flow without friction. 

In version 1.0, volunteer coordinators manually reviewed and approved every missing person report before it appeared on public maps. In version 2.0, day-to-day triage is handled autonomously through peer-to-peer verification scores, automated deduplication algorithms, and chronological "Living Profile" timelines. This document outlines the architectural justification, technical specifications, database schema enhancements, and workflows governing this new decentralized paradigm.

---

## 2. Architectural Justification: Why Centralized Triage Fails in Crisis Environments

Operating in crisis environments and authoritarian regimes like Venezuela presents unique operational, security, and infrastructural challenges that render centralized, human-bottlenecked triage systems ineffective and dangerous.

### 2.1 Security Risks & Volunteer Targetability
In authoritarian contexts, centralizing administrative control creates identifiable high-value targets. If a small group of volunteer coordinators holds the keys to publishing or censoring missing-person and casualty reports, they become targets for state surveillance, intimidation, legal harassment, or physical seizure of devices. By decentralizing triage through anonymous community consensus, the system eliminates single points of failure and protects human rights defenders and volunteers from targeted retribution.

### 2.2 Internet Blackouts & Network Fragmentation
Venezuela frequently experiences severe power outages, national ISP throttling, and regional internet blackouts during emergencies. In a centralized triage architecture, if the volunteer coordinators lose internet connectivity, the entire validation queue freezes. Reports submitted by citizens on the ground remain locked in a pending state, rendering public maps outdated during critical search-and-rescue windows. A decentralized model allows any connected peer or local community mesh network to validate and consolidate reports in real time.

### 2.3 Bottlenecking Time-Sensitive Emergency Data
The first 72 hours after an earthquake or disaster represent the golden window for saving lives. In v1.0, high report volumes quickly overwhelmed small volunteer teams, resulting in hours or days of delay before a missing person or hospitalization report was published. In v2.0, community upvoting instantly surfaces verified reports once a mathematical consensus threshold is reached, ensuring zero artificial latency between field discovery and public notification.

### 2.4 Eliminating Single Points of Failure
Centralized database queues and exclusive admin credentials represent critical single points of failure (SPOF). If an admin account is compromised, lost, or blocked, system integrity collapses. v2.0 distributes trust across the entire user base while maintaining cryptographic sybil resistance and auditability through public JSON database snapshots and transparent community audit logs.

---

## 3. 3-Layer Smart Deduplication Engine

During chaotic evacuations and mass casualty events, family members, neighbors, and rescue workers frequently submit multiple overlapping reports for the same individual. To prevent database bloat and fragmented search efforts, v2.0 introduces a 3-Layer Smart Deduplication Engine.

```
+-------------------------------------------------------------------------+
|                  LAYER 1: SEARCH-BEFORE-CREATE UI                       |
|   Real-time autocomplete & phonetic matching as reporter types name     |
+-------------------------------------------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                LAYER 2: ALGORITHMIC CANDIDATE DETECTION                 |
|  Exact Cédula (V-XXXXX) matching + Levenshtein distance similarity >=80%|
+-------------------------------------------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                 LAYER 3: COMMUNITY & AUDIT MERGE VOTING                 |
|  Peer consensus merges duplicate records into canonical Living Profile   |
+-------------------------------------------------------------------------+
```

### Layer 1: Search-Before-Create UI Autocomplete
- **Mechanism:** When a user begins filling out the "Report Missing Person" form, the client-side interface actively queries existing database records in real time.
- **Behavior:** As the reporter inputs the full name or Cédula de Identidad, an autocomplete overlay dynamically displays matching or similar active profiles (e.g., *"Did you mean Juan Carlos Pérez, reported missing 2 hours ago at Plaza Bolívar?"*).
- **Outcome:** Encourages reporters to submit a sighting or status update to an existing profile rather than creating a redundant card.

### Layer 2: Levenshtein Distance & Cédula Matching
- **Mechanism:** When a new report is submitted, automated backend and client-side scripts run algorithmic similarity checks against all existing non-merged records.
- **Cédula de Identidad (Exact Match):** Venezuelan national ID numbers (`cedula`, e.g., `V-12345678` or `E-87654321`) are normalized (stripping whitespace and punctuation). If an exact match is found against an active record, the system immediately flags the reports as potential duplicates.
- **Levenshtein Distance (Fuzzy Match):** To account for spelling errors, nicknames, or missing middle names, the engine calculates the Levenshtein edit distance between normalized full names. If the string similarity exceeds **80%** (or edit distance <= 3 characters on strings > 8 chars) within the same geographic radius (<= 5 km), the report IDs are automatically appended to each other's `potentialDuplicates` array.

### Layer 3: Community Merge Voting & Canonical Resolution
- **Mechanism:** Profiles flagged with `potentialDuplicates` display a notice to community auditors and public reviewers.
- **Voting & Merge Action:** Rather than deleting duplicate records—which risks destroying valuable conflicting witness data—community members or auditors can vote to **Merge** the records.
- **Canonical Profile:** When merged, the primary record (usually the earliest report or the one with a verified Cédula) becomes the **Canonical Profile**. The secondary report's status changes to `Merged` (`triageStatus: 'Merged'`, `mergedIntoId: canonicalId`), and all of its historical location data, photos, and reporter notes are merged into the Canonical Profile's timeline.

---

## 4. Living Profiles Timeline Model

In traditional missing-person databases, a person's status is stored as a static field (e.g., changing from "Missing" to "Found"). This static overwrite destroys critical historical context, such as where the individual wandered, which field clinics treated them, and who verified their identity.

### 4.1 Append-Only Timeline Architecture
In v2.0, every report card functions as a **Living Profile**. Instead of overriding previous states, each profile contains an append-only `timeline` array. Every event in an individual's journey is preserved chronologically.

### 4.2 Timeline Event Structure
Each event object within the `timeline` array records:
- `id`: Unique timestamp or UUID for the event.
- `status`: The status tag at that moment (`Missing`, `Found`, `Hospitalized`, `Safe`, `Deceased`).
- `location`: GPS coordinates (`latitude`, `longitude`) and textual landmark descriptions.
- `timestamp`: ISO 8601 date-time string of the sighting or update.
- `note`: Clinical notes, clothing descriptions, or transfer instructions (e.g., *"Transferred from Macuto triage tent to Hospital San José"*).
- `reportedBy`: Contact metadata of the specific volunteer, medical officer, or family member submitting the update.

### 4.3 Benefits for Search and Rescue
Rescue teams can visualize a missing person's trajectory over time on the map, predicting movement vectors and cross-referencing patient intake logs across multiple overwhelmed medical centers.

---

## 5. Anonymous Sybil-Resistant Voting & Triage Consensus

To replace centralized approval queues without opening the registry to malicious spam, state-sponsored disinformation, or automated bot flooding, v2.0 implements an **Anonymous Sybil-Resistant Voting Protocol**.

### 5.1 Verification Score Mechanics
Every report card is assigned a `verificationScore` integer, starting at `0` upon submission.
- **Upvote (+1):** Community members on the ground who witness the individual, confirm medical clinic admission, or verify family ties can upvote the report.
- **Flag (-1):** Users who identify spam, fraudulent submissions, or malicious disinformation can flag the report.

### 5.2 Autonomous Consensus Thresholds
The system operates on automated, mathematical thresholds that eliminate administrative bottlenecks:

```
        VERIFICATION SCORE CONSENSUS THRESHOLD
        
   <= -3               0               >= +3
<----|-----------------|-----------------|---->
  FLAGGED / REMOVED  PENDING         VERIFIED / APPROVED
  (Auto-hidden)     (Unconfirmed)   (Public Map Display)
```

1. **Verified Threshold (`verificationScore >= +3`):**  
   Once a report accumulates a net score of +3 or higher, its `triageStatus` automatically transitions to **`Approved`** (or **`Verified`**). It immediately becomes visible on the main public map with a verified badge.
2. **Pending State (`-2 <= verificationScore <= +2`):**  
   New submissions remain in a temporary pending state, visible in the community audit queue and searchable via direct link, but marked as unconfirmed.
3. **Flagged / Spam Threshold (`verificationScore <= -3`):**  
   If a report receives a net score of -3 or lower, its `triageStatus` automatically transitions to **`Rejected`** (or **`Flagged`**). The card is immediately suppressed from public indices to protect community trust.

### 5.3 Sybil Resistance in Anonymous Environments
Because requiring government ID authentication or OAuth logins would disenfranchise users during communications blackouts and expose them to surveillance, v2.0 enforces privacy-preserving sybil resistance:
- **Device & Browser Fingerprint Hashing:** The client generates a local cryptographic hash combining browser characteristics, screen resolution, local timezone, and canvas fingerprinting. This hash is stored locally and checked against active voting registries to prevent a single browser session from casting multiple votes on the same report.
- **Local Storage Vote Tracking:** Each browser maintains a signed local registry (`alertave_user_votes`) tracking all report IDs voted on by that device.
- **Rate Limiting & Proof-of-Work (PoW):** When submitting a vote or report over network APIs (e.g., Supabase), the client must compute a lightweight SHA-256 hash proof-of-work puzzle (~500ms computation), neutralizing automated botnet spam without requiring user captchas.
- **IP & Subnet Throttling (Cloud Layer):** When connected to Supabase or cloud relays, edge functions enforce strict rate limits per IP subnet (maximum 10 votes per hour per IP) while whitelisting known emergency satellite relays (e.g., Starlink terminals at medical tents).

---

## 6. Updated Schema Specification (v2.0)

The JSON database schema (`schema.json` and local storage records) has been expanded to support the decentralized engine while maintaining full backward compatibility with v1.0 data.

| Field Name | Type | Valid Enums / Values | v2.0 Purpose & Specification |
| :--- | :--- | :--- | :--- |
| `id` | `string` | UUIDv4 or Timestamp string | Unique immutable identifier for the record. |
| `fullName` | `string` | Text (1-100 characters) | Full name of the affected individual. |
| **`cedula`** | `string` | `V-XXXXXXX`, `E-XXXXXXX`, or `null` | **[NEW v2.0]** Venezuelan National Identity Number for exact matching and deduplication. |
| `status` | `string` | `Missing`, `Found`, `Safe`, `Hospitalized`, `Deceased` | Current primary status tag (derived from latest timeline event). |
| `lastSeenLocation` | `object` | `{ latitude, longitude, description }` | GPS Coordinates and landmark text (derived from latest timeline event). |
| `photoUrl` | `string` | URL or Base64 string (`null` optional) | Visual identifier or photograph. |
| `reportedAt` | `string` | ISO 8601 Date-Time String | Original creation timestamp of the primary profile. |
| `reportedBy` | `object` | `{ name: string, contact: string }` | Original reporter contact details. |
| `medicalCondition` | `string` | Text (`null` optional) | Critical medical notes, insulin dependency, injuries, or blood type. |
| **`verificationScore`**| `number` | Integer (e.g., `-5` to `+100`, default `0`) | **[NEW v2.0]** Net community consensus score (+1 upvotes, -1 flags). |
| `triageStatus` | `string` | `Pending`, `Approved` (Verified), `Rejected` (Flagged), `Merged` | Validation stage in the consensus pipeline. Controlled autonomously by score or manually by auditors. |
| **`timeline`** | `array` | Array of Event Objects | **[NEW v2.0]** Chronological log of sightings, hospital transfers, and status changes. |
| **`mergedIntoId`** | `string` | UUID/ID string or `null` | **[NEW v2.0]** Reference to the canonical profile ID if this report was merged. |
| **`potentialDuplicates`**| `array`| Array of ID strings (`[]` default) | **[NEW v2.0]** Automatically populated list of candidate duplicate IDs detected via Cédula or Levenshtein similarity. |

---

## 7. Role of the Refactored Community Audit Dashboard (`admin.html`)

With day-to-day triage automated by community consensus (+3 / -3 thresholds), the old blocking administrative queue (`admin.html`) is refactored into a **Community Audit & Data Export Dashboard**.

### 7.1 Primary Dashboard Functions
1. **Consensus Monitoring & Integrity Auditing:**
   - Provides coordinators, journalists, and NGO auditors with macro-level metrics: total records, verified profiles (`>= +3`), pending verification, flagged/rejected spam (`<= -3`), and merged records.
   - Allows auditors to review automated consensus decisions and intervene in cases of coordinated disinformation campaigns.
2. **Smart Deduplication & Merge Execution:**
   - Automatically surfaces reports flagged with `potentialDuplicates` or matching Cédulas.
   - Provides a side-by-side comparison interface where auditors can execute a **Merge Action**, consolidating redundant cards into a single canonical Living Profile with a unified timeline.
3. **Offline Snapshot Export & Git Synchronization:**
   - In crisis zones with intermittent internet, offline mesh nodes collect reports locally.
   - The dashboard includes a one-click **Download JSON Snapshot** utility that exports the entire normalized database (`reports.json`). This JSON payload can be committed directly to the GitHub repository or shared via USB/local Wi-Fi to maintain synchronization across fragmented field networks.
4. **Manual Override Capabilities (Emergency Intervention):**
   - In critical life-or-death situations (e.g., verified hospital rescue lists from Ministry of Health officers), authenticated coordinators can manually override consensus scores, clicking **Verify (+3)** or **Flag (-3)** to immediately publish or suppress records.

---

## 8. Implementation Roadmap & Backward Compatibility

- **Phase 1 (Completed):** Core static architecture, Leaflet mapping, and v1.0 triage schema.
- **Phase 2 (Completed):** Cloud synchronization via Supabase, premium UI/UX styling, and bilingual support.
- **Phase 3 (Current):** Documentation, PRD v2.0 release, README evolution, and refactoring `admin.html`/`admin.js` into the Community Audit & Deduplication Console.
- **Backward Compatibility Guarantee:** All existing v1.0 records lacking `cedula`, `verificationScore`, `timeline`, or `potentialDuplicates` are dynamically upgraded at runtime by normalization adapters in `admin.js` and `app.js`, initializing default scores (`0`), extracting initial timeline events from base fields, and preserving historical integrity.

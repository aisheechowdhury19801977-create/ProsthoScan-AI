# ProsthoScan AI

**A digital workflow platform concept for prosthetic clinics — bringing patient cases, visits, measurements, 3D scans, reviews, reports, and prosthetic product discovery into one workspace.**

<p align="left">
  <a href="https://prostho-scan-ai-ep4b-60ovswz6x-helix-7ba3.vercel.app"><strong>🌐 Open the live prototype</strong></a>
</p>

> **Project status:** Working prototype / early-stage product. This repository demonstrates a clinic workflow and is still under development. It is not a certified medical device and must not be used as the sole basis for clinical decisions.

---

## 1. The problem

Prosthetic clinics may need to manage patient information, appointments, measurements, scan files, clinical reviews, documentation, and component sourcing across separate tools and manual processes. This can make information harder to organise and compare over time.

## 2. Our proposed solution

ProsthoScan AI is being developed as a software platform to help prosthetic clinics organise these activities in one place. The longer-term goal is to support a connected workflow from patient registration and assessment through measurement review, scan documentation, and prosthetic product discovery.

The initial target customers are **independent prosthetic clinics**. The product direction is software-first, with a practical scanning and measurement workflow.

## 3. Current prototype features

The deployed prototype currently demonstrates these areas:

| Module | What it demonstrates |
|---|---|
| Clinic overview | Dashboard with patient, case, visit, review, scan, measurement, and catalogue summaries |
| Patient records | Create and view patient case records |
| Visits | Record visit dates and notes and associate activity with patient cases |
| Measurements | Store and review measurement records |
| Camera measurement | Camera-based, reference-object-calibrated measurement experiment |
| 3D scan library | Upload and organise scan files against a patient and visit |
| 3D scan viewer | View supported 3D models, inspect the model, and record distance measurements |
| Comparison & QA | Review and compare available measurement records from different sources |
| Product catalogue | Browse, search, filter, sort, and compare listed prosthetic products |
| Reports | Generate PDF documentation from the application workflow |

Feature availability and behaviour may change as the prototype develops. Camera measurements are experimental estimates and can be affected by camera angle, perspective, calibration, and image quality. They must be checked by a qualified clinician.

## 4. Prototype architecture

The current application is built with:

- **Next.js 16** — application framework and routing
- **React 19** — interactive user interface
- **TypeScript** — typed application code
- **Tailwind CSS 4** — styling and responsive layouts
- **Supabase** — authentication, PostgreSQL data, and file storage
- **Three.js** — browser-based 3D model viewing and interaction
- **jsPDF** — PDF report generation
- **Vercel** — deployment and hosting

### High-level workflow

1. A clinic user signs in.
2. A patient case is created or selected.
3. Visits and measurement records are associated with the case.
4. Scan files can be uploaded and opened in the 3D viewer.
5. Measurements can be reviewed and compared.
6. Product catalogue entries can be explored.
7. Relevant information can be assembled into PDF documentation.

The prototype uses Supabase tables and storage for application data. Access policies and authentication configuration are important and must be reviewed before real patient information is used.

## 5. What is demonstrated vs. what is planned

### Demonstrated in the current prototype

- Clinic dashboard and navigation
- Patient case and visit workflow
- Measurement record workflow
- Experimental camera-based measurement
- 3D scan upload, library, and viewer
- 3D distance measurement capture and saving
- Measurement comparison interface
- Prosthetic product catalogue with search and comparison
- PDF report generation

### Planned next implementations

These are development goals, not claims that the features are already complete.

**Phase 1 — Strengthen the foundation**
- Improve authentication, clinic/user roles, and session handling.
- Review Supabase Row Level Security (RLS), storage permissions, and data validation.
- Improve form validation, loading states, error handling, and audit history.
- Add automated tests and a repeatable deployment checklist.

**Phase 2 — Improve measurement workflows**
- Refine camera calibration and measurement guidance.
- Add clearer units, landmarks, measurement templates, and clinician verification.
- Improve comparison across visits to help show changes over time.
- Add measurement review status and correction history.

**Phase 3 — Expand scan capabilities**
- Improve support and validation for common 3D file formats.
- Add scan metadata, thumbnails, and clearer upload progress.
- Improve 3D measurement tools and scan-to-scan comparison.
- Explore scan alignment and measurement assistance, subject to technical validation.

**Phase 4 — Clinic operations**
- Add appointment scheduling and reminders.
- Add configurable clinic profiles and staff roles.
- Improve patient case timelines and document management.
- Add exportable clinic-level operational summaries.

**Phase 5 — Product and business readiness**
- Expand the prosthetic product catalogue with verified supplier information.
- Add product detail pages and more useful comparison attributes.
- Validate workflows with independent prosthetic clinics.
- Conduct usability, privacy, security, and performance reviews.
- Evaluate subscription pricing and onboarding based on clinic feedback.

## 6. Getting started locally

### Prerequisites

- Node.js (LTS recommended)
- npm
- A Supabase project with the required database tables, storage bucket, and access policies configured

### Installation

```bash
git clone https://github.com/aisheechowdhury19801977-create/ProsthoScan-AI.git
cd ProsthoScan-AI
npm install
```

Create a local `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Then run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Available scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the local development server |
| `npm run build` | Build the production application |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |

**Important:** Never commit `.env.local`, private keys, passwords, patient information, or real clinical files. Configure environment variables securely in your deployment provider. Do not use real patient data in this prototype until privacy, security, consent, access control, and applicable regulatory requirements have been properly reviewed.

## 7. Safety, privacy, and limitations

- This is an early-stage software prototype, not a clinically validated or certified medical device.
- Measurement outputs are aids for review and must be independently verified by qualified professionals.
- Do not upload identifiable patient information or real clinical scans to a public demo.
- Use synthetic/demo data while testing.
- Production use will require a thorough privacy and security assessment, appropriate consent and retention practices, robust access controls, backups, and review of applicable healthcare and medical-device regulations.

## 8. Project direction

**Vision:** Make prosthetic clinic workflows more organised, connected, and easier to review through a practical digital platform.

**Initial market:** Independent prosthetic clinics.

**Product approach:** Start with a focused software workflow, validate it with clinics, and expand gradually based on real user feedback.

**Long-term direction:** A dependable clinic workspace connecting patient cases, measurements, 3D scan documentation, clinician review, reports, and prosthetic product discovery.

## 9. Live prototype

Try the deployed application:

**[Launch ProsthoScan AI](https://prostho-scan-ai-ep4b-60ovswz6x-helix-7ba3.vercel.app)**

The live demo may use demonstration data and may change as new versions are deployed. Please do not enter real patient or confidential information.

## 10. Feedback and collaboration

Feedback from prosthetic clinicians, prosthetists, clinic operators, developers, and potential users is valuable. Suggestions on workflow usability, measurement needs, scan handling, and catalogue information can help guide the next development stages.

---

*ProsthoScan AI — a work in progress, built toward more connected prosthetic clinic workflows.*

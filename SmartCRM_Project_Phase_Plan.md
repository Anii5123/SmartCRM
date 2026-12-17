# SmartCRM — Phased Project & Execution Plan (Tagveda)

> **Tagveda Flagship Product · Execution Blueprint v1.0**  
> **Turn every enquiry into a followed-up opportunity.** A structured 8-phase roadmap from discovery and multi-tenant architecture to V1 Real Estate MVP launch and V2/V3 SaaS scale.

| Key Parameter | Details |
| :--- | :--- |
| **Beachhead Market** | Real Estate Agencies |
| **MVP Stack** | Next.js (TypeScript) · Supabase · Gemini API · Resend · Vercel |
| **V1 Delivery Horizon** | 8 Weeks (Phases 0–6) |
| **Team & Prototype Infra Budget** | 2–4 Developers · ₹0–₹3,000 Prototype Infrastructure |

---

## 01. Executive Vision, Product Decisions & Pilot Targets

**SmartCRM** is a centralized, multi-tenant Customer Relationship Management platform built by **Tagveda** to eliminate sales leakage caused by scattered Excel sheets, unlogged phone calls, and untracked WhatsApp chats. Unlike a passive database, SmartCRM enforces ownership, automates follow-up accountability, and uses bounded AI to recommend next actions.

### Locked Version 1.0 Strategic Decisions

| Decision Area | Approved Choice |
| :--- | :--- |
| **First Target Market** | **Real Estate Agencies** (expand later to education consultancies, agencies, clinics) |
| **Application Stack** | **Next.js (TypeScript)** + Tailwind CSS + shadcn/ui + Recharts |
| **Backend & Data** | **Supabase** (PostgreSQL + RLS + Auth + Storage + Cron) + Resend |
| **AI Engine (V1)** | **Gemini API**: Lead Score Explanation, Draft Replies, Call Summaries |
| **Business Model** | Custom Setup & Maintenance first → SaaS Subscriptions later |

### Pilot Client Measurable Success Targets

| Operational Measure | Target |
| :--- | :--- |
| New leads assigned within 5 minutes | **95%** |
| New leads contacted within 24 hours | **90%** |
| Open leads with a scheduled next action | **100%** |
| Manual lead creation time | **< 30 seconds** |
| Main screens load time on 4G mobile | **< 3 seconds** |

> **Scope Protection Rule (Hard Guardrail):** If schedule pressure threatens the 8-week V1 launch, cut the **Companies UI**, the **Calendar view**, and **secondary dashboard charts** first. **Never compromise on multi-tenant RLS isolation, automated security tests, or follow-up/overdue escalation rules.**

---

## 02. Master Phase Summary & Scope Split (V1 vs. Later)

The entire SmartCRM lifecycle is divided into **8 sequential phases**: Phases **0–6** complete the commercially deployable 8-week V1 MVP for Real Estate Agencies, and Phase **7** covers post-MVP omnichannel, advanced AI, and SaaS scale.

### 8-Phase Master Roadmap

| Phase | Phase Name | Timeline | Core Modules Delivered | Verification Gate |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 0** | Discovery, UI/UX & Foundation | Week 1 | Agency interviews, Design System, Figma wireframes, SQL ERD, CI/Repo | Screens, ERD & RBAC matrix signed off |
| **Phase 1** | Multi-Tenant Auth & RLS Core | Week 2 | Supabase Auth, Orgs, Invites, 4-Role RBAC, PostgreSQL RLS, Audit Logs | Automated cross-tenant isolation passes |
| **Phase 2** | Leads & 360° Customer Profiles | Week 3 | Lead CRUD, Web Form + DPDP consent, CSV Import, Dedup, Contacts, Files | Leads captured, deduped & converted |
| **Phase 3** | Deals, Pipeline & Property Catalog | Week 4 | Deals entity, Real Estate Products, Drag-and-Drop Kanban, Loss Reasons | Lead converts & moves to Won/Lost |
| **Phase 4** | Tasks, Comms & Cron Rules | Week 5 | Follow-ups, Site Visits, Calendar, Resend Alerts, Manual Logs, 6 Rules | 24h/48h escalations fire once accurately |
| **Phase 5** | AI Intelligence & Guardrails | Week 6 | Deterministic Score + Gemini Explainer, Message Drafts, Call Summaries | PII stripped; CRM works if AI fails |
| **Phase 6** | Analytics, Hardening & V1 Launch | Weeks 7–8 | 9 KPIs, 7 Charts, Security/DPDP audit, Backup Drill, Demo & Showcase | All 9 Launch Checklist items green |
| **Phase 7** | V2/V3 Omnichannel & SaaS Scale | Months 3–6+ | WhatsApp BSP, Support Tickets, AI Assistant, pgvector, Workflow Builder | Paid pilot onboarding & SaaS billing |

### Scope Split: Version 1 vs. Later

| Module | Included in Version 1 (Phases 0–6) | Deferred to Phase 7 (V2 / V3) |
| :--- | :--- | :--- |
| **Leads** | Manual add (<30s), edit, CSV import, assign/rotate, filter, phone/email dedup | Facebook Lead Ads & property portal connectors (99acres/MagicBricks) |
| **Customers** | 360° profile: enquiries, deals, activity timeline, notes, private attachments | Support tickets & complaint tracking screens (role defined in V1) |
| **Deals** | Drag-and-drop Kanban, expected value, probability, close date, mandatory loss reason | Multiple custom pipelines, predictive weighted revenue forecasting |
| **Tasks** | Follow-ups, site visits, Overdue/Today/Upcoming, calendar view, overdue alerts | Two-way Google / Outlook calendar synchronization |
| **Communication** | Website enquiry form, Resend email alerts, manual call & WhatsApp logs | WhatsApp Business Platform API, SMS gateway, two-way email inbox |
| **AI & Automation** | Hybrid Lead Score, Follow-up Drafts, Call Summaries, 6 Fixed Rules | Conversational AI Sales Assistant, Business Insights, Visual Workflow Builder |
| **Platform** | Responsive light-first web app with mobile bottom nav & tap-to-call/WhatsApp | Dark mode, dedicated mobile app, multi-vertical templates, SaaS billing |

---

## 03. Detailed Phase-by-Phase Execution Plan

### Phase 0: Discovery, UI/UX Design & Engineering Foundation (`Week 1 · Foundation`)
**Objective:** Validate Real Estate agency workflows, freeze the v1.0 schema & design system, and configure the repository and environments before feature coding.

- **Key Deliverables & Tasks:**
  - **Agency Discovery (3–5 interviews):** Map real lead intake channels, property attributes (BHK, ₹ Lakh/Crore budget, location), and follow-up bottlenecks.
  - **UI/UX & Design System (Figma):** Screen designs for Dashboard, Leads Table, 3-column Lead Detail, Pipeline Kanban, and Tasks. Apply Indigo `#4F46E5`, Slate surfaces (`#F8FAFC`/`#FFFFFF`), Inter font, `12px` card radius, and mobile bottom navigation.
  - **Database Blueprint:** Finalize SQL DDL for all 15+ tables, indexes, foreign keys, and `organization_id` multi-tenancy columns.
  - **Repo & Infra Setup:** Initialize Next.js (App Router + TypeScript), Tailwind CSS, shadcn/ui, Lucide icons, Supabase Dev/Prod projects, Vercel preview pipeline, and Vitest/Playwright test harness.
- **Ownership:** Product Owner + Dev 1 (UI) + Dev 2 (Schema/Repo)
- **Done When (Exit Gate):** Figma screens (Dashboard, Lead Detail, Kanban), SQL schema, and 4-role permission matrix are approved; CI runs green on empty Next.js app.

---

### Phase 1: Multi-Tenant Authentication, Organizations & RLS Security Core (`Week 2 · Security Core`)
**Objective:** Guarantee ironclad tenant isolation and role-based access control across all database tables and server endpoints from day one.

- **Key Deliverables & Tasks:**
  - **Auth & Session Management:** Supabase Auth signup, login, logout, password reset, and server-side cookie session validation.
  - **Workspace & Team Invitations:** Create organization, assign creator as `Owner/Admin`, invite team members via Resend email tokens into `memberships`.
  - **4-Role RBAC Enforcement:** Implement middleware & server checks for `Owner/Admin`, `Sales Manager`, `Sales Executive`, and `Support`.
  - **PostgreSQL Row Level Security (RLS):** Enable RLS on every business table; derive active tenant solely from authenticated server membership—never trust client-sent `organization_id`.
  - **Audit Trail & Early Tests:** Create `audit_logs` writer for role/security events and write automated isolation tests starting Week 2.
- **Ownership:** Dev 2 (Auth/RLS) + Dev 4 (Isolation Tests) + Dev 1 (Auth UI)
- **Done When (Exit Gate):** Two test companies exist in the same DB and automated tests prove zero cross-company read/write leakage across all roles.

---

### Phase 2: Lead Management, CSV Import & 360° Customer Profiles (`Week 3 · Core CRM`)
**Objective:** Capture every enquiry rapidly, prevent duplicate records, assign ownership, and build complete 360-degree customer profiles.

- **Key Deliverables & Tasks:**
  - **Lead Capture & Lifecycle:** Quick-add lead modal (<30s), edit/delete, priority badges (colour + text), stages (`New → Contacted → Qualified → Proposal/Negotiation → Won/Lost`) + side outcomes (`Not Interested`, `Unreachable`, `Nurture Later`).
  - **Website Enquiry Form & DPDP Consent:** Public embeddable/hosted form endpoint with explicit consent timestamp and privacy notice link.
  - **Deduplication & CSV Import:** Normalize Indian phone numbers & emails; reject/merge duplicates; CSV upload wizard handling bad rows gracefully with downloadable error summary.
  - **Lead Assignment & Mobile Cards:** Filter chips, side-preview drawer, bulk assignment, and mobile card view with tap-to-call & tap-to-WhatsApp.
  - **360° Customer Profile:** Lead-to-Contact conversion keeping full history; unified view of enquiries, deals, notes, timeline, and private Supabase Storage documents (expiring signed URLs).
- **Ownership:** Dev 1 (Lead/Profile UI) + Dev 2 (CSV/Dedup/Storage)
- **Done When (Exit Gate):** A lead can be captured via form/CSV/manual entry, deduplicated, assigned to a salesperson, and converted into a 360° customer record.

---

### Phase 3: Sales Pipeline, Deals & Real Estate Property Catalog (`Week 4 · Revenue Flow`)
**Objective:** Separate sales opportunities (deals) from contacts so managers can track deal velocity, stage values, and loss reasons accurately.

- **Key Deliverables & Tasks:**
  - **Deals & Products Schema:** Link multiple `deals` to one `contact`; seed `products` with real estate inventory (project name, 2/3 BHK unit type, price in ₹ Lakh/Crore).
  - **Kanban Sales Pipeline:** Drag-and-drop columns (`Qualified`, `Site Visit`, `Proposal`, `Negotiation`, `Won`, `Lost`) showing deal count and total expected value per column.
  - **Stage Transition Safeguards:** Instant optimistic move with toast **Undo** action; enforce mandatory **Loss Reason** prompt whenever a deal moves to `Lost`.
  - **Revenue Integrity:** Strictly separate *Expected Pipeline Value* (open deals × probability) from *Realized Revenue* (closed Won deals).
- **Ownership:** Dev 1 (Kanban UI) + Dev 2 (Deals/Pipeline API)
- **Done When (Exit Gate):** A converted lead creates a linked deal, drags smoothly across stages with Undo support, and closes as Won or Lost (with logged reason).

---

### Phase 4: Follow-Ups, Task Management, Comms Logs & Rule Automation (`Week 5 · Accountability`)
**Objective:** Ensure zero forgotten enquiries through structured daily follow-up queues, interaction logging, and automated escalation alerts.

- **Key Deliverables & Tasks:**
  - **Task & Site Visit Engine:** Task types (`Call customer`, `Send quotation`, `Schedule meeting`, `Site visit`, `Product demo`, `Send email`, `Follow-up`, `Contract signing`) with IST due timestamps.
  - **Daily Action Views:** `Overdue`, `Today`, and `Upcoming` tabs + Calendar view + morning summary banner (*"5 follow-ups due, 2 overdue"*).
  - **Communication Logging (V1):** Transactional emails via Resend; fast manual logs for phone calls and WhatsApp conversations on the unified activity timeline.
  - **6 Fixed Automation Rules + Supabase Cron:** Idempotent scheduled jobs for:
    1. Lead round-robin assignment + notify
    2. 24h uncontacted reminder
    3. 48h manager escalation
    4. Today's task digest
    5. Lead conversion record creation
    6. Lost-deal reason check
- **Ownership:** Dev 3 (Cron/Resend/Rules) + Dev 1 (Tasks/Calendar UI)
- **Done When (Exit Gate):** Cron jobs execute idempotently; overdue tasks and 24h/48h uncontacted lead alerts arrive exactly once without duplicates.

---

### Phase 5: AI-Powered Intelligence with Privacy & Reliability Guardrails (`Week 6 · Smart Layer`)
**Objective:** Help salespeople prioritize hot leads, draft replies faster, and structure call notes—without hallucinating scores or leaking PII.

- **Key Deliverables & Tasks:**
  - **Hybrid Lead Scoring (0–100):** Deterministic SQL/TS rule engine (`Budget 25`, `Interest 25`, `Call Response 20`, `Timeline 20`, `Location 10`; `≥70 Hot`, `40–69 Warm`, `<40 Cold`) paired with Gemini API natural-language explanation & next step.
  - **AI Follow-Up Draft Generator:** Salesperson selects purpose & tone; Gemini generates a contextual message for human review, editing, and manual send (zero auto-sending).
  - **AI Conversation Summarizer:** Extracts `Budget`, `Location`, `Requirement`, `Main Concern`, and `Next Follow-up` from raw notes; user confirms before saving.
  - **Strict Guardrails:** Strip phone/email PII before Gemini calls; Zod-validate AI JSON responses; graceful fallback UI if Gemini is down or rate-limited.
- **Ownership:** Dev 3 (Gemini Services/Guardrails) + Dev 1 (Lead Detail AI Panel)
- **Done When (Exit Gate):** All 3 AI features pass output validation and PII-stripping tests, and core CRM flows operate normally when the AI key is disabled.

---

### Phase 6: Analytics Dashboard, Security Hardening, Testing & V1 Launch (`Weeks 7–8 · Launch`)
**Objective:** Deliver verified real-time business analytics, pass security & DPDP checks, and launch a client-winning production demo.

- **Key Deliverables & Tasks:**
  - **Executive Dashboard & Reports (Week 7):** 9 KPIs (`Total Leads`, `New Leads`, `Qualified Leads`, `Active Deals`, `Won Deals`, `Lost Deals`, `Conversion Rate`, `Realized Revenue`, `Pending Follow-ups`) + 7 Recharts charts (`Monthly Leads`, `Monthly Revenue`, `Source Performance`, `Salesperson Performance`, `Conversion Funnel`, `Lost Reasons`, `Forecast vs. Actual`), date/team filters, and CSV export.
  - **Hardening & DPDP Readiness (Week 7):** API rate limiting, Zod validation, MIME/size upload checks, privacy notice, data export/deletion endpoints, and tested Supabase backup & restore drill.
  - **Production Launch & Showcase (Week 8):** Deploy to Vercel + paid Supabase/Gemini plans (before real client data); seed realistic Real Estate demo tenant; record 2-min walkthrough video; publish Tagveda case study page (*"SmartCRM by Tagveda. Never lose a lead again."*).
- **Ownership:** All Devs + Product Owner (Demo, Video, Docs, Showcase)
- **Done When (Exit Gate):** All 9 items in Section 07 Launch Checklist pass, dashboard numbers match DB queries, 4G load `<3s`, and live demo runs end-to-end.

---

### Phase 7: Post-MVP Commercial Expansion — V2 Omnichannel & V3 SaaS Scale (`Months 3–6+ · Growth`)
**Objective:** Expand V1 based on paying pilot feedback into an omnichannel AI CRM platform across multiple service verticals.

- **V2 & V3 Feature Waves:**
  - **Wave 7A — Omnichannel & Support (V2):** Approved WhatsApp Business Platform API (opt-in + templates), two-way Email sync, SMS alerts, Facebook/99acres/MagicBricks webhooks, Support Ticketing UI (activating `Support` role), Calendar sync, Dark Mode.
  - **Wave 7B — Conversational AI & Vector Search (V2):** RBAC-scoped AI Sales Assistant chat, AI Business Insights (drop-off diagnostics), `pgvector` semantic search over documents & notes.
  - **Wave 7C — Platform & SaaS Scale (V3):** Visual Drag-and-Drop Workflow Builder, multiple custom pipelines, optional FastAPI/Spring Boot + Redis/Celery worker tier, mobile app, vertical templates (Education, Agencies, Clinics), and SaaS billing.
- **Commercial Trigger:** Unlock each Wave only after validating willingness-to-pay with 5–10 agencies and confirming unit AI/infra margins.
- **Done When (Exit Gate):** Paying agencies live on WhatsApp + Support modules; unit economics verified for self-serve SaaS tiers.

---

## 04. Technical Architecture, Database Schema & Multi-Tenancy

```text
Users (Desktop & Mobile Web — Indigo #4F46E5 · Inter · shadcn/ui · Recharts)
   │
   ▼
Next.js App Router (TypeScript) ──► Server Actions / Route Handlers (Zod + Auth + RBAC)
   │                                    │
   ├──► Gemini API (PII-Redacted)       ├──► Supabase PostgreSQL (15+ Tables · RLS by organization_id)
   │    • Score Explanations            │         │
   │    • Follow-up Drafts              │         └──► Supabase Cron (24h/48h Escalations & Reminders)
   │    • Call Summaries                │                    │
   │                                    │                    ▼
   └──► Supabase Storage (Private)      └──────────► Resend (Transactional Emails & Team Invites)
```

### Visual & UX System Standards
- **Primary:** Indigo `#4F46E5`
- **Semantics:** `#16A34A` Success · `#D97706` Warning · `#DC2626` Danger
- **Surfaces & Text:** `#F8FAFC` Background · `#FFFFFF` Card · `#0F172A` Main Text · `#64748B` Secondary Text
- **Typography & Shape:** Inter (`24px` page titles, `14px` body), `12px` rounded cards, soft shadows, `8px` spacing grid, Lucide icons, shadcn/ui
- **Formatting:** Indian Rupees in **Lakh / Crore**, dates in **IST**, priority badges always include text + colour, loading skeletons + Undo on stage changes, mobile bottom navigation

### 5 Non-Negotiable Multi-Tenancy Rules
1. Every business-owned table carries `organization_id` (`NOT NULL`).
2. PostgreSQL **Row Level Security (RLS)** is enabled on every business table.
3. Server handlers verify user membership and **never trust** a client-sent `organization_id`.
4. `SUPABASE_SERVICE_ROLE_KEY` remains strictly server-side.
5. Automated integration tests prove Company A cannot access Company B's data.

### Database Schema Overview (15+ Core Tables)

| Table Group | Tables | Core Purpose & Key Fields |
| :--- | :--- | :--- |
| **Tenancy & Access** | `organizations`, `users`, `memberships` | Client workspaces, industry settings, user profiles, role & team assignments |
| **Lead Funnel** | `leads` | Name, phone, email, source, stage, side outcome, priority, budget, `assigned_to`, score |
| **360° Customers** | `contacts`, `companies`, `products` | Converted customer records, business accounts, Real Estate projects/units/prices |
| **Revenue Pipeline** | `deals`, `pipelines`, `pipeline_stages` | Sales opportunities linked to contacts, expected value, probability, close date, `loss_reason` |
| **Execution & Logs** | `tasks`, `activities`, `notes` | Follow-up types, IST `due_at`, assignees, calls/emails/meetings/WhatsApp logs, internal notes |
| **System & Trust** | `notifications`, `attachments`, `audit_logs` | In-app/email alerts, private file metadata, immutable security & change audit trail |

---

## 05. Role-Based Permissions Matrix & AI Guardrails

### Users & Role-Based Permission Matrix

| Capability | Owner / Admin | Sales Manager | Sales Executive | Support (UI in Phase 7) |
| :--- | :--- | :--- | :--- | :--- |
| **View Leads** | All organization | Assigned team | Own leads only | Linked to tickets |
| **Assign Leads** | Yes (all) | Team only | No | No |
| **Edit Deals** | All organization | Assigned team | Own deals only | No |
| **Revenue Reports** | All organization | Assigned team | Own targets only | No |
| **Customer History** | All organization | Assigned team | Own customers only | All (without revenue) |
| **Support Tickets** | All | View | View own | Manage |
| **Users & Settings** | Yes | No | No | No |

### Deterministic Lead Scoring Weights (0–100)

| Scoring Factor | Max Points |
| :--- | :--- |
| Budget matches available property | **25** |
| Strong purchase interest | **25** |
| Responds to calls | **20** |
| Short purchase timeline | **20** |
| Relevant location | **10** |
| **Total** | **100** (`≥ 70 Hot` · `40–69 Warm` · `< 40 Cold`) |

### Mandatory AI & DPDP Compliance Guardrails
- **PII Stripping:** Exclude phone numbers and email addresses from Gemini prompts.
- **Deterministic Boundaries:** Money, permissions, and record mutations are never decided by AI.
- **Human-in-the-Loop:** Drafts & summaries require explicit user confirmation before sending/saving.
- **Graceful Degradation:** If Gemini fails or times out, deterministic scores & all CRM workflows continue uninterrupted.
- **DPDP Act Readiness:** Consent capture on forms, privacy notice, data export & deletion workflows (main DPDP rules take effect **13 May 2027**).

---

## 06. Team Allocation, Sprint Cadence, Budget & Business Model

### Team Split (4-Developer vs. 2-Developer Mode)

| Role | 4-Developer Team | 2-Developer Team |
| :--- | :--- | :--- |
| **Dev 1** | Frontend, Dashboard, UI/UX | Frontend + UI/UX + Testing |
| **Dev 4** | Testing, Deployment, Docs | *(Merged into Dev 1)* |
| **Dev 2** | Database, Server Logic, RLS | Database + RLS + AI + Cron |
| **Dev 3** | AI, Notifications, Automation | *(Merged into Dev 2)* |

**Working Method:** 1-week sprints, Friday stakeholder demo, reviewed pull requests, separate Dev & Prod environments, and one designated Product Owner.

### Prototype Budget & Commercialization

- **Prototype Infrastructure (Weeks 1–8): ₹0 – ₹3,000** (Vercel, Supabase, Gemini, Resend, Figma free tiers + existing Tagveda domain; excludes salaries & paid upgrades). Before onboarding real client data, move to paid plans with backups and verify commercial-use AI terms.

| Revenue Stage | Pricing / Model |
| :--- | :--- |
| **1. Services First** | One-time setup & customization fee + monthly maintenance retainer |
| **2. Starter SaaS** | ₹999 – ₹1,499/mo (Leads, Customers, Tasks, Basic Dashboard) |
| **3. Pro SaaS** | ₹2,999 – ₹4,999/mo (Pipeline, Analytics, AI, Automation) |
| **4. Enterprise** | Custom pricing (Workflows, Dedicated Integrations, SLA Support) |

---

## 07. Risk Register, Launch Checklist & Immediate Next Steps

### Risk Register

| Identified Risk | Severity | Planned Mitigation |
| :--- | :--- | :--- |
| **Data leak between tenants** | **Critical** | Strict PostgreSQL RLS + server membership checks + automated isolation tests from Week 2 |
| **Scope creep** | **High** | Hold strictly to Version 1 table; cut Companies/Calendar/extra charts before core flows |
| **Staff fail to update CRM** | **High** | `<30s` entry, mobile-first bottom nav, tap-to-call/WhatsApp, daily task queue |
| **Wrong / hallucinated AI output** | **Medium** | Visible deterministic scoring formula + mandatory human confirmation on drafts/summaries |
| **WhatsApp BSP approval delays** | **Medium** | Start V1 with manual call/WhatsApp logs & quick-launch links; add BSP API in Phase 7 |
| **No paying pilot client** | **High** | Interview 5–10 real estate agencies during Weeks 1–4 and validate pricing before SaaS launch |

### V1 Launch Readiness Checklist (Phase 6 Gate)
- [ ] Each of the 4 roles sees only authorized screens & records
- [ ] Cross-company access blocked & verified by automated tests
- [ ] CSV import handles malformed rows & duplicates cleanly
- [ ] Reminders & 24h/48h escalations fire once at the right time
- [ ] Dashboard totals exactly match underlying SQL records
- [ ] Expected pipeline value & actual revenue displayed separately
- [ ] Main sales flows work smoothly on mobile (`<3s` on 4G)
- [ ] Database backup & restore drill successfully tested
- [ ] Live demo account uses 100% realistic sample data only

### Immediate Next Actions (Before Coding Begins)
1. **Approve this Phased Plan** and confirm team size (2 vs. 4 devs) & private/public repo preference.
2. **Provision Accounts:** GitHub, Supabase, Vercel, Resend, and Google AI Studio (Gemini API).
3. **Schedule 3–5 Real Estate Interviews** to validate property fields & pilot pricing during Week 1.
4. **Kick Off Phase 0 (Week 1):** Finalize Figma wireframes, SQL DDL, and initialize the Next.js + Supabase repository.

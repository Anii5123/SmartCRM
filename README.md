# SmartCRM by Tagveda

> **Turn every enquiry into a followed-up opportunity.**  
> A multi-tenant, AI-assisted Customer Relationship Management platform built initially for **Real Estate Agencies**, designed to replace scattered Excel sheets, unlogged phone calls, and untracked WhatsApp threads.

---

## Project Planning Documents

- **[SmartCRM_Project_Phase_Plan.md](./SmartCRM_Project_Phase_Plan.md)** — Complete 8-phase execution blueprint (Phases 0–7), database schema overview, RBAC matrix, AI & DPDP guardrails, team split, risk register, and launch checklist.
- **[SmartCRM_Project_Phase_Plan.pdf](./SmartCRM_Project_Phase_Plan.pdf)** — Printable PDF version of the phased project plan.

---

## Core Version 1.0 Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Lucide Icons, Recharts |
| **Backend & Database** | Next.js Server Actions / Route Handlers, Supabase PostgreSQL with Row Level Security (RLS) |
| **Auth, Storage & Cron** | Supabase Auth, Supabase Storage (private buckets), Supabase Cron |
| **Email & AI** | Resend (transactional alerts & invites), Gemini API (PII-redacted scoring explanations, drafts, summaries) |
| **Hosting** | Vercel + Supabase |

---

## Phased Delivery Roadmap

| Phase | Name | Timeline |
| :--- | :--- | :--- |
| **Phase 0** | Discovery, UI/UX Design & Engineering Foundation | Week 1 |
| **Phase 1** | Multi-Tenant Auth, Organizations & RLS Security Core | Week 2 |
| **Phase 2** | Lead Management, CSV Import & 360° Customer Profiles | Week 3 |
| **Phase 3** | Sales Pipeline, Deals & Real Estate Property Catalog | Week 4 |
| **Phase 4** | Follow-Ups, Task Management, Comms Logs & Rule Automation | Week 5 |
| **Phase 5** | AI-Powered Intelligence with Privacy & Reliability Guardrails | Week 6 |
| **Phase 6** | Analytics Dashboard, Security Hardening, Testing & V1 Launch | Weeks 7–8 |
| **Phase 7** | Post-MVP Commercial Expansion (V2 Omnichannel & V3 SaaS Scale) | Months 3–6+ |

---

## Engineering & Git Workflow

1. Work sequentially through each phase (`Phase 0` → `Phase 7`).
2. Write automated tests from **Phase 1 / Week 2** onward (especially PostgreSQL RLS cross-tenant isolation tests).
3. Verify all phase exit gates and tests pass before committing and pushing to `main`.
4. Never commit `.env*` secrets, `SUPABASE_SERVICE_ROLE_KEY`, or real client data.

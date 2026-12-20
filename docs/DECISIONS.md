# Architecture Decision Log

## ADR-001 — Next.js on Vercel

**Status:** Proposed  
Use Next.js App Router with TypeScript and deploy on Vercel. This provides one application surface for server-rendered pages, server-side integrations and interactive trip-planning UI.

## ADR-002 — Supabase for database and authentication

**Status:** Proposed  
Use Supabase Postgres and Supabase Auth with Google OAuth, subject to project provisioning and region/privacy review. Apply row-level security to household data. Keep service-role credentials server-only.

## ADR-003 — Deterministic optimization

**Status:** Accepted  
Calendar calculations, leave usage and annual plan optimization must be deterministic and testable. AI may explain results but cannot be the source of truth for constraints or arithmetic.

## ADR-004 — AI advisory, not autonomous booking

**Status:** Accepted  
The AI can research, compare and recommend. It cannot book, pay or make irreversible changes without an explicit user action and confirmation.

## ADR-005 — External booking links first

**Status:** Accepted  
Initial travel research produces shortlists and external booking links. In-app booking is deferred until partner APIs and commercial agreements are validated.

## ADR-006 — Provider adapters

**Status:** Accepted  
Calendar, map, routing, travel research, emissions and payment integrations are isolated behind adapters. Provider choice remains open until terms, coverage and costs are checked.

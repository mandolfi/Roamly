# Roamly

**Plan more time away. Spend leave days wisely. Travel better.**

Roamly is a family-first annual vacation planner and trip-planning workspace. It helps households understand shared calendars, discover useful travel windows, compare destinations and budgets, and turn selected opportunities into detailed trips.

## Product principles

- Travellers stay in control: AI advises, explains and researches; it never books or commits without consent.
- Calendar rules and leave-day calculations are deterministic and testable, not delegated to an LLM.
- Estimates are labelled, with assumptions and data freshness visible.
- Family members can have different availability.
- Sustainability is informative, not punitive.

## Initial markets

Germany, Italy, Austria, Switzerland and the Netherlands.

## Planned stack

Next.js App Router, React, TypeScript, Tailwind CSS, Supabase (Postgres/auth/storage), Vercel and GitHub. External AI, travel, maps and calendar services will be integrated through server-side adapters.

## Local development

Requirements: Node.js 20.9+ and npm.

1. Run `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Run `npm run dev`.
4. Open http://localhost:3000.

The app should run without external credentials; integrations are enabled only when configured.

## Documentation

- Product requirements: `docs/PRD.md`
- Technical design: `docs/TECHNICAL_DESIGN.md`
- Architecture decisions: `docs/DECISIONS.md`

## Status

Initial foundation. Product workflows and integrations will be implemented incrementally, with calculations and data sources covered by tests.

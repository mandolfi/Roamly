# Roamly

Planner delle vacanze di famiglia: ferie, calendari scolastici e festivi (Germania, Austria, Italia), varianti per ogni periodo libero, budget, e un agente (Claude con ricerca web) che propone mete, tappe, cose da vedere e alloggi. Ogni viaggio ha mappa, piano giorno per giorno, checklist delle prenotazioni e PDF (viaggio e "Missione" per i bambini).

Design e piano: `docs/superpowers/specs/2026-12-21-roamly-rebuild-design.md`, `docs/superpowers/plans/2026-12-21-roamly-rebuild.md`.

## Sviluppo

```bash
npm install
```

```bash
ROAMLY_FAKE_AGENT=1 npm run dev
```

Senza variabili Supabase l'app usa `.data/db.json` e un login locale ("Entra senza account"). Con `ANTHROPIC_API_KEY` l'agente è quello vero.

Controlli (gli stessi della CI):

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

## Struttura

- `src/domain` — logica pura e testata: date, festivi, calendari scolastici, ferie, periodi e varianti, budget, prezzi, viaggi.
- `src/server` — sessione, store (Supabase o file locale), agente Claude (`server/agent`), geocoding (Nominatim).
- `src/app` — pagine: planner `/anno/[year]`, ricerca meta `/cerca/[id]`, viaggio `/viaggi/[id]` (+ `/stampa`, `/missione`), `/famiglia`, `/prezzi`, `/checkout`, `/account`, `/invito/[token]`.

## Messa in produzione

Guida passo passo: [docs/produzione.md](docs/produzione.md). In breve:

1. **Supabase**: un progetto nuovo e vuoto (lo schema è diverso da quello della vecchia app). Eseguire `supabase/migrations/0001_init.sql` nell'SQL editor. Attivare il provider Google in Authentication e aggiungere `https://<dominio>/auth/callback` tra i redirect.
2. **Google Cloud**: client OAuth "Web" con redirect `https://<progetto>.supabase.co/auth/v1/callback`.
3. **Vercel** (Production): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_APP_URL`, `ANTHROPIC_API_KEY`.
4. Merge su `main`.

I pagamenti sono simulati (`/checkout` registra l'acquisto); lo sblocco è controllato sul server in `src/server/billing.ts`, dove si collegherà Stripe.

## Dati e limiti noti

- Calendari scolastici: Germania e Austria 2027 da fonti ufficiali; Italia 2027 e Baviera 2028 da verificare (l'app lo segnala). Le correzioni si fanno in `/famiglia`.
- Distanze stradali stimate (linea d'aria × 1,25). Mappa con tile OpenStreetMap: per un uso commerciale con molto traffico serve un fornitore di tile.
- Prezzi degli alloggi indicativi, "visti il …": l'utente inserisce quello vero.

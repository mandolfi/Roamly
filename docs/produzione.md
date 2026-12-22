# Passare Roamly all'uso reale

Oggi il sito gira in **modalità demo**: niente login vero, dati temporanei, agente con risposte di esempio.
Per l'uso reale servono quattro cose. Tempo totale: circa 45 minuti.

Ordine importante: la demo resta accesa finché i passi 1–4 non sono fatti. Si spegne solo al passo 5.

---

## Strada breve: riusare il progetto Supabase della vecchia app

Il progetto Supabase della vecchia app ha già il login Google configurato (stesso indirizzo `/auth/callback`) e le sue chiavi sono già su Vercel. Basta:

1. Supabase → **SQL Editor** → **New query** → incolla [`supabase/setup/archive-old-app.sql`](../supabase/setup/archive-old-app.sql) → **Run**. Sposta le tabelle della vecchia app nello schema `legacy`: nessun dato viene cancellato.
2. **New query** → incolla [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql) → **Run**.
3. Passo 3 (chiave Anthropic) e su Vercel solo `ANTHROPIC_API_KEY` (passo 4).
4. Passo 5: lo faccio io (tolgo la demo; le chiavi Supabase restano quelle già presenti).

I passi 1 e 2 qui sotto servono solo per un progetto nuovo.

## 1. Database: nuovo progetto Supabase (≈10 min)

Il vecchio progetto Supabase ha tabelle della vecchia app, incompatibili. Se ne crea uno nuovo e vuoto; il vecchio resta intatto e si può cancellare più avanti.

1. [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**.
   - Nome: `roamly`
   - Region: **Central EU (Frankfurt)**: i dati restano in UE.
   - Password del database: generala e salvala nel tuo gestore di password (all'app non serve).
2. Quando il progetto è pronto: **SQL Editor** → **New query** → incolla tutto il file
   [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql) → **Run**. Deve dire "Success. No rows returned".
3. **Project Settings → API Keys**: annota
   - **Project URL** (`https://xxxx.supabase.co`)
   - **Publishable key** (`sb_publishable_…`): pubblica, si può anche scrivere in chat
   - **Secret key** (`sb_secret_…`): **segreta**, va solo su Vercel (passo 4)
4. **Authentication → URL Configuration**
   - Site URL: `https://roamly-virid-eight.vercel.app`
   - Redirect URLs: aggiungi `https://roamly-virid-eight.vercel.app/auth/callback`

Nota: nel piano gratuito Supabase mette in pausa il progetto dopo 7 giorni senza visite. Si riattiva con un clic nel pannello; con l'uso regolare non succede.

## 2. Login con Google (≈15 min)

1. [console.cloud.google.com](https://console.cloud.google.com) → crea un progetto `Roamly`.
2. **APIs & Services → OAuth consent screen** (o "Google Auth Platform"):
   - Tipo utente: **External**
   - Nome app: `Roamly`, email di supporto: la tua
   - Scope: solo quelli base (email, profilo): non serve alcuna verifica da Google.
   - Finché l'app è in "Testing" possono entrare solo gli utenti di test che aggiungi (fino a 100): va bene per la famiglia. Per aprirla a tutti: **Publish app**.
3. **Credentials → Create credentials → OAuth client ID**
   - Tipo: **Web application**
   - Authorized redirect URI: `https://xxxx.supabase.co/auth/v1/callback` (l'URL del passo 1.3 + `/auth/v1/callback`)
   - Annota **Client ID** e **Client secret**.
4. Torna in Supabase: **Authentication → Sign In / Providers → Google** → attiva, incolla Client ID e Client secret → Save.

## 3. Agente: chiave Anthropic (≈5 min)

1. [console.anthropic.com](https://console.anthropic.com) → **API Keys → Create key** (nome: `roamly-prod`).
2. **Billing → Limits**: imposta un tetto mensile (per iniziare 20 $).

Costo indicativo (stima, da verificare dopo le prime ricerche): 0,20–0,40 $ per ricerca di mete o ritocco, meno per tappe e luoghi. Con il limite di 3 ricerche × 10 ritocchi l'anno, una famiglia gratuita costa al massimo qualche dollaro l'anno.

## 4. Vercel: le due chiavi segrete (≈5 min)

Le chiavi segrete le inserisci tu, così non passano dalla chat.

[vercel.com](https://vercel.com) → progetto **roamly** → **Settings → Environment Variables** → **Add**, ambiente **Production**, spunta **Sensitive**:

| Nome | Valore |
|---|---|
| `SUPABASE_SECRET_KEY` | la Secret key del passo 1.3 |
| `ANTHROPIC_API_KEY` | la chiave del passo 3 |

## 5. Accensione (lo faccio io)

Scrivimi **Project URL** e **Publishable key** (sono pubbliche). Io:

1. imposto `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`;
2. tolgo le vecchie `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` (vecchio database) e gli interruttori `ROAMLY_DEMO` e `ROAMLY_FAKE_AGENT`;
3. ripubblico il sito e controllo: login Google, creazione famiglia, una ricerca vera, i log di Vercel.

Se qualcosa va storto: rimetto `ROAMLY_DEMO=1` e il sito torna in demo in un paio di minuti.

---

### Verifiche già fatte

- Lo schema del database è stato applicato a un Postgres locale che simula Supabase, e le regole di accesso sono state provate con due famiglie (`supabase/tests/rls-test.sh`):
  - ognuna vede e modifica solo i propri dati;
  - un utente non può azzerarsi il contatore delle ricerche, regalarsi un Pass, entrare in un'altra famiglia o leggere inviti e cache.
- L'agente Claude vero **non è ancora stato provato**: lo provo al passo 5.

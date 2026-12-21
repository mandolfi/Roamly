# Roamly da zero: specifica di design

**Data:** 21 dicembre 2026 · **Autori:** il fondatore di Roamly con Claude · **Stato:** approvata

Questo documento sostituisce `docs/PRD.md` e i documenti collegati come riferimento per il rifacimento.
La vecchia app non è la base di partenza: si riparte da un codice nuovo (vedi "Cosa si riusa").

---

## 1. Perché

Il fondatore pianifica ogni anno le vacanze della famiglia (due adulti, due figli) con un foglio Excel
(`time_plan.xlsx`, schede "Vacanze - 2026/2027" e "Trip planner") e un calendario dell'anno con le
chiusure scolastiche. Il foglio funziona ma è brutto e tutto a mano. Roamly deve **sostituire quell'Excel**
per la sua famiglia; se funziona, proverà a venderla ad altre famiglie.

La vecchia app è stata scartata perché:
- il planner dell'anno mostrava liste lunghissime di possibilità e rendeva impossibile scegliere;
- il planner funzionava prima del login, quindi non si poteva salvare;
- la logica era approssimativa e quasi niente era reale (nessun servizio collegato).

Del vecchio aspetto al fondatore piace: il look fresco, il mix di verde e blu, le foto di sfondo.
Non gli piace: bottoni troppo arrotondati, colori dei bottoni troppo sgargianti.

### Il flusso del fondatore oggi (da replicare e migliorare)

1. **L'anno.** Parte dai periodi di scuola chiusa e dai ponti. Per ogni periodo scrive varianti
   ("Pasqua corta 1ª settimana / corta 2ª / intera") e conta per ciascuna le ferie dei due adulti e i
   giorni liberi. Obiettivi: **zero giorni di scuola persi**, **minimo di ferie**, **massimo di giorni liberi**.
2. **La scelta.** Su alcune varianti mette "facciamo" con un tipo di vacanza (città, mare in campeggio,
   road trip, montagna), una meta indicativa e un budget grezzo (ordine di 100 €), calcolato con regole fisse.
   Controlla il totale dell'anno e le ferie rimaste.
3. **La meta.** Sceglie tra città che gli piacciono e non ha ancora visitato, a distanza ragionevole; cerca
   su Google e Maps foto e posti belli, idealmente **lungo la strada**, per fare più tappe.
4. **Il viaggio.** Per tour/road trip fa un piano giorno per giorno (partenza, tappa, arrivo, km, ore di guida,
   alloggio, eventi, costi) e una lista di alloggi candidati con criteri e link.
5. **La prenotazione.** Prenota a mano; poi segna costo reale rispetto al budget, link e data limite per
   cancellare. Un PDF fa da riepilogo e checklist (esempio: un road trip di 10 giorni in Scandinavia).

### Successo

- Il fondatore pianifica il suo 2027 interamente in Roamly e smette di usare l'Excel.
- I numeri tornano con quelli del suo foglio, per esempio Pasqua 2027 in Baviera, prima settimana
  (20-29 marzo) = 10 giorni liberi e 4 giorni di ferie a testa; tutte e due le settimane = 16 e 8.
- Il PDF di un viaggio è all'altezza del PDF di esempio.

### Riferimenti (forniti dal fondatore il 21/12/2026; i file originali restano fuori dal repository)

Il repository è pubblico: i file originali restano fuori. Qui sotto i dati che servono come casi di test.

**Regola del budget per variante** (scheda "Vacanze", una riga per variante):
`volo/treno (cifra inserita) + [se auto] costo auto al giorno × giorni + km × consumo/100 × prezzo carburante
+ [se alloggio] alloggio al giorno × notti + spese al giorno × giorni`.
Volo/treno e km sono valori inseriti per variante (a mano o stimati dall'agente quando c'è una meta); prima
che ci sia una meta il budget mostra solo le voci al giorno. Parametri famiglia 2027: auto 30 €/giorno,
7,5 l/100 km, carburante 2,2 €/l, alloggio 200 €/giorno, spese 200 €/giorno (2026: auto 55, carburante 2,0,
spese 150).

**Casi 2027 (Baviera, adulti lun-ven)** — date, giorni, ferie a testa:
- Carnevale 6-14 feb: 9 giorni, 5 ferie
- Pasqua 1ª settimana 20-29 mar: 10, 4 · 2ª settimana 26 mar-4 apr: 10, 4 · intera 20 mar-4 apr: 16, 8
- Pentecoste weekend lungo 15-17 mag: 3, 0 · 1ª settimana 15-23 mag · 2ª settimana 22-30 mag ·
  intera 15-30 mag (ferie da ricalcolare con i festivi del 17 e 27 maggio; il foglio riporta valori
  approssimati)
- Estate settimana 21-29 ago: 9, 5 (confermato dal fondatore: il foglio indicava 0 per errore)
- Ognissanti corto 30 ott-1 nov: 3, 0 · lungo 30 ott-7 nov: 9, 4

**Casi 2026 (Baviera)**: Pasqua corta 28 mar-6 apr: 10, 4 · Pasqua intera 28 mar-12 apr: 16, 8 ·
Pentecoste lunga 23 mag-7 giu: 16, 8 · Pentecoste corta 4-7 giu: 4, 1 · Ascensione 14-17 mag: 4 giorni, la
scuola è aperta venerdì 15 (un adulto ha preso 1 giorno) · Pentecoste 23-25 mag con partenza venerdì 22
dopo scuola.

**PDF di esempio** (road trip, 15 pagine): copertina con foto e stato del piano, "il viaggio in una
pagina" (tabella basi/notti, decisioni prese, cose da decidere), link per prenotare volo e alloggi con
dettagli e avvertenze, griglia finale delle prenotazioni con prezzo visto e cosa controllare, giornate,
crediti delle foto. **PDF bambini**: 2 pagine (rotta con tappe da spuntare, quiz per età, sfida in famiglia;
prime parole con pronuncia, trolley da disegnare, risposte).

## 2. Obiettivi, non-obiettivi, anti-obiettivi

**Obiettivi (prima versione)**
- Login (Google) obbligatorio prima di pianificare; tutto si salva.
- Onboarding: regione, famiglia, ferie, calendari dei figli, posti già visitati.
- Planner dell'anno con calendario, varianti per periodo (max 3), riepilogo ferie/giorni/budget.
- Agente AI per scegliere la meta (schede + conversazione) che usa dati reali dal web.
- Pianificazione del viaggio: meta singola o tour giorno per giorno, con mappa e budget.
- Ricerca di alloggi reali (hotel, appartamenti, alloggi insoliti), senza prenotazione.
- Checklist delle prenotazioni con costo reale, conferma e scadenza di cancellazione.
- PDF del viaggio e PDF per i bambini.
- Mercati: Germania (16 Länder), Austria, Italia. Lingue: italiano (prima), tedesco, inglese.
- Modello a pagamento **simulato** (nessun pagamento vero), con sblocchi reali nell'app.

**Non-obiettivi (non ora)**
- Prenotare o pagare viaggi dall'app.
- Pagamenti veri (Stripe arriva dopo, il flusso simulato deve essere pronto per collegarlo).
- Svizzera e Paesi Bassi.
- App nativa per telefono (il sito deve però funzionare bene su telefono).
- Le parti dell'Excel che non riguardano le vacanze: ore di lavoro, malattie, abitudini.
- Calcolo CO₂, monitoraggio dei prezzi, importazione automatica dell'Excel.

**Anti-obiettivi (sarebbe un fallimento anche se "funziona")**
- Liste lunghe di opzioni senza una guida: mai più di 3 varianti per periodo, mai più di 3 schede per
  proposta dell'agente.
- Dati inventati presentati come reali: ogni prezzo o disponibilità trovati sul web porta la fonte e
  "visto il <data>, da riconfermare"; quando un dato manca lo si dice.
- Qualsiasi pianificazione che si perde perché fatta senza login.
- Errori nel conteggio di ferie e giorni di scuola: è il cuore del prodotto e deve essere esatto.
- Interfaccia sgargiante: bottoni sobri, angoli poco arrotondati.

## 3. Il prodotto, schermata per schermata

### 3.1 Accesso e onboarding

- Pagina iniziale pubblica con foto e proposta di valore; da lì "Accedi con Google".
- Al primo accesso, onboarding guidato in pochi passi:
  1. **Casa:** paese e regione (Land / Bundesland / regione), città di partenza (per distanze e tempi).
  2. **Famiglia:** adulti e figli (nome, anno di nascita).
  3. **Adulti:** giorni di ferie annui, ferie avanzate dall'anno prima, giorni lavorativi della settimana
     (per esempio lun-ven o lun-gio), eventuali chiusure aziendali note.
  4. **Figli:** cosa frequenta ciascuno (scuola, Kita, Hort, niente). Per la scuola il calendario è
     quello ufficiale della regione; per Kita/Hort le chiusure si inseriscono a mano (non esistono dati
     pubblici).
  5. **Viaggi:** dove siete già stati (basta un elenco di città/regioni), tipi di vacanza preferiti,
     budget annuo indicativo, regole di costo (vedi 3.3) con valori proposti modificabili.
- Il secondo adulto si può invitare con un link; entrambi vedono e modificano lo stesso piano.
  *(Scelta di Claude: il prodotto è per la famiglia, e nel flusso del fondatore le ferie dell'altro adulto contano
  quanto le sue.)*

### 3.2 Planner dell'anno

Riferimento visivo: `bozze/planner-anno-v1.html`, opzione A, approvata dal fondatore.

- **Vista principale:** testata con foto e scelta dell'anno; barra di riepilogo; calendario dei 12 mesi con
  scuola chiusa, weekend, festivi, giorni di ferie, viaggi scelti; pannello laterale del periodo selezionato.
- **Interruttore "Elenco":** una riga per periodo con le sue varianti selezionabili e meta/budget accanto
  (opzione B della bozza).
- **Riepilogo sempre visibile:** ferie usate/disponibili per ciascun adulto; giorni di viaggio e giorni di
  viaggio per ogni giorno di ferie; giorni di scuola persi (deve essere 0); budget previsto e prenotato
  dell'anno.
- **Persone con date diverse** (per esempio Kita chiusa ma scuola aperta, oppure solo un adulto in
  ferie): si vedono nel pannello del periodo, non in una vista a parte.

**Periodi e varianti (regole)**
- L'anno del planner è l'**anno solare**, come le ferie: un periodo a cavallo (Natale) appare in entrambi
  gli anni e ogni giorno di ferie conta nell'anno in cui cade. *(Scelta di Claude, come nell'Excel.)*
- Un **periodo** è un blocco di giorni in cui la scuola dei figli è chiusa, esteso ai weekend e festivi
  adiacenti; più i **ponti** creati dai festivi (per esempio un giovedì festivo).
- Per ogni periodo l'app propone **al massimo 3 varianti**, sempre allineate ai weekend: per un periodo di
  due settimane "1ª settimana", "2ª settimana", "tutte e due"; per l'estate "1 / 2 / 3 settimane"; per un
  ponte il weekend lungo.
- Ogni variante mostra: date, giorni liberi totali, giorni di ferie per ciascun adulto, giorni di scuola
  persi.
- **Vincolo rigido:** nessuna variante fa perdere giorni di scuola a un figlio che va a scuola. Per Kita e
  Hort il vincolo è un'impostazione del figlio ("può saltare giorni: sì/no", predefinito sì).
  *(Scelta di Claude.)*
- Famiglie senza figli a scuola: i periodi nascono dalle chiusure di Kita/Hort inserite e dai ponti; se non
  c'è niente, restano i ponti e i periodi aggiunti a mano. *(Scelta di Claude.)*
- **Posizione delle varianti nei periodi lunghi** (estate): partono dalla seconda metà di agosto, dopo
  Ferragosto, quando i prezzi di solito scendono; due frecce spostano una variante di una settimana avanti o
  indietro dentro il periodo. *(Scelta di Claude; il fondatore la ritiene poco rilevante.)*
- La variante con la resa migliore (giorni liberi per ogni giorno di ferie) è segnalata ma mai scelta
  in automatico.
- **Conteggio delle ferie:** un giorno costa ferie a un adulto se è uno dei suoi giorni lavorativi, non è
  festivo nella sua regione e non è chiusura aziendale. Mezze giornate ammesse. Le ferie avanzate si sommano
  a quelle dell'anno.
- L'utente può aggiungere a mano un periodo libero (per esempio un weekend qualunque) e modificare le date di
  una variante; i conteggi si aggiornano subito.

**Dalla variante al viaggio**
- Scelta una variante, le si dà un tipo di vacanza e una meta (a mano o con l'agente, 3.4).
- Stati di un viaggio: **idea → scelto → in pianificazione → pianificato → prenotato → fatto**.
  Un viaggio "fatto" aggiunge le sue mete ai posti già visitati.

### 3.3 Budget

- Regole del fondatore, con valori della famiglia modificabili per anno:
  `volo/treno (cifra) + auto (km × consumo l/100 km × prezzo carburante + noleggio o costo al giorno) +
  alloggio al giorno × notti + spese al giorno × giorni`.
- A livello di variante il budget è una stima grezza; nel viaggio pianificato diventa la somma dei costi
  del piano giorno per giorno e degli alloggi scelti.
- Ogni voce prenotata porta il costo reale; il riepilogo mostra **previsto, prenotato e differenza** per
  viaggio e per anno (come le colonne "Totale prenotato" e "Diff budget" dell'Excel).

### 3.4 Agente per la meta

- Si apre da una variante ("Pentecoste, weekend lungo, città").
- Conosce: città di partenza, giorni disponibili, chi viaggia ed età dei figli, tipo di vacanza, budget del
  periodo, posti già visitati, preferenze.
- Mostra sempre **3 schede**. Ogni scheda: foto, perché fa per voi (due righe), distanza e tempo in auto /
  treno / aereo, budget stimato con le regole della famiglia, etichetta "nuova per voi" o "già visitata".
- Ritocchi con un clic: più vicino, più natura, meno caro, più adatto ai bambini (lista ragionevole,
  decide il builder).
- Campo "Scrivi una richiesta…": apre una conversazione sotto le schede. L'agente risponde in due righe e
  con 3 nuove schede. Le schede scartate finiscono in "visti e scartati" e non tornano se non richieste.
- Scelta la meta, propone **2-3 tappe lungo la strada**, che si aggiungono o scartano con un clic.
- L'agente usa dati reali dal web (ricerca web) e non decide mai: niente entra nel piano senza un clic.
- Risponde nella lingua dell'interfaccia.

### 3.5 Pianificazione del viaggio

- **Mappa in ogni viaggio** (richiesta del fondatore): nei tour mostra il percorso con tappe e basi; nelle
  mete singole mostra alloggio e punti di interesse (musei, attività, intrattenimento, ristoranti) con
  colori per categoria. Cliccare un punto sulla mappa evidenzia la voce nel piano e viceversa.
- **Meta singola** (città, mare, montagna): basi e date, alloggio, cose da vedere raggruppate per giorno,
  budget.
- **Tour / road trip:** piano giorno per giorno come lo "Trip planner" dell'Excel: data, partenza, tappa,
  arrivo, km, ore di guida, dove si dorme, cosa si vede, costi del giorno (carburante, pedaggi, parcheggio,
  pasti, attività, alloggio). Mappa con il percorso. Totale confrontato con il budget del planner.
- L'agente propone cose da vedere per ogni tappa adatte all'età dei figli e segnala giornate con troppe ore
  di guida.
- Le "decisioni già prese" e le "cose ancora da decidere" del viaggio si annotano (come a pagina 2 del PDF
  di esempio).

### 3.6 Alloggi

- Per ogni base (gruppo di notti nello stesso posto) l'agente propone 3 alloggi reali trovati sul web:
  hotel, appartamento/Airbnb, oppure insoliti (casa sull'albero, barca, glamping) se richiesto.
- Ogni proposta mostra i criteri dell'Excel del fondatore: prezzo totale, posizione (centrale sì/no, distanza),
  cancellazione gratuita e fino a quando, colazione, piscina, parcheggio, dove dormono tutti, voto, link.
- Prezzi e disponibilità sono sempre "visti il <data>, da riconfermare". Nessuna prenotazione dall'app.
- **Prezzo:** l'agente usa la ricerca web, che spesso non legge il prezzo esatto per date precise; mostra un
  prezzo indicativo ("da ~150 €/notte") e l'utente inserisce il prezzo esatto aprendo il link. Nessuna API di
  prezzi alberghieri nella prima versione (decisione del fondatore).
- L'utente può anche incollare un link trovato da solo e compilare i campi.

### 3.7 Prenotazioni

- Ogni viaggio ha una **checklist delle prenotazioni**: volo/treno, auto, ogni alloggio, biglietti,
  assicurazione. Per ogni voce: stato (da prenotare → prenotato), costo visto, costo reale, link, numero di
  conferma, **data limite per cancellare**, note ("da chiedere all'host…").
- Le scadenze di cancellazione vicine sono evidenziate nel planner e nel viaggio.

### 3.8 PDF

- **PDF del viaggio**, rigenerabile in qualsiasi momento, sul modello del PDF di esempio: copertina con
  foto e stato ("scelto, ma nulla è ancora prenotato"), numeri chiave (persone, notti, budget), il viaggio
  in una pagina, decisioni prese e cose da decidere, link per prenotare, griglia delle prenotazioni da
  spuntare, giornate, crediti delle foto.
- **PDF per i bambini** ("Missione <paese>"), disponibile quando il viaggio è "pianificato": la rotta con le
  tappe, quiz per età, prime parole nella lingua locale con pronuncia, sfida in famiglia, trolley da
  disegnare, risposte. Contenuti generati dall'agente sul viaggio reale.

### 3.9 Pagamenti simulati

Proposta di Claude, accettata dal fondatore; i prezzi sono impostazioni modificabili:
- **Gratis:** onboarding, planner dell'anno, budget, viaggi creati a mano con stati e checklist delle
  prenotazioni, e fino a 3 ricerche di meta con l'agente per anno (una ricerca comprende fino a 10 ritocchi
  o messaggi).
- **Pass Anno (39 €):** agente senza limiti pratici, pianificazione dei viaggi, alloggi, PDF, per tutti i
  viaggi di quell'anno.
- **Viaggio singolo (12 €):** le stesse funzioni per un solo viaggio.
- Il pagamento è un passaggio finto ("Paga" senza dati di carta) che registra l'acquisto e sblocca davvero
  le funzioni. Acquisti e quote valgono per la famiglia, non per il singolo account. Il controllo degli
  sblocchi avviene sul server, non solo nell'interfaccia, così che Stripe si
  possa collegare dopo senza cambiare il resto.

### 3.10 Aspetto

- Look fresco con foto di sfondo, palette verde e blu (riferimento: la bozza), angoli piccoli (circa 6 px),
  bottoni sobri: pieno blu solo per l'azione principale, gli altri con bordo.
- Il planner è pensato per lo schermo grande; su telefono deve restare usabile (calendario mese per mese).

## 4. Vincoli

- **Dati dei calendari:** festivi calcolati per regola (inclusi quelli legati alla Pasqua) per DE, AT, IT
  e per regione; vacanze scolastiche da fonti ufficiali (KMK per la Germania, ministero per l'Austria,
  regioni per l'Italia), con fonte e data di verifica. Quando i dati di un anno o di una regione non sono
  ancora pubblicati l'app lo dice e permette l'inserimento a mano; non li inventa mai.
  Coprire almeno il 2027 ovunque e il 2028 dove già pubblicato.
- **Servizi reali** da configurare (credenziali fornite dal fondatore): Supabase (database e login), Google
  OAuth, chiave Anthropic per l'agente, un servizio di mappe/percorsi. Senza credenziali la funzione
  relativa è chiaramente disattivata, non simulata.
- **Costi dell'AI:** l'agente costa qualche centesimo per richiesta; servono un tetto per utente e la
  memorizzazione dei risultati per non ripetere ricerche identiche.
- **Privacy:** dati di minori (nomi, anni di nascita) → dati minimi, accesso limitato alla famiglia,
  esportazione e cancellazione dell'account.

## 5. Approcci considerati

1. **Tutto vero da subito (scelto dal fondatore).** Login Google e dati su Supabase; agente basato su Claude
   con ricerca web per mete, attrazioni e alloggi reali con link e prezzi datati; solo il pagamento
   simulato. Contro: richiede chiavi e ha un costo per ricerca.
2. **Tutto simulato, AI dopo.** Funziona senza chiavi con un catalogo finto. Scartato: ripete il difetto
   della vecchia app e non permette di provare il valore principale.
3. **Vero con interruttore demo.** Come 1 con dati di esempio senza chiavi. Scartato: doppio lavoro per
   ogni funzione dell'agente, poco utile visto che il primo utente ha chiavi vere.

## 6. Scelte tecniche già fatte

- Progetto Supabase nuovo e schema nuovo (oggi nessun progetto Supabase è collegato; le 12 migrazioni
  della vecchia app non si riusano).
- Stesso repository `mandolfi/Roamly`, codice nuovo da zero; il vecchio codice esce dal ramo principale
  quando il nuovo lo sostituisce.
- Next.js su Vercel (stesso progetto di oggi), Supabase per database e login con Google.
- Agente: Claude (Anthropic API) con ricerca web, chiamato solo dal server.
- Lingue: italiano, tedesco, inglese; italiano per primo.

**Cosa si riusa della vecchia app:** solo i dati dei calendari (vacanze scolastiche tedesche 2027 da KMK,
festivi della Baviera), dopo averli ricontrollati contro le fonti. Tutto il resto si riscrive.

## 7. Lasciato al builder

- Struttura del codice, schema del database, librerie (incluse mappe, percorsi e generazione dei PDF),
  purché rispettino i vincoli.
- Modello Claude, struttura dei prompt e degli strumenti dell'agente, strategia di memorizzazione dei
  risultati e tetti di costo.
- Fonte delle foto delle mete (con crediti).
- Ordine di costruzione, a patto che il planner dell'anno con login e onboarding sia utilizzabile per primo.
- Test: la logica di calendari, ferie, periodi, varianti e budget va coperta da test automatici che
  includano i casi reali del foglio del fondatore per il 2026 e il 2027.

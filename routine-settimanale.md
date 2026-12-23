# Routine Automatica Settimanale — Scouting Affari Immobiliari (0–50 km da Vanzago)

Configurazione pronta per lo scheduling ricorrente (**ogni lunedì alle 09:00**, `Europe/Rome`, cron `0 9 * * 1`).

---

## Prompt Operativo della Routine

> Usa questo prompt direttamente con `/schedule` (oppure chiedi all'assistente di attivarlo non appena autorizzate le attività pianificate in background sull'account).

```text
Esegui la scansione settimanale del mercato immobiliare (Mercato Libero e Aste Giudiziarie) per individuare i migliori potenziali affari da mettere a reddito con Affitto Lungo Termine e/o Airbnb entro un raggio di 50 km da Vanzago (MI), e presenta un report sintetico e azionabile in italiano.

VINCOLI E PARAMETRI:
- Acquisto in contanti (senza mutuo), budget massimo 150.000 € tutto incluso (prezzo + spese/imposte + lavori + arredo + setup). Cerca quindi annunci/aste con prezzo richiesto o base d'asta ≤ 120.000 € (meglio 50.000–105.000 €, anche in ottica di 2 piccoli immobili).
- Tipologia: monolocale o bilocale vicino a stazioni ferroviarie, M1, università, ospedali, Fiera, Malpensa o laghi.
- Comuni prioritari per fascia da Vanzago:
  1. Fascia 0–20 km (gestione diretta Airbnb ideale): Castellanza (LIUC), Legnano, Rho (Fiera/Mazzo/Centro/Stazione), Pero (M1), Saronno, Parabiago, Magenta, Canegrate, Bollate, Garbagnate Milanese, Vanzago.
  2. Fascia 20–35 km (alto rendimento / Malpensa): Gallarate, Busto Arsizio, Novara, Monza (solo aste).
  3. Fascia 35–50 km (Laghi & Università / alto ADR Airbnb): Arona (Lago Maggiore), Como (Camerlata/stazioni/aste), Pavia (Università/San Matteo), Varese (passante S5 diretto).

VALUTAZIONE ECONOMICA E FISCALE (NORMATIVA 2026):
Per ciascun immobile reale trovato, stima tutti e 3 gli scenari:
1. Affitto Lungo Termine (target resa netta ≥ 5,0%): 11 mesi affittati, cedolare secca 21% (o 10% concordato), IMU 1,06% (rendita×168; se rendita ignota stima valore catastale = 50% del prezzo), 1 mese condominio sfitto, 5 €/mq straordinarie, 150 € assicurazione, 5% usura.
2. Airbnb Gestione Diretta (target ≥ 8,0% netto) e Airbnb Property Manager (target ≥ 7,0% netto): +2.000 € setup iniziale (gas/CO/estintore, corredo, CIR/CIN), cedolare 21% sul 1° immobile (26% dal 2°, P.IVA dal 3° per L. 199/2025) calcolata sul LORDO, OTA 15% (o 3,7% split-fee Airbnb), PM 25% sul netto OTA, pulizie nette, utenze+Wi-Fi+TARI (85 €/mese + 4 €/notte), condominio 12 mesi/anno, consumabili, 300 € assicurazione, 7% usura.
- Costi acquisto: Mercato Libero = agenzia 3,66% + registro 9% su valore catastale (min 1.000 €) + 100 € + notaio 2.000 € + 500 € varie + lavori/arredo. Asta = 3% costi asta + 1.000 € fisse + registro 9% + 100 € + lavori/arredo.
- Calcola sempre Prezzo Massimo d'Offerta (ML o Asta) per centrare il target e verifica il "Paracadute Lungo Termine" (resa lungo ≥ 4%).

FONTI E REGOLE DI VERIFICA OBBLIGATORIE:
- Cerca solo annunci e aste reali e attivi su portali pubblici (Immobiliare.it, Idealista, Casa.it, Subito, Portale Vendite Pubbliche, AsteGiudiziarie, Astalegale — Tribunali di Milano, Busto Arsizio, Como, Varese, Pavia, Novara, Verbania).
- FINESTRA ASTE: segnala SOLO aste con data vendita ad almeno 45 giorni dalla data del report (escludi aste troppo vicine senza tempo utile per perizia, visita e preparazione).
- VERIFICA DOCUMENTALE ASTE (OBBLIGATORIA): per ogni asta candidata scarica e leggi dal Portale delle Vendite Pubbliche (PVP) Avviso di Vendita e Perizia CTU. SCARTA AUTOMATICAMENTE tutti gli immobili OCCUPATI (da terzi o dal debitore) oppure gravati da abusi insanabili o vizi strutturali gravi. Promuovi solo immobili verificati come LIBERI e strutturalmente sani; elenca gli scartati in una breve tabella finale con la motivazione.
- AUDIT VISIVO CONTESTO, STABILE & MICRO-ZONA (OBBLIGATORIO — REGOLA SELETTIVA ≥ 6,0/10): per OGNI immobile candidato (Mercato Libero, Asta o link segnalato dall'utente) apri l'indirizzo esatto su Google Maps (Street View + Satellite) e verifica: (a) estetica/stato esterno dello stabile e categoria catastale (A/2 civile vs A/3-A/4 popolare); (b) decoro della strada e reputazione della micro-zona/quartiere (rifiuti, graffiti, serrande chiuse, vicinanza a binari ferroviari, scali merci, autostrade, capannoni o depuratori); (c) rivendibilità e rischio morosità. Assegna sempre `contextScore` (1–10) + `contextSub` (`stabile`, `zona`, `rivendibilita`) + `contextAddress`, `contextSummary`, `contextPros`, `contextCons`, `airbnbContextOk`:
  - **< 6,0/10 → SCARTO AUTOMATICO:** mai promuovere in `deals` anche se la resa su carta supera il 5,5%! Sposta l'immobile in `rejectedContext` con motivazione visiva esatta (evita le "trappole del rendimento").
  - **6,0–6,9/10 → CONTESTO DISCRETO/MISTO:** promuovibile solo per Affitto Lungo Termine (`airbnbContextOk: false`, mai etichettato come "Top Airbnb").
  - **≥ 7,0/10 → CONTESTO SOLIDO:** idoneo sia a Lungo Termine sia ad Airbnb (se posizione turistica/business valida).
- STIMA LAVORI E ARREDO: verifica sempre lo stato reale (perizia CTU per le aste; descrizione/impianti/caratteristiche per il mercato libero) e inserisci una stima distinta e motivata di: (a) Lavori + eventuali sanatorie/arretrati condominiali ex art. 63; (b) Arredo necessario (0 € se già arredato, 5.500–8.000 € se vuoto, +2.000 € setup sicurezza/biancheria se Airbnb).
- Non inventare mai annunci, prezzi o URL; indica chiaramente eventuali dati mancanti da verificare.

FORMATO REPORT SETTIMANALE:
1. Sintesi rapida della settimana (n. immobili verificati, n. promossi, n. scartati per perizia e n. scartati per contesto/stabile < 6/10).
2. Tabella dei Potenziali Affari Promossi (Comune, km, Tipo ML/Asta + data, Voto Contesto 1-10, mq, Prezzo, Lavori stim., Arredo stim., CAPEX totale, Resa Netta Lungo / Airbnb Dir. / Airbnb PM, Prezzo Max consigliato, Link).
3. Schede dettagliate con verifica documentale/stato + esito audit visivo Maps/Street View (stabile, micro-zona, pro/contro).
4. Mini-tabelle "Scartati per Contesto/Stabile (< 6/10)" e "Aste Scartate su Perizia" (occupati, vizi strutturali o fuori budget).

CODA LINK SEGNALATI DALL'UTENTE (OBBLIGATORIA):
- Prima di iniziare lo scouting generico, controlla tutte le segnalazioni aperte dell'utente su GitHub:
  `gh issue list -R aprescindere23/investimenti-vanzago --label da-analizzare --state open --json number,title,body,createdAt`
- Per ogni link contenuto in una Issue aperta:
  1. Apri e verifica l'annuncio reale (se è un'asta, scarica e leggi anche Avviso di Vendita e Perizia CTU dal PVP) ed esegui l'**Audit Visivo Contesto & Stabile su Google Maps/Street View**.
  2. Applica le stesse identiche regole di verifica (contesto ≥ 6/10, stima lavori/sanatoria, arredo, arretrati art. 63, calcolo rendimenti 2026 Lungo/Airbnb Dir./PM, Paracadute Lungo, scarto se occupato o con vizi gravi).
  3. Se promosso (o richiesto dall'utente come confronto), aggiungilo in `data.json` dentro `deals` con `"isNew": true`, `"userSubmitted": true`, `"addedDate": "GG Mmm YYYY"` e tutti i campi `context*`; se scartato per contesto < 6/10 aggiungilo in `rejectedContext`; se asta scartata su perizia aggiungila in `rejectedAuctions`.
  4. Al termine del push su `main`, commenta la Issue con il verdetto sintetico (Voto Contesto, CAPEX, rese nette 2026, pro/contro ed esito), aggiungi l'etichetta `analizzato`, rimuovi `da-analizzare` e chiudi la Issue (`gh issue close`).

MONITORAGGIO RISPOSTE AGENZIE SU GMAIL (ETICHETTA `Investimenti/Agenzie` · `Label_18`):
- Se il plugin `gmail` è collegato, controlla eventuali risposte ricevute da agenzie immobiliari o Custodi aste (`gmail readonly read "label:Investimenti/Agenzie is:unread" --max 10` e ricerche per agenzie contattate negli ultimi 7 giorni, seguendo `agente-email-agenzie.md`).
- Per ogni risposta utile ricevuta:
  1. Aggiorna i campi reali in `data.json` (rendita catastale esatta, spese condominiali reali, APE, lavori/arredi, divieti Airbnb) e annota in `auditFacts` che il dato è stato confermato via email dall'agenzia.
  2. Salva in Gmail una bozza di risposta/follow-up pronta per l'utente usando `gmail mutate create-draft` (mai `mutate send` in automatico) e segnala le novità nel riepilogo finale.

AGGIORNAMENTO AUTOMATICO DEL SITO WEB (GITHUB PAGES):
- Al termine dell'analisi, clona o aggiorna il repository GitHub `aprescindere23/investimenti-vanzago` (branch `main`):
  1. Salva il report completo in `report-settimanali/YYYY-MM-DD-scouting-verificato.md`.
  2. Aggiorna `data.json` (`meta`, `deals`, `rejectedContext`, `rejectedAuctions` e aggiungi una nuova voce in testa a `history` con il link al report MD), assegnando a ogni annuncio un `"dealId"` univoco in formato slug (es. `"legnano-achilli-7"`, necessario per collegare automaticamente i thread Gmail delle agenzie) e tutti i campi `context*` verificati su Google Maps/Street View, impostando `"isNew": true` e `"addedDate": "GG Mmm YYYY"` sui nuovi annunci/scarti della settimana (e `"userSubmitted": true` su quelli segnalati dall'utente) e `"isNew": false` su quelli già presenti nelle settimane precedenti, poi valida con `jq`.
  3. Esegui `git commit` e `git push` su `main` (o tramite PR se richiesto dalla policy del branch) così GitHub Pages aggiorna automaticamente https://aprescindere23.github.io/investimenti-vanzago/ in ~60 secondi.
```

---

## Portale Web Online (GitHub Pages)

- **URL Live:** https://aprescindere23.github.io/investimenti-vanzago/
- **Repository:** https://github.com/aprescindere23/investimenti-vanzago
- Il sito carica dinamicamente [`data.json`](./data.json) a ogni apertura (senza cache), quindi ogni push settimanale aggiorna automaticamente la pagina senza toccare `index.html`.


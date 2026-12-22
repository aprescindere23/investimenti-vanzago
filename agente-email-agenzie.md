# Agente Email Agenzie & Custodi Aste (Gmail `aprescindere23@gmail.com`)

Protocollo operativo per gestire lo scambio email con agenzie immobiliari e Custodi giudiziari (G.I.V.G.) collegato al portale `aprescindere23/investimenti-vanzago`.

## 1. Etichette Gmail dedicate
- **`Investimenti`** (`Label_17`)
- **`Investimenti/Agenzie`** (`Label_18`) — tutte le conversazioni inviate o ricevute da agenzie/custodi vanno etichettate qui.

## 2. Regole di sicurezza
- **In esecuzione automatica/background (`AGY_UNATTENDED`):** l'invio autonomo è bloccato per sicurezza (`gmail mutate create-draft` è invece consentito). L'agente legge tutte le risposte, aggiorna `data.json` con i dati verificati e salva **bozze pronte in Gmail** per il tuo controllo.
- **In chat interattiva:** prima di qualsiasi `gmail mutate send` o `gmail mutate reply`, l'agente mostra sempre destinatario, oggetto e testo per conferma esplicita (oppure crea direttamente la bozza in Gmail).
- **Mai offerte vincolanti:** l'agente pone solo domande tecniche/documentali, richiede visure/APE/bilanci/regolamenti e propone disponibilità visita.

## 3. Flusso di monitoraggio risposte (eseguibile su richiesta o nella routine settimanale)
1. Cerca nuovi messaggi ricevuti con `gmail readonly read "label:Investimenti/Agenzie is:unread" --max 10` e `gmail readonly read "newer_than:7d (immobiliare OR tempocasa OR cardea OR qualityeffe OR remax OR givg OR astalegale OR bilocale OR appartamento)" --max 10`.
2. Etichetta i nuovi thread pertinenti con `gmail mutate thread-modify THREAD_ID --add Label_18`.
3. Scarica eventuali allegati utili (planimetrie, APE, bilanci condominiali, regolamenti) in `/tmp/` con `gmail readonly download-attachment` e leggili.
4. Estrai i dati confermati dall'agenzia:
   - Rendita catastale reale → aggiorna `rendita` in `data.json` (ricalcolo IMU reale)
   - Spese condominiali ordinarie/straordinarie reali → aggiorna `condominio` e `auditFacts`
   - Stato lavori/impianti/APE/arredo → aggiorna `lavori`, `arredo`, `lavoriDetail`, `arredoDetail`
   - Semaforo Airbnb (divieti nel regolamento condominiale) → aggiorna `auditFacts`
   - Eventuale vendita già conclusa → rimuovi o sposta negli archiviati
5. Salva una **bozza di risposta/follow-up** in Gmail (`gmail mutate create-draft --message MESSAGE_ID --include-history --body "..."`) se mancano ancora dati chiave o per confermare la visita.
6. Esegui `git commit && git push origin main` su `aprescindere23/investimenti-vanzago` per aggiornare subito il portale live.

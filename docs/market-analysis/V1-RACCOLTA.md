# V1: raccolta automatica

## Mockup

Numeri e aziende sono inventati.

![Mockup](mockups/v1-raccolta.png)

## La cosa che fa

Ogni 3 ore gli annunci vengono scaricati e salvati nel database, senza premere "Cerca ora".

## Punto di partenza

- `JobDiscoveryService.SearchAsync` scarica già dalle fonti attive, salva senza duplicati per fonte e registra l'esecuzione in `JobSearchRuns`.
- `JobListings` ha già `FirstSeenAt` e `LastSeenAt`.
- La ricerca parte solo a mano dall'admin.
- Il backend su Render gratuito va in pausa se non riceve richieste: un timer interno non basta.

## Soluzione

```
GitHub Actions (cron) -> POST /api/v1/job-discovery/scheduled-search -> SearchAsync
```

## Attività

- [ ] Endpoint `POST /api/v1/job-discovery/scheduled-search`:
  - accessibile senza login (va escluso esplicitamente dalla protezione), ma solo con l'header `X-Scan-Key` corretto;
  - chiave letta da `JobDiscovery:ScheduleKey`, confrontata in tempo costante;
  - se la chiave non è configurata, risponde 404;
  - con rate limit.
- [ ] Niente esecuzioni sovrapposte: se esiste una ricerca non conclusa avviata da meno di 15 minuti, la nuova viene saltata.
- [ ] Nuovo workflow `.github/workflows/job-scan.yml`:
  - cron `17 */3 * * *`, più avvio manuale (`workflow_dispatch`);
  - tentativi ripetuti e timeout lungo, per il risveglio del backend;
  - fallisce in modo visibile se la risposta non è positiva.
- [ ] `render.yaml`: variabile `JobDiscovery__ScheduleKey` con `sync: false`.
- [ ] Aggiornare `docs/JOB-DISCOVERY-SETUP.md`.

## Configurazione (a mano)

| Dove | Nome | Valore |
|---|---|---|
| Render, servizio API | `JobDiscovery__ScheduleKey` | Una chiave casuale lunga |
| GitHub, Actions secrets | `JOB_SCAN_KEY` | La stessa chiave |
| GitHub, Actions variables | `JOB_SCAN_URL` | Indirizzo dell'API |

La chiave non va mai scritta nel repository.

## Test

- Senza chiave, o con chiave errata: la ricerca non parte.
- Chiave non configurata: 404.
- Chiave corretta: la ricerca parte e compare nello storico.
- Seconda chiamata durante una ricerca in corso: saltata.

## Fatto quando

Per 48 ore compaiono nello storico circa 16 ricerche, senza clic e senza annunci duplicati nella stessa fonte.

## Fuori da questa versione

Competenze, statistiche, più pagine per fonte, notifiche.

## Limiti noti

- GitHub può avviare il cron con qualche minuto di ritardo.
- GitHub sospende le pianificazioni nei repository pubblici senza attività da 60 giorni.
- Jobicy non va interrogata più di una volta l'ora (già gestito).
- Rimuovere una fonte cancella i suoi annunci: per conservare i dati conviene disattivarla.

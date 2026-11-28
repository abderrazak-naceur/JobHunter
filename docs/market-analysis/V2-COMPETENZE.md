# V2: competenze più richieste

Richiede: [V1](V1-RACCOLTA.md).

## Mockup

Numeri e aziende sono inventati.

![Mockup](mockups/v2-competenze.png)

## La cosa che fa

Risponde a "Cosa stanno cercando?" con una classifica delle competenze presenti negli annunci.

## Attività

### Riconoscimento

- [ ] Catalogo di circa 80 tecnologie in un file versionato: nome, categoria, sinonimi (".NET Core" e "dotnet" contano come .NET).
- [ ] Riconoscimento a parole intere, senza falsi positivi ("Java" non va trovato in "JavaScript"; attenzione a "C#", "C++", ".NET" e a parole comuni come "Go").
- [ ] Nuova tabella `JobListingSkills` (annuncio, competenza), con migrazione.
- [ ] Estrazione a ogni raccolta e ricalcolo per gli annunci già salvati.

### Qualità dei dati

- [ ] Analizzare solo gli annunci pertinenti ai ruoli scelti (le fonti generiche contengono anche lavori non informatici), riconoscendoli dal titolo.
- [ ] Duplicati tra fonti: stessa azienda, titolo e località (normalizzati) contano una volta sola.
- [ ] Segnare gli annunci con solo un estratto del testo (Adzuna, Jooble) ed escluderli dalle percentuali.

### API e pagina

- [ ] `GET /api/v1/market/skills?days=30`: competenza, categoria, numero di annunci, percentuale, totale del campione.
- [ ] Voce di menu "Analisi mercato" con:
  - filtro periodo (7, 30, 90 giorni);
  - classifica a barre, filtrabile per categoria;
  - numero di annunci analizzati, con avviso se sono meno di 30.
- [ ] Il calcolo avviene nel database, senza caricare tutti gli annunci in memoria.
- [ ] Anche l'elenco di Job Discovery passa a filtri e paginazione nel database (oggi carica tutto).

## Test

- Riconoscimento: sinonimi, simboli, falsi positivi.
- Duplicati contati una volta.
- Percentuali corrette su un insieme di annunci noto.
- Pagina: caricamento, nessun dato, errore, campione piccolo.

## Fatto quando

Su 50 annunci controllati a mano, almeno il 90% delle competenze riconosciute è corretto, e la pagina mostra la classifica con la dimensione del campione.

## Fuori da questa versione

Confronto con il profilo, grafici nel tempo, AI.

## Limiti noti

- Le descrizioni sono salvate fino a 8.000 caratteri.
- Il campione dipende dalle fonti: Arbeitnow e Jobicy coprono l'Europa (Jobicy il remoto); Adzuna e Jooble cercano con ruoli e località del profilo di ricerca.

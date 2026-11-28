# Analisi mercato del lavoro

Raccogliere in automatico gli annunci, salvarli e capire **cosa cercano le aziende, quanto il profilo è in linea e cosa manca**.

## Versioni

Ogni versione fa **una cosa sola**, è usabile da sola e si rilascia prima di iniziare la successiva.

| Versione | La cosa che fa | Cosa si vede alla fine | Stato |
|---|---|---|---|
| [V1](V1-RACCOLTA.md) | Raccoglie gli annunci da sola | Lo storico si riempie ogni 3 ore, senza clic | Da fare |
| [V2](V2-COMPETENZE.md) | Dice quali competenze sono più richieste | Pagina "Analisi mercato" con la classifica | Da fare |
| [V3](V3-PROFILO.md) | Confronta le richieste con il profilo | Competenze che ho e che mi mancano | Da fare |
| [V4](V4-ANDAMENTO.md) | Mostra l'andamento e le condizioni | Grafici nel tempo, modalità di lavoro, aziende | Da fare |

La V1 va attivata per prima: i dati si accumulano col tempo. La V4 ha senso dopo almeno 4 settimane di raccolta.

## Fattibilità

| Elemento dei mockup | Fattibilità | Nota |
|---|---|---|
| Raccolta ogni 3 ore e storico | Alta | La ricerca e lo storico esistono già |
| Classifica delle competenze | Alta | Dipende dalla qualità del catalogo |
| Ho / mi manca, elenco annunci | Alta | Le competenze del portfolio sono già nel database |
| Andamento settimanale | Alta, ma serve tempo | Almeno 4 settimane di dati |
| Modalità di lavoro e aziende | Media | La modalità è spesso dedotta dal testo o assente |
| Filtro per Paese | Media | La località è testo libero |
| Seniority | Media | Ricavata dal titolo |
| RAL | Bassa | Indicata da pochi annunci e in formati diversi |
| Volume dei dati | Da misurare | Si conosce solo dopo qualche giorno di V1 |

## Cosa resta fuori

- Lettura di LinkedIn o di altri siti che vietano l'accesso automatico.
- Candidature inviate in automatico.

## Più avanti (non pianificato)

- Riepilogo settimanale e notifiche.
- AI per distinguere requisiti obbligatori e preferenziali.
- Annunci aggiunti a mano incollando il testo.
- Esportazione CSV.
- Punteggio di Job Discovery basato sulle competenze riconosciute.

## Decisioni da prendere

| Decisione | Proposta | Serve per |
|---|---|---|
| Frequenza della raccolta | Ogni 3 ore | V1 |
| Database in uso, piano e spazio | Da verificare (un piano gratuito può avere una scadenza) | V1 |
| Chiavi Adzuna e Jooble | Richiederle: senza, i dati sull'Italia sono scarsi | V1 |
| Ruoli da analizzare | .NET e Full Stack | V2 |

## Regole di lavoro

- Un branch per versione (`feat/market-v1`, `feat/market-v2`, ...).
- Test backend e frontend verdi prima del merge in `main`.
- Il merge in `main` pubblica su Render.

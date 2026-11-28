# V4: andamento e condizioni

Richiede: [V3](V3-PROFILO.md) e almeno 4 settimane di raccolta.

## Mockup

Numeri e aziende sono inventati.

![Mockup](mockups/v4-andamento.png)

## La cosa che fa

Mostra come cambia il mercato e quali condizioni offre.

## Attività

- [ ] `GET /api/v1/market/trends?weeks=12`: percentuale settimanale delle competenze principali, in base alla data di prima rilevazione.
- [ ] `GET /api/v1/market/conditions?days=30`:
  - modalità di lavoro (remoto, ibrido, sede, non indicata);
  - seniority ricavata dal titolo;
  - 10 aziende con più annunci;
  - RAL, solo dove indicata, con il numero di annunci su cui si basa.
- [ ] Filtri per fonte e Paese.
- [ ] Nella pagina "Analisi mercato": scheda "Andamento" e scheda "Condizioni".
- [ ] Pulizia: dopo 90 giorni cancellare le descrizioni, conservando annunci e competenze.

## Test

- Settimane senza dati mostrate come vuote, non come zero richieste.
- RAL non indicata esclusa dalle medie.
- La pulizia non cambia le statistiche.

## Fatto quando

Si vede l'andamento delle prime 10 competenze su almeno 4 settimane, e ogni grafico dichiara il campione.

## Fuori da questa versione

Previsioni e notifiche.

## Limiti noti

- Una variazione può dipendere da una fonte aggiunta o non funzionante, non dal mercato: segnalare le settimane con errori di raccolta.
- Un annuncio non più rilevato non è per forza chiuso, perché alcune fonti mostrano solo i più recenti.

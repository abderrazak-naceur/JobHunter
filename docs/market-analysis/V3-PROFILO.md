# V3: confronto con il mio profilo

Richiede: [V2](V2-COMPETENZE.md).

## Mockup

Numeri e aziende sono inventati.

![Mockup](mockups/v3-profilo.png)

## La cosa che fa

Risponde a "Sono in linea, e cosa mi manca?".

## Attività

- [ ] Leggere le competenze dal portfolio salvato (gruppi di competenze dell'admin) e collegarle al catalogo tramite i sinonimi.
- [ ] Elencare le voci del portfolio non presenti nel catalogo, per completarlo.
- [ ] `GET /api/v1/market/gap?days=30`:
  - competenze richieste che ho;
  - competenze richieste che mi mancano, in ordine di frequenza;
  - per ognuna di quelle mancanti, in quanti annunci compare insieme ad almeno 3 competenze che ho già (le più utili da studiare).
- [ ] Nella pagina "Analisi mercato": tabella "Ho / Mi manca" e le 5 competenze da studiare.
- [ ] Clic su una competenza: elenco degli annunci che la richiedono, con link all'originale.

## Test

- Sinonimi del portfolio riconosciuti.
- Una competenza aggiunta al portfolio passa da "mi manca" a "ho".
- Portfolio senza competenze: messaggio chiaro.

## Fatto quando

La tabella corrisponde alle competenze del portfolio, controllate una per una, e ogni numero è verificabile aprendo gli annunci.

## Fuori da questa versione

Livello di esperienza per competenza, consigli generati dall'AI.

## Limiti noti

- "Non presente nel portfolio" non significa "non la conosco": la tabella è affidabile quanto il portfolio è aggiornato.
- Non si distingue tra requisito obbligatorio e preferenziale.
- Nessun dato del profilo viene inviato a servizi esterni.

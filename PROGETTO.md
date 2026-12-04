# Fine mese – Riepilogo progetto (v1.0.0)

**Scopo:** PWA per iPhone con cui Daniel e Noemi segnano entrate e spese mensili e vedono quanto resta a fine mese, avendo un mutuo.

**Indirizzo:** https://forrom58.github.io/fine-mese/ (repository GitHub `Forrom58/fine-mese`)
**Database:** Firebase Firestore (progetto `fine-mese`, piano gratuito), accesso anonimo.

## Pagine (schede in basso)
- **Casa**: spese fisse di casa (mutuo, condominio, utenze…) + altre spese di casa. Riepilogo: totale casa, quota a testa (metà), entrate di tutti e due, quanto rimane a Dani, a Noemi e in totale.
- **Dani** / **Noemi**: entrate (stipendio, ogni mese), spese fisse personali, altre spese. Riepilogo: entrate − metà spese casa − spese fisse − altre spese = **rimane a fine mese** (verde/rosso).
- Mese scelto in alto con le frecce ‹ ›.

## Regole dei dati
- Spesa **fissa**: vale da `daMese` fino a `aMese` (vuoto = sempre). Si ripete da sola ogni mese.
  - Modifica di una fissa iniziata prima: scelta "da questo mese in poi" (chiude la vecchia al mese prima e ne crea una nuova) o "anche nei mesi passati".
  - Eliminazione: "da questo mese in poi" oppure "anche dai mesi passati".
- **Entrata**: vale solo nel suo mese (`mese`).
- **Altra spesa**: ha una data; può essere segnata "solo prevista" (contata nei totali, indicata a parte nel riepilogo).
- Spese di casa sempre divise a metà.
- Dati in Firestore: `famiglie/{codice famiglia}/voci/{id}` con campi `pagina` (casa/dani/noemi), `tipo` (entrata/fissa/variabile), `descrizione`, `categoria`, `importo`, `data`, `mese`, `daMese`, `aMese`, `prevista`.
- **Codice famiglia** (min. 12 caratteri, testo visibile): stesso codice sui due telefoni. Salvato nel telefono (localStorage). "Cambia codice" in fondo alla pagina Casa.
- Funziona anche senza rete: i dati vengono inviati quando torna la connessione.

## Categorie
- Casa: Mutuo, Condominio, Luce, Gas, Acqua, TARI, Internet, Assicurazione casa, Spesa alimentare, Arredamento, Manutenzione, Altro
- Personali: Auto e trasporti, Telefono, Abbonamenti, Abbigliamento, Salute, Svago, Regali, Altro
- Entrate: Stipendio, Tredicesima, Rimborso, Altro

## Grafica
Colori normali e chiari (è per Daniel e Noemi), blu-verde `#1f6f8b`, niente giallo. Caratteri di grandezza normale. Icona piccola a sinistra del nome nell'intestazione, versione in alto a destra.
Icona: calendario bianco con € su fondo blu-verde, fascia in basso `#14495c` con scritta FINE MESE; versione maskable a parte.

## File
app.js (logica), apple-touch-icon.png, firebase-config.js (dati Firebase), firestore.rules (regole da incollare in Firebase), GUIDA.md, icon-192.png, icon-512.png, icon-64.png, icon-maskable-512.png, index.html, manifest.json, PROGETTO.md, style.css, sw.js (funzionamento offline; nome cache con la versione).

**Ad ogni aggiornamento:** cambiare la versione in `app.js` (VERSIONE) e in `sw.js` (CACHE).

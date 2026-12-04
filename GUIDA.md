# Fine mese – Guida all'installazione

## 1. Firebase (database gratuito, da fare una volta sola)
1. Andare su https://console.firebase.google.com ed entrare con l'account Google.
2. **Crea un progetto**, chiamarlo `fine-mese`. Google Analytics: **disattivato**. Poi **Crea**.
3. Nel menu a sinistra: **Authentication** → **Inizia** → scheda **Metodo di accesso** → **Anonimo** → **Attiva** → **Salva**.
4. Sempre in Authentication → **Impostazioni** → **Domini autorizzati** → **Aggiungi dominio**: `forrom58.github.io`.
5. Menu a sinistra: **Firestore Database** → **Crea database** → posizione in Europa (es. `europe-west8`, Milano) → **modalità produzione** → **Crea**.
6. In Firestore, scheda **Regole**: cancellare tutto, incollare il contenuto del file `firestore.rules` → **Pubblica**.
7. Ingranaggio in alto a sinistra → **Impostazioni progetto** → in fondo, **Le tue app** → icona **Web `</>`** → nome `Fine mese` → **Registra app**.
8. Compare un riquadro `firebaseConfig` con 6 valori (apiKey, authDomain…). Copiarlo e mandarlo a Claude, che lo inserisce in `firebase-config.js`.

Il piano gratuito (Spark) basta e avanza: non serve la carta di credito.

## 2. GitHub
1. Creare la repository `fine-mese` (pubblica).
2. Caricare tutti i file della cartella.
3. **Settings** → **Pages** → Branch `main`, cartella `/ (root)` → **Save**.
4. Indirizzo dell'app: https://forrom58.github.io/fine-mese/

## 3. Sugli iPhone di Daniel e Noemi
1. Aprire il link con **Safari** → tasto **Condividi** → **Aggiungi alla schermata Home**.
2. Primo telefono: premere **Genera codice** → **Entra**. Copiare il codice e mandarlo all'altro con WhatsApp.
3. Secondo telefono: incollare lo stesso codice → **Entra**.
4. Il codice va conservato: chi lo conosce vede i dati.

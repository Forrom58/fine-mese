import config from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const VERSIONE = "1.1.1";
document.getElementById("versione").textContent = "v" + VERSIONE;

// ---------- Categorie ----------
const CAT = {
  casa: ["Mutuo", "Condominio", "Luce", "Gas", "Acqua", "TARI", "Internet", "Assicurazione casa",
         "Spesa alimentare", "Arredamento", "Manutenzione", "Altro"],
  persona: ["Auto e trasporti", "Pranzi e bar", "Telefono", "Abbonamenti", "Abbigliamento", "Salute", "Svago",
            "Regali", "Altro"],
  entrata: ["Stipendio", "Tredicesima", "Rimborso", "Altro"],
  risparmioCasa: ["Fondo cassa", "Conto deposito", "Fondi / PAC", "BTP e titoli", "Altro"],
  risparmio: ["Conto deposito", "Fondo emergenze", "Fondi / PAC", "BTP e titoli", "Pensione integrativa", "Altro"]
};
const NOMI = { casa: "Casa", dani: "Dani", noemi: "Noemi" };

// ---------- Stato ----------
const stato = {
  codice: localStorage.getItem("fm-codice") || "",
  pagina: localStorage.getItem("fm-pagina") || "casa",
  mese: meseOggi(),
  voci: [],
  stop: null
};

// ---------- Utilità ----------
function meseOggi() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); }
function spostaMese(m, n) {
  let [a, me] = m.split("-").map(Number);
  me += n; while (me < 1) { me += 12; a--; } while (me > 12) { me -= 12; a++; }
  return a + "-" + String(me).padStart(2, "0");
}
function nomeMese(m) {
  const [a, me] = m.split("-").map(Number);
  return new Date(a, me - 1, 1).toLocaleDateString("it-IT", { month: "long", year: "numeric" });
}
const fEuro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const euro = n => fEuro.format(n || 0);
const piu = n => "+ " + euro(n);
const positivo = tipo => tipo === "entrata" || tipo === "risparmio";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function leggiImporto(t) {
  let s = String(t).replace(/\s|€/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");   // 1.250,50
  const n = parseFloat(s);                                             // oppure 12.50
  return isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}
function dataBreve(d) { const [, m, g] = d.split("-"); return g + "/" + m; }

// Voce che si ripete ogni mese (spesa fissa o risparmio ricorrente)
const ricorre = v => v.tipo === "fissa" || (v.tipo === "risparmio" && v.ricorrente);
// Una voce vale nel mese m?
function attiva(v, m) {
  if (ricorre(v)) return v.daMese <= m && (!v.aMese || m <= v.aMese);
  return v.mese === m;
}
function mesiTra(a, b) { const [y1, m1] = a.split("-").map(Number), [y2, m2] = b.split("-").map(Number); return (y2 - y1) * 12 + (m2 - m1); }
// Risparmi accumulati dall'inizio fino al mese m compreso
function accumulato(pagina, m) {
  return stato.voci.filter(v => v.pagina === pagina && v.tipo === "risparmio").reduce((t, v) => {
    if (!ricorre(v)) return t + (v.mese <= m ? v.importo : 0);
    if (v.daMese > m) return t;
    const fine = v.aMese && v.aMese < m ? v.aMese : m;
    return t + v.importo * (mesiTra(v.daMese, fine) + 1);
  }, 0);
}
const voci = (pagina, tipo, m) =>
  stato.voci.filter(v => v.pagina === pagina && v.tipo === tipo && attiva(v, m))
    .sort((a, b) => (a.data || "").localeCompare(b.data || "") || a.descrizione.localeCompare(b.descrizione));
const somma = l => l.reduce((t, v) => t + (v.importo || 0), 0);

// ---------- Firebase ----------
let db = null;
function avviaFirebase() {
  const app = initializeApp(config);
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  const auth = getAuth(app);
  onAuthStateChanged(auth, u => { if (u) collegaDati(); });
  signInAnonymously(auth).catch(e => mostraStato("Errore di accesso a Firebase: " + e.code, true));
}
const coll = () => collection(db, "famiglie", stato.codice, "voci");

function collegaDati() {
  if (!stato.codice) return;
  if (stato.stop) stato.stop();
  stato.stop = onSnapshot(coll(), { includeMetadataChanges: true }, snap => {
    stato.voci = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    mostraStato(snap.metadata.hasPendingWrites || snap.metadata.fromCache ? "Non collegato: i dati verranno inviati appena c'è rete." : "");
    disegna();
  }, e => mostraStato("Errore database: " + e.code, true));
}
async function salvaNuova(d) { d.creato = serverTimestamp(); await addDoc(coll(), d); }
async function aggiorna(id, d) { await updateDoc(doc(coll(), id), d); }
async function elimina(id) { await deleteDoc(doc(coll(), id)); }

function mostraStato(t, err) {
  const el = document.getElementById("stato");
  el.textContent = t; el.className = "stato" + (err ? " errore" : "");
}

// ---------- Disegno pagine ----------
function sezione(titolo, lista, pagina, tipo) {
  const righe = lista.length ? lista.map(v => `
    <div class="voce${v.prevista ? " prevista" : ""}" data-id="${v.id}">
      <div><div class="desc">${esc(v.descrizione)}</div>
        <div class="info">${esc(v.categoria)}${v.data ? " · " + dataBreve(v.data) : ""}${ricorre(v) ? " · ogni mese" : ""}</div></div>
      <div class="imp${positivo(v.tipo) ? " positivo" : ""}">${positivo(v.tipo) ? piu(v.importo) : euro(v.importo)}</div>
    </div>`).join("") : `<div class="vuoto">Nessuna voce</div>`;
  return `<div class="card">
    <div class="card-testa"><h3>${titolo}</h3><span class="tot${positivo(tipo) ? " positivo" : ""}">${positivo(tipo) ? piu(somma(lista)) : euro(somma(lista))}</span></div>
    ${righe}
    <button class="aggiungi" data-pagina="${pagina}" data-tipo="${tipo}">+ Aggiungi</button>
  </div>`;
}
const riga = (t, n, cls = "") => `<div class="r ${cls}"><span>${t}</span><span>${n}</span></div>`;
const segno = n => n >= 0 ? "positivo" : "negativo";

function disegna() {
  const m = stato.mese, p = stato.pagina;
  document.getElementById("titolo-mese").textContent = nomeMese(m);
  document.querySelectorAll(".scheda").forEach(b => b.classList.toggle("attiva", b.dataset.pagina === p));

  const casaFisse = voci("casa", "fissa", m), casaAltre = voci("casa", "variabile", m);
  const casaRisp = voci("casa", "risparmio", m);
  const totCasa = somma(casaFisse) + somma(casaAltre), meta = totCasa / 2;
  const metaRisp = somma(casaRisp) / 2;
  const persona = id => {
    const e = somma(voci(id, "entrata", m)), f = somma(voci(id, "fissa", m)), a = somma(voci(id, "variabile", m));
    const r = somma(voci(id, "risparmio", m));
    const disp = e - meta - f - a;
    return { e, f, a, r, disp, resta: disp - r - metaRisp };
  };
  const previste = stato.voci.filter(v => v.tipo === "variabile" && v.prevista && attiva(v, m) && (p === "casa" ? true : v.pagina === p));

  let h = "";
  if (p === "casa") {
    const d = persona("dani"), n = persona("noemi");
    h += sezione("Spese fisse di casa", casaFisse, "casa", "fissa");
    h += sezione("Altre spese di casa", casaAltre, "casa", "variabile");
    h += sezione("Risparmi in comune", casaRisp, "casa", "risparmio");
    const resta = d.resta + n.resta;
    h += `<div class="card riepilogo"><h3>Riepilogo del mese</h3>
      ${riga("Totale spese di casa", euro(totCasa))}
      ${riga("Quota a testa (metà)", euro(meta))}
      ${riga("Entrate Dani + Noemi", euro(d.e + n.e))}
      ${riga("Spese personali di tutti e due", euro(d.f + d.a + n.f + n.a))}
      ${riga("Risparmi in comune del mese", `<span class="positivo">${piu(somma(casaRisp))}</span>`)}
      ${riga("Quota risparmi a testa (metà)", `<span class="positivo">${piu(metaRisp)}</span>`)}
      ${riga("Rimane libero a Dani", `<span class="${segno(d.resta)}">${euro(d.resta)}</span>`)}
      ${riga("Rimane libero a Noemi", `<span class="${segno(n.resta)}">${euro(n.resta)}</span>`)}
      ${riga("Rimane libero in totale", `<span class="${segno(resta)}">${euro(resta)}</span>`, "totale")}
      ${riga("Fondo cassa accumulato finora", `<span class="positivo">${piu(accumulato("casa", m))}</span>`, "piccolo-r")}
      ${previste.length ? `<div class="piccolo">Di cui spese previste (non ancora fatte): ${euro(somma(previste))}</div>` : ""}
    </div>
    <button class="esci" id="esci">Cambia codice famiglia</button>`;
  } else {
    const x = persona(p);
    h += sezione("Entrate", voci(p, "entrata", m), p, "entrata");
    h += sezione("Spese fisse", voci(p, "fissa", m), p, "fissa");
    h += sezione("Altre spese", voci(p, "variabile", m), p, "variabile");
    h += sezione("Risparmi e investimenti", voci(p, "risparmio", m), p, "risparmio");
    h += `<div class="card riepilogo"><h3>Riepilogo di ${NOMI[p]}</h3>
      ${riga("Entrate", `<span class="positivo">${piu(x.e)}</span>`)}
      ${riga("Metà spese di casa", "− " + euro(meta))}
      ${riga("Spese fisse", "− " + euro(x.f))}
      ${riga("Altre spese", "− " + euro(x.a))}
      ${riga("Disponibile dopo le spese", `<span class="${segno(x.disp)}">${euro(x.disp)}</span>`, "parziale")}
      ${riga("Risparmi e investimenti", `<span class="positivo">${piu(x.r)}</span>`)}
      ${riga("Metà risparmi in comune", `<span class="positivo">${piu(metaRisp)}</span>`)}
      ${riga("Rimane libero a fine mese", `<span class="${segno(x.resta)}">${euro(x.resta)}</span>`, "totale")}
      ${riga("Risparmi personali accumulati finora", `<span class="positivo">${piu(accumulato(p, m))}</span>`, "piccolo-r")}
      ${previste.length ? `<div class="piccolo">Di cui spese previste (non ancora fatte): ${euro(somma(previste))}</div>` : ""}
    </div>`;
  }
  const c = document.getElementById("contenuto");
  c.innerHTML = h;
  c.querySelectorAll(".aggiungi").forEach(b => b.onclick = () => apriModulo(null, b.dataset.pagina, b.dataset.tipo));
  c.querySelectorAll(".voce").forEach(r => r.onclick = () => {
    const v = stato.voci.find(x => x.id === r.dataset.id);
    if (v) apriModulo(v, v.pagina, v.tipo);
  });
  const e = document.getElementById("esci");
  if (e) e.onclick = () => chiedi("Cambiare codice?", "Uscirete da questi dati. Potrete rientrare scrivendo di nuovo lo stesso codice.",
    [["Annulla", "secondario"], ["Cambia codice", "pericolo", () => { localStorage.removeItem("fm-codice"); location.reload(); }]]);
}

// ---------- Finestre ----------
const fin = document.getElementById("finestra");
function chiudi() { fin.classList.add("nascosto"); }
fin.addEventListener("click", e => { if (e.target === fin) chiudi(); });

function chiedi(titolo, testo, tasti) {
  document.getElementById("fin-titolo").textContent = titolo;
  document.getElementById("fin-corpo").innerHTML = testo ? `<p>${esc(testo)}</p>` : "";
  impostaTasti(tasti);
  fin.classList.remove("nascosto");
}
function impostaTasti(tasti) {
  const box = document.getElementById("fin-tasti");
  box.innerHTML = "";
  tasti.forEach(([t, cls, fn]) => {
    const b = document.createElement("button");
    b.className = "tasto " + (cls || ""); b.textContent = t;
    b.onclick = async () => {
      if (!fn) return chiudi();
      try { const r = await fn(); if (r !== false) chiudi(); }
      catch (err) { mostraStato("Errore nel salvataggio: " + (err.code || err.message), true); chiudi(); }
    };
    box.appendChild(b);
  });
}

function apriModulo(v, pagina, tipo) {
  const m = stato.mese;
  const titoli = { entrata: "Entrata", fissa: "Spesa fissa", variabile: "Spesa", risparmio: "Risparmio" };
  const cats = tipo === "entrata" ? CAT.entrata
    : tipo === "risparmio" ? (pagina === "casa" ? CAT.risparmioCasa : CAT.risparmio)
    : pagina === "casa" ? CAT.casa : CAT.persona;
  const oggi = new Date().toISOString().slice(0, 10);
  const dataDef = v?.data || (oggi.slice(0, 7) === m ? oggi : m + "-01");
  document.getElementById("fin-titolo").textContent = (v ? "Modifica " : "Nuova ") + titoli[tipo].toLowerCase() + " · " + NOMI[pagina];
  document.getElementById("fin-corpo").innerHTML = `
    <label>Descrizione</label>
    <input id="f-desc" type="text" value="${esc(v?.descrizione || "")}" placeholder="es. ${tipo === "entrata" ? "Stipendio" : tipo === "fissa" ? "Rata mutuo" : tipo === "risparmio" ? (pagina === "casa" ? "Fondo cassa" : "Conto deposito") : "Spesa supermercato"}">
    <label>Categoria</label>
    <select id="f-cat">${cats.map(c => `<option${(v?.categoria || cats[0]) === c ? " selected" : ""}>${c}</option>`).join("")}</select>
    <label>Importo (€)</label>
    <input id="f-imp" type="text" inputmode="decimal" value="${v ? String(v.importo).replace(".", ",") : ""}" placeholder="0,00">
    ${tipo === "variabile" ? `
      <label>Data</label><input id="f-data" type="date" value="${dataDef}">
      <div class="spunta"><input id="f-prev" type="checkbox"${v?.prevista ? " checked" : ""}><label for="f-prev">Solo prevista (non ancora fatta)</label></div>` : ""}
    ${tipo === "fissa" ? `<label>Ogni mese a partire da</label><input id="f-da" type="month" value="${v?.daMese || m}">` : ""}
    ${tipo === "risparmio" ? `
      <div class="spunta"><input id="f-ric" type="checkbox"${v?.ricorrente ? " checked" : ""}><label for="f-ric">Ogni mese</label></div>
      <div id="f-blocco-ric"><label>Ogni mese a partire da</label><input id="f-da" type="month" value="${v?.daMese || m}"></div>
      <div id="f-blocco-data"><label>Data</label><input id="f-data" type="date" value="${dataDef}"></div>` : ""}
    <p id="f-err" class="errore"></p>`;

  const leggi = () => {
    const d = {
      descrizione: document.getElementById("f-desc").value.trim() || document.getElementById("f-cat").value,
      categoria: document.getElementById("f-cat").value,
      importo: leggiImporto(document.getElementById("f-imp").value),
      pagina, tipo
    };
    if (!(d.importo > 0)) { document.getElementById("f-err").textContent = "Scrivete un importo valido."; return null; }
    if (tipo === "variabile") {
      d.data = document.getElementById("f-data").value || dataDef;
      d.mese = d.data.slice(0, 7);
      d.prevista = document.getElementById("f-prev").checked;
    } else if (tipo === "fissa") {
      d.daMese = document.getElementById("f-da").value || m;
    } else if (tipo === "risparmio") {
      d.ricorrente = document.getElementById("f-ric").checked;
      if (d.ricorrente) { d.daMese = document.getElementById("f-da").value || m; d.mese = null; d.data = null; }
      else { d.data = document.getElementById("f-data").value || dataDef; d.mese = d.data.slice(0, 7); d.daMese = null; d.aMese = null; }
    } else {
      d.mese = v?.mese || m;
    }
    return d;
  };

  const tasti = [["Annulla", "secondario"]];
  if (v) tasti.push(["Elimina", "pericolo", () => { eliminaVoce(v); return false; }]);
  tasti.push(["Salva", "", async () => {
    const d = leggi(); if (!d) return false;
    if (!v) { await salvaNuova(ricorre(d) ? { ...d, aMese: null } : d); return; }
    if (ricorre(v) && ricorre(d) && v.daMese < m && d.daMese === v.daMese) {
      // Modifica di una spesa fissa già in corso: da quando vale?
      chiedi("Da quando vale la modifica?", "", [
        ["Solo da " + nomeMese(m) + " in poi", "", async () => {
          await aggiorna(v.id, { aMese: spostaMese(m, -1) });
          await salvaNuova({ ...d, daMese: m, aMese: v.aMese || null });
        }],
        ["Anche nei mesi passati", "secondario", () => aggiorna(v.id, d)]
      ]);
      return false;
    }
    await aggiorna(v.id, d);
  }]);
  impostaTasti(tasti);
  fin.classList.remove("nascosto");
  const ric = document.getElementById("f-ric");
  if (ric) {
    const agg = () => {
      document.getElementById("f-blocco-ric").classList.toggle("nascosto", !ric.checked);
      document.getElementById("f-blocco-data").classList.toggle("nascosto", ric.checked);
    };
    ric.onchange = agg; agg();
  }
  if (!v) setTimeout(() => document.getElementById("f-desc").focus(), 50);
}

function eliminaVoce(v) {
  const m = stato.mese;
  if (ricorre(v) && v.daMese < m) {
    chiedi(v.tipo === "fissa" ? "Eliminare la spesa fissa?" : "Eliminare il risparmio mensile?", v.descrizione, [
      ["Annulla", "secondario"],
      ["Da " + nomeMese(m) + " in poi", "pericolo", () => aggiorna(v.id, { aMese: spostaMese(m, -1) })],
      ["Anche dai mesi passati", "pericolo", () => elimina(v.id)]
    ]);
  } else {
    chiedi("Eliminare questa voce?", v.descrizione + " · " + euro(v.importo), [
      ["Annulla", "secondario"], ["Elimina", "pericolo", () => elimina(v.id)]
    ]);
  }
}

// ---------- Accesso ----------
function mostraAccesso() {
  document.getElementById("accesso").classList.remove("nascosto");
  const inp = document.getElementById("codice");
  document.getElementById("genera").onclick = () => {
    const a = crypto.getRandomValues(new Uint32Array(3));
    inp.value = "finemese-" + Array.from(a, n => n.toString(36)).join("-");
  };
  document.getElementById("entra").onclick = () => {
    const c = inp.value.trim();
    if (c.length < 12) { document.getElementById("errore-accesso").textContent = "Il codice deve avere almeno 12 caratteri."; return; }
    if (/[\/]/.test(c)) { document.getElementById("errore-accesso").textContent = "Il codice non può contenere la barra /."; return; }
    localStorage.setItem("fm-codice", c);
    stato.codice = c;
    document.getElementById("accesso").classList.add("nascosto");
    mostraApp();
  };
}
function mostraApp() {
  document.getElementById("app").classList.remove("nascosto");
  document.getElementById("schede").classList.remove("nascosto");
  disegna();
  collegaDati();
}

document.getElementById("mese-prec").onclick = () => { stato.mese = spostaMese(stato.mese, -1); disegna(); };
document.getElementById("mese-succ").onclick = () => { stato.mese = spostaMese(stato.mese, 1); disegna(); };
document.querySelectorAll(".scheda").forEach(b => b.onclick = () => {
  stato.pagina = b.dataset.pagina; localStorage.setItem("fm-pagina", stato.pagina); disegna(); window.scrollTo(0, 0);
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

if (config.apiKey === "INCOLLA_QUI") {
  document.getElementById("accesso").classList.remove("nascosto");
  document.getElementById("accesso").innerHTML = `<div class="card"><h2>Configurazione mancante</h2><p>Manca la configurazione di Firebase nel file firebase-config.js.</p></div>`;
} else {
  avviaFirebase();
  if (stato.codice) mostraApp(); else mostraAccesso();
}

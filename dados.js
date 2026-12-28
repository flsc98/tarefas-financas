// Onde os dados ficam: Firestore, com login do Google e cópia offline no aparelho.
// O resto do app só conhece abreBanco(), que devolve:
//   doc(caminho).set / update / delete   e   collection(nome).limit(n).onSnapshot(ok, erro)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
  collection, doc, getDocs, onSnapshot, setDoc, deleteDoc, writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const COLECOES = ["compras", "tarefas", "config"];
const $ = i => document.getElementById(i);
const ehObj = v => v && typeof v === "object" && !Array.isArray(v);
const configurado = !Object.values(firebaseConfig).some(v => String(v).includes("COLE_AQUI"));

/* ---------- tela de entrada ---------- */
const porta = document.createElement("div");
porta.id = "porta";
porta.innerHTML = '<div><h1>Tarefas e finanças</h1><p id="pmsg">Abrindo…</p><button class="pri" id="entrar" hidden>Entrar com Google</button><button class="link" id="trocar" hidden>Usar outra conta</button></div>';
document.body.append(porta);
const tela = (msg, entrar, trocar) => {
  porta.hidden = false;
  $("pmsg").textContent = msg; $("entrar").hidden = !entrar; $("trocar").hidden = !trocar;
};

let db, auth;
if (configurado) {
  const app = initializeApp(firebaseConfig);
  db = initializeFirestore(app, {
    ignoreUndefinedProperties: true,
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
  auth = getAuth(app);
  // Testes locais: abra com ?emulador em localhost.
  if (location.hostname === "localhost" && location.search === "?emulador") {
    connectFirestoreEmulator(db, "localhost", 8080);
    connectAuthEmulator(auth, "http://localhost:9099", { disableWarnings: true });
    window.testeAuth = auth;
  }
}

/* ---------- gravação ---------- */
// Sem internet a gravação já vale no aparelho e sobe depois, então não fica esperando a resposta.
function envia(p) {
  p.catch(e => { console.error(e); avisa("Uma alteração não foi salva. Confira a internet e o login."); });
  return Promise.race([p, new Promise(r => setTimeout(r, 1500))]);
}
const banco = {
  doc: c => ({
    set: d => envia(setDoc(doc(db, c), d)),
    update: d => envia(setDoc(doc(db, c), d, { merge: true })),
    delete: () => envia(deleteDoc(doc(db, c)))
  }),
  collection: nome => ({
    limit: () => ({
      onSnapshot: (ok, erro) => onSnapshot(collection(db, nome), { includeMetadataChanges: true }, ok, e => {
        if (e.code === "permission-denied") tela(`A conta ${auth.currentUser?.email ?? ""} não tem acesso a este app.`, false, true);
        erro?.(e);
      })
    })
  })
};

window.abreBanco = () => new Promise(pronto => {
  if (!configurado) { tela("Falta ligar o app ao Firebase. O passo a passo está no LEIAME.md."); return; }
  getRedirectResult(auth).catch(() => {});
  onAuthStateChanged(auth, u => {
    if (!u) { tela("Entre com a sua conta do Google para ver seus dados.", true); return; }
    porta.hidden = true;
    $("conta").textContent = u.email;
    pronto(banco);
  });
});
$("entrar").onclick = async () => {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  try { await signInWithPopup(auth, p); }
  catch (e) {
    if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") return signInWithRedirect(auth, p);
    if (e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") $("pmsg").textContent = e.code === "auth/unauthorized-domain"
      ? "Este endereço ainda não está liberado no Firebase (Authentication → Configurações → Domínios autorizados)."
      : "Não consegui entrar. Tente de novo. (" + e.code + ")";
  }
};
const sai = async () => { await signOut(auth); location.reload(); };
$("trocar").onclick = sai;

/* ---------- conta e cópia de segurança ---------- */
const pe = document.createElement("div");
pe.className = "w hint"; pe.id = "pe";
pe.innerHTML = '<p>Conectado como <span id="conta"></span>. <button class="link" id="sair">Sair</button></p><p>Cópia de segurança: <button class="link" id="baixar">Baixar</button> &nbsp; <button class="link" id="abrir">Restaurar</button></p><input type="file" id="arq" accept=".json,application/json" hidden><p id="aviso" role="status"></p>';
document.querySelector("main").append(pe);
function avisa(t) { $("aviso").textContent = t; }
$("sair").onclick = sai;
const leTudo = async () => {
  const docs = {};
  for (const c of COLECOES) (await getDocs(collection(db, c))).forEach(d => { docs[c + "/" + d.id] = d.data(); });
  return docs;
};
$("baixar").onclick = async () => {
  try {
    const a = document.createElement("a"), h = new Date();
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ versao: 1, docs: await leTudo() })], { type: "application/json" }));
    a.download = `tarefas-financas-${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-${String(h.getDate()).padStart(2, "0")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  } catch (e) { console.error(e); avisa("Não consegui baixar a cópia. Tente de novo."); }
};
const valida = x => x?.versao === 1 && ehObj(x.docs) && Object.keys(x.docs).length > 0 && Object.keys(x.docs).length < 450 &&
  Object.entries(x.docs).every(([k, v]) => /^(compras|tarefas|config)\/[\w-]+$/.test(k) && ehObj(v));
$("abrir").onclick = () => $("arq").click();
$("arq").onchange = async () => {
  const f = $("arq").files[0]; $("arq").value = "";
  if (!f) return;
  let x; try { x = JSON.parse(await f.text()); } catch {}
  if (!valida(x)) return avisa("Este arquivo não é uma cópia do app. Nada mudou.");
  if (!navigator.onLine) return avisa("Para restaurar, conecte à internet. Nada mudou.");
  try {
    const atuais = Object.keys(await leTudo());
    if (atuais.length && !confirm("Trocar todos os dados do app pelos dados do arquivo?")) return;
    // Um lote só: ou troca tudo, ou não muda nada.
    const l = writeBatch(db);
    for (const k of atuais) if (!x.docs[k]) l.delete(doc(db, k));
    for (const [k, v] of Object.entries(x.docs)) l.set(doc(db, k), v);
    await l.commit();
    avisa("Cópia restaurada.");
  } catch (e) { console.error(e); avisa("Não consegui restaurar. Nada mudou."); }
};

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

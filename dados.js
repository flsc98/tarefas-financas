// Onde os dados ficam: Firestore, com login do Google e cópia offline no aparelho.
// O resto do app só conhece abreBanco(), que devolve:
//   doc(caminho).set / update / delete   e   collection(nome).limit(n).onSnapshot(ok, erro)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
  collection, doc, getDocs, getDocsFromServer, getDocFromServer, onSnapshot, setDoc, deleteDoc, writeBatch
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

/* ---------- onde ficam os dados de cada conta ---------- */
// O dono usa as coleções da raiz. A outra conta usa pessoas/{uid}/..., um espaço só dela.
// Quem decide é o banco (firestore.rules): o app pergunta ao servidor uma vez por aparelho e guarda a resposta.
// Nada aparece antes disso, para uma conta nunca ver a cópia offline da outra no mesmo aparelho.
let base = "";
const lugar = uid => "lugar:" + uid;
async function achaBase(uid) {
  const salvo = localStorage.getItem(lugar(uid));
  if (salvo !== null) return salvo;
  for (const b of ["", `pessoas/${uid}/`]) {
    try { await getDocFromServer(doc(db, b + "config/app")); }
    catch (e) { if (e.code === "permission-denied") continue; throw e; }
    localStorage.setItem(lugar(uid), b);
    return b;
  }
  return null;
}
const semAcesso = () => tela(`A conta ${auth.currentUser?.email ?? ""} não tem acesso a este app.`, false, true);

/* ---------- gravação ---------- */
// Sem internet a gravação já vale no aparelho e sobe depois, então não fica esperando a resposta.
function envia(p) {
  p.catch(e => { console.error(e); avisa("Uma alteração não foi salva. Confira a internet e o login."); });
  return Promise.race([p, new Promise(r => setTimeout(r, 1500))]);
}
const banco = {
  doc: c => ({
    set: d => envia(setDoc(doc(db, base + c), d)),
    update: d => envia(setDoc(doc(db, base + c), d, { merge: true })),
    delete: () => envia(deleteDoc(doc(db, base + c)))
  }),
  collection: nome => ({
    limit: () => ({
      onSnapshot: (ok, erro) => onSnapshot(collection(db, base + nome), { includeMetadataChanges: true }, ok, e => {
        if (e.code === "permission-denied") { localStorage.removeItem(lugar(auth.currentUser?.uid)); semAcesso(); }
        erro?.(e);
      })
    })
  })
};

window.abreBanco = () => new Promise(pronto => {
  if (!configurado) { tela("Falta ligar o app ao Firebase. O passo a passo está no LEIAME.md."); return; }
  getRedirectResult(auth).catch(() => {});
  onAuthStateChanged(auth, async u => {
    if (!u) { tela("Entre com a sua conta do Google para ver seus dados.", true); return; }
    tela("Abrindo…");
    let b;
    try { b = await achaBase(u.uid); }
    catch (e) {
      console.error(e);
      tela("Não consegui falar com o banco de dados. Confira a internet e abra o app de novo.", false, true);
      addEventListener("online", () => location.reload(), { once: true });
      return;
    }
    if (b === null) return semAcesso();
    base = b;
    banco.propria = !!b;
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

/* ---------- conta e cópia de segurança (página Ajustes) ---------- */
function avisa(t) { $("aviso").textContent = t; window.avisaApp?.(t); }
$("sair").onclick = sai;
const leTudo = async () => {
  const docs = {};
  for (const c of COLECOES) (await getDocs(collection(db, base + c))).forEach(d => { docs[c + "/" + d.id] = d.data(); });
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
// Arquivo só do trabalho (versao 2, tipo "trabalho"): entra junto com o que já existe. O que tem o mesmo id não é trocado.
const validaTrab = x => x?.versao === 2 && x.tipo === "trabalho" && ehObj(x.docs) && Object.keys(x.docs).length > 0 && Object.keys(x.docs).length < 450 &&
  Object.entries(x.docs).every(([k, v]) => /^config\/(trabalho|trab-\d{4}-\d{2})$/.test(k) && ehObj(v));
const falta = (novo, tem) => {
  const r = {};
  for (const [k, v] of Object.entries(novo)) {
    if (tem?.[k] === undefined) r[k] = v;
    else if (["dias", "custos", "pecas", "plano"].includes(k)) {
      const n = Object.entries(v).filter(([id]) => tem[k][id] === undefined);
      if (n.length) r[k] = Object.fromEntries(n);
    }
  }
  return r;
};
async function importaTrabalho(x) {
  if (!navigator.onLine) return avisa("Para importar, conecte à internet. Nada mudou.");
  try {
    const tem = {}; let n = 0;
    (await getDocsFromServer(collection(db, base + "config"))).forEach(d => { tem["config/" + d.id] = d.data(); });
    const l = writeBatch(db);
    for (const [k, v] of Object.entries(x.docs)) {
      const f = falta(v, tem[k]);
      if (Object.keys(f).length) { l.set(doc(db, base + k), f, { merge: true }); n++; }
    }
    if (!n) return avisa("Estes dados já estavam no app. Nada mudou.");
    await l.commit();
    avisa("Dados do trabalho importados.");
    location.hash = "#trabalho";
  } catch (e) { console.error(e); avisa("Não consegui importar. Nada mudou."); }
}
$("abrir").onclick = () => $("arq").click();
$("arq").onchange = async () => {
  const f = $("arq").files[0]; $("arq").value = "";
  if (!f) return;
  let x; try { x = JSON.parse(await f.text()); } catch {}
  if (validaTrab(x)) return importaTrabalho(x);
  if (!valida(x)) return avisa("Este arquivo não é uma cópia do app. Nada mudou.");
  if (!navigator.onLine) return avisa("Para restaurar, conecte à internet. Nada mudou.");
  try {
    const atuais = Object.keys(await leTudo());
    if (atuais.length && !confirm("Trocar todos os dados do app pelos dados do arquivo?")) return;
    // Um lote só: ou troca tudo, ou não muda nada.
    const l = writeBatch(db);
    for (const k of atuais) if (!x.docs[k]) l.delete(doc(db, base + k));
    for (const [k, v] of Object.entries(x.docs)) l.set(doc(db, base + k), v);
    await l.commit();
    avisa("Cópia restaurada.");
  } catch (e) { console.error(e); avisa("Não consegui restaurar. Nada mudou."); }
};

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

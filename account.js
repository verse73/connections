"use strict";
/* Accounts and saves, through the web addresses of Firebase Authentication and Cloud Firestore (no Firebase code is loaded).
   Each save is one record, users/<person>/saves/<id>: { s: verse, t: other verse (connections only), d: date }.
   Changes show at once and are kept in this browser until the server has them, so saving also works offline. */
const ACCOUNT = (() => {
  const on = !!(FIREBASE.apiKey && FIREBASE.projectId);
  const AUTH = "https://identitytoolkit.googleapis.com/v1/accounts:", TOKEN = "https://securetoken.googleapis.com/v1/token";
  const DOCS = `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents/users/`;
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  let me = on ? LS.get("bc2.account", null) : null;               // { uid, email, refresh }
  let items = LS.get("bc2.saved", []), wait = LS.get("bc2.unsent", []);
  let idToken = null, idUntil = 0, trouble = null, chain = Promise.resolve(), pulled = 0, heard = () => {};
  const idOf = x => x.t == null ? `v${x.s}` : `c${x.s}-${x.t}`;
  const keep = () => { LS.set("bc2.saved", items); LS.set("bc2.unsent", wait.length ? wait : null); };

  const SAY = {
    EMAIL_EXISTS: "That email already has an account. Sign in instead.", INVALID_EMAIL: "That doesn't look like an email address.", MISSING_EMAIL: "Enter your email address.",
    INVALID_LOGIN_CREDENTIALS: "The email or password isn't right.", INVALID_PASSWORD: "The email or password isn't right.", EMAIL_NOT_FOUND: "The email or password isn't right.",
    MISSING_PASSWORD: "Enter your password.", WEAK_PASSWORD: "Choose a longer password.", PASSWORD_DOES_NOT_MEET_REQUIREMENTS: "Choose a stronger password.", USER_DISABLED: "This account has been turned off.",
    TOO_MANY_ATTEMPTS_TRY_LATER: "Too many tries. Wait a few minutes, then try again.", RESET_PASSWORD_EXCEED_LIMIT: "Too many reset emails. Try again later.", QUOTA_EXCEEDED: "The site has reached its limit for today. Try again tomorrow.",
    OPERATION_NOT_ALLOWED: "Email sign-in isn't turned on in Firebase yet.", CONFIGURATION_NOT_FOUND: "Email sign-in isn't turned on in Firebase yet.", OFFLINE: "Can't reach the account service. Check your connection and try again.",
  };
  const fail = (code, status) => Object.assign(new Error(SAY[code] || (/API.key/i.test(code) ? "The Firebase key in config.js isn't right." : `Something went wrong (${code}). Try again.`)), { code, status });
  async function call(url, opt) {
    let r; try { r = await fetch(url, opt); } catch { throw fail("OFFLINE", 0); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const m = (Array.isArray(j) ? j[0] : j).error || {}; throw fail(String(m.message || r.status).split(" : ")[0].trim(), r.status); }
    return j;
  }
  const auth = (what, body) => call(`${AUTH}${what}?key=${encodeURIComponent(FIREBASE.apiKey)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const GONE = new Set(["TOKEN_EXPIRED", "USER_DISABLED", "USER_NOT_FOUND", "INVALID_REFRESH_TOKEN", "MISSING_REFRESH_TOKEN"]);
  async function token() {
    if (idToken && Date.now() < idUntil) return idToken;
    const who = me;
    try {
      const j = await call(`${TOKEN}?key=${encodeURIComponent(FIREBASE.apiKey)}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: who.refresh }) });
      if (me !== who) throw fail("OFFLINE", 0);
      idToken = j.id_token; idUntil = Date.now() + (+j.expires_in - 120) * 1000; me.refresh = j.refresh_token; LS.set("bc2.account", me); return idToken;
    } catch (e) { if (GONE.has(e.code) && me === who) { me = null; idToken = null; LS.set("bc2.account", null); heard(); } throw e; }   // signed out elsewhere: ask again, but lose nothing
  }
  const doc = async (path, opt = {}) => call(DOCS + path, { ...opt, headers: { Authorization: `Bearer ${await token()}`, ...(opt.body ? { "Content-Type": "application/json" } : {}) } });
  const int = f => f && f.integerValue != null ? +f.integerValue : null;
  async function remote() {
    const out = []; let page = "";
    do {
      const j = await doc(`${me.uid}/saves?pageSize=300${page && "&pageToken=" + encodeURIComponent(page)}`);
      for (const d of j.documents || []) { const s = int(d.fields.s), t = int(d.fields.t); if (s != null) out.push(t == null ? { s, d: int(d.fields.d) } : { s, t, d: int(d.fields.d) }); }
      page = j.nextPageToken || "";
    } while (page);
    return out;
  }
  async function send() {                                         // hand over waiting changes, oldest first
    while (me && wait.length) {
      const w = wait[0], x = w.x, path = `${me.uid}/saves/${idOf(x)}`;
      if (w.del) await doc(path, { method: "DELETE" });
      else await doc(path, { method: "PATCH", body: JSON.stringify({ fields: { s: { integerValue: String(x.s) }, ...(x.t == null ? {} : { t: { integerValue: String(x.t) } }), d: { integerValue: String(x.d) } } }) });
      const k = wait.indexOf(w); if (k >= 0) wait.splice(k, 1); keep(); if (!wait.length) heard();
    }
  }
  const byDate = (a, b) => b.d - a.d;
  async function pull() {
    const who = me, got = await remote(); if (me !== who) return;
    const map = new Map(got.map(x => [idOf(x), x])); wait.forEach(w => w.del ? map.delete(idOf(w.x)) : map.set(idOf(w.x), w.x));
    const next = [...map.values()].sort(byDate), changed = JSON.stringify(next) !== JSON.stringify(items);
    items = next; pulled = Date.now(); keep(); if (changed) heard();
  }
  const sync = full => (chain = chain.catch(() => {}).then(async () => { if (!me) return; try { await send(); if (me && full) await pull(); trouble = null; } catch (e) { trouble = e.code === "OFFLINE" ? null : e.message; throw e; } }));
  async function enter(j, email) {
    if (LS.get("bc2.owner", null) && LS.get("bc2.owner", null) !== j.localId) { items = []; wait = []; }      // someone else's saves, left when their session ran out
    else if (!LS.get("bc2.owner", null)) wait = items.map(x => ({ x }));                                     // saves made on this device before there was an account
    me = { uid: j.localId, email: j.email || email, refresh: j.refreshToken }; idToken = j.idToken; idUntil = Date.now() + (+j.expiresIn - 120) * 1000;
    LS.set("bc2.account", me); LS.set("bc2.owner", me.uid); keep(); heard();
    sync(true).catch(() => heard());
  }
  function leave() { me = null; idToken = null; items = []; wait = []; LS.set("bc2.account", null); LS.set("bc2.owner", null); keep(); heard(); }

  const api = {
    on, get email() { return me && me.email; }, get signedIn() { return !!me; }, get items() { return items; }, get waiting() { return wait.length; }, get trouble() { return trouble; },
    onchange(f) { heard = f; },
    has: x => items.some(y => idOf(y) === idOf(x)),
    toggle(x) {
      const id = idOf(x), i = items.findIndex(y => idOf(y) === id), old = i >= 0 ? items[i] : null;
      if (old) items.splice(i, 1); else { x = { ...x, d: Date.now() }; items.unshift(x); }
      if (on && LS.get("bc2.owner", null)) { wait = wait.filter(w => idOf(w.x) !== id || w === wait[0]); wait.push(old ? { x: old, del: true } : { x }); }
      keep(); if (on && me) sync(false).catch(() => heard());
      return !old;
    },
    async signUp(email, password) { await enter(await auth("signUp", { email, password, returnSecureToken: true }), email); },
    async signIn(email, password) { await enter(await auth("signInWithPassword", { email, password, returnSecureToken: true }), email); },
    async reset(email) { try { await auth("sendOobCode", { requestType: "PASSWORD_RESET", email }); } catch (e) { if (e.code !== "EMAIL_NOT_FOUND") throw e; } },
    async signOut(anyway) { if (!anyway) { await sync(false).catch(() => {}); if (wait.length) return false; } leave(); return true; },
    async remove(password) {                                       // every save first, then the account itself
      const j = await auth("signInWithPassword", { email: me.email, password, returnSecureToken: true });
      idToken = j.idToken; idUntil = Date.now() + (+j.expiresIn - 120) * 1000; me.refresh = j.refreshToken; wait = [];
      await chain.catch(() => {});
      for (const x of await remote()) await doc(`${me.uid}/saves/${idOf(x)}`, { method: "DELETE" });
      await auth("delete", { idToken }); leave();
    },
    start() {
      if (!on) return; sync(true).catch(() => {});
      window.addEventListener("online", () => sync(true).catch(() => {}));
      document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - pulled > 60000) sync(true).catch(() => {}); });
      window.addEventListener("storage", e => { if (e.key && !/^bc2\.(saved|unsent|account)$/.test(e.key)) return; const a = LS.get("bc2.account", null); if ((a && a.uid) !== (me && me.uid)) idToken = null; me = a; items = LS.get("bc2.saved", []); wait = LS.get("bc2.unsent", []); heard(); });
    },
  };
  return api;
})();

/* The sign-in window. `why` says what the person was about to do; `then` runs once they are in. */
function openAccount(why, then, mode = "in") {
  const before = document.activeElement, m = document.createElement("div"); m.className = "modal"; let email = "", busy = false, agreed = false;
  const T = { in: ["Sign in", "Sign in"], up: ["Create an account", "Create account"], reset: ["Reset your password", "Send the email"] };
  const close = () => { m.remove(); if (before && before.isConnected) before.focus({ preventScroll: true }); };
  const draw = note => {
    m.innerHTML = `<div class="sheet account" role="dialog" aria-modal="true" aria-labelledby="acT"><h2 id="acT">${T[mode][0]}</h2>
      ${why && mode !== "reset" ? `<p>${esc(why)}</p>` : ""}${mode === "reset" ? `<p>We'll email you a link to choose a new password.</p>` : ""}
      <form novalidate><label>Email<input id="acE" type="email" name="email" autocomplete="username" autocapitalize="off" spellcheck="false" value="${esc(email)}"></label>
      ${mode === "reset" ? "" : `<label>Password<input id="acP" type="password" name="password" autocomplete="${mode === "up" ? "new-password" : "current-password"}"></label>`}
      ${mode === "up" ? `<p class="small muted">At least 8 characters.</p><label class="agree"><input id="acOK" type="checkbox"${agreed ? " checked" : ""}><span>I'm ${LEGAL.age} or older, and I agree to the ${legalLink("privacy policy and terms")}. My email address and saved verses will be stored with Google.</span></label>` : ""}
      <p class="err" role="alert" id="acErr"></p>${note ? `<p role="status">${esc(note)}</p>` : ""}
      <div class="row"><button type="button" class="spacer" data-x>Cancel</button><button class="primary spacer" type="submit">${T[mode][1]}</button></div></form>
      <p class="swap">${mode === "in" ? `<button class="quiet" data-m="up">Create an account</button><button class="quiet" data-m="reset">Forgot your password?</button>` : `<button class="quiet" data-m="in">${mode === "up" ? "I already have an account" : "Back to sign in"}</button>`}</p></div>`;
    m.querySelector(email && mode !== "reset" ? "#acP" : "#acE").focus();
  };
  document.body.appendChild(m); draw();
  m.addEventListener("submit", async e => {
    e.preventDefault(); if (busy) return; email = m.querySelector("#acE").value.trim(); const p = mode === "reset" ? "" : m.querySelector("#acP").value, err = m.querySelector("#acErr"), go = m.querySelector("[type=submit]"); err.textContent = "";
    if (!email) { err.textContent = "Enter your email address."; m.querySelector("#acE").focus(); return; }
    if (mode !== "reset" && !p) { err.textContent = "Enter your password."; m.querySelector("#acP").focus(); return; }
    if (mode === "up" && p.length < 8) { err.textContent = "Use at least 8 characters for the password."; m.querySelector("#acP").focus(); return; }
    if (mode === "up" && !m.querySelector("#acOK").checked) { err.textContent = "To create an account, tick the box to agree to the privacy policy and terms."; m.querySelector("#acOK").focus(); return; }
    busy = true; go.disabled = true;
    try {
      if (mode === "reset") { await ACCOUNT.reset(email); mode = "in"; busy = false; draw(`If ${email} has an account, the email is on its way. Look in your junk mail too.`); return; }
      await (mode === "up" ? ACCOUNT.signUp(email, p) : ACCOUNT.signIn(email, p)); m.remove(); if (then) then();
    } catch (x) { if (m.isConnected) { err.textContent = x.message; go.disabled = false; } }
    busy = false;
  });
  m.addEventListener("click", e => { if (e.target === m || e.target.closest("[data-x]")) return close(); const b = e.target.closest("[data-m]"); if (b && !busy) { const v = m.querySelector("#acE"); email = v ? v.value.trim() : email; const ok = m.querySelector("#acOK"); if (ok) agreed = ok.checked; mode = b.dataset.m; draw(); } });
  m.addEventListener("keydown", e => {
    if (e.key === "Escape") return close();
    if (e.key === "Tab") { const f = [...m.querySelectorAll("a[href],input,button")].filter(b => !b.disabled), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
}

/* Save or unsave; without an account, ask for one first and finish the save afterwards. */
function saveThis(x, redraw) {
  if (ACCOUNT.on && !ACCOUNT.signedIn) {
    const name = x.t == null ? label(x.s) : `the connection between ${label(x.s)} and ${label(x.t)}`;
    openAccount(`Saves are kept in your account, so they follow you to any device. Sign in to save ${name}.`, () => { if (!ACCOUNT.has(x)) ACCOUNT.toggle(x); redraw(); }); return;
  }
  ACCOUNT.toggle(x); redraw();
}

/* The account part of Settings */
function accountPanel() {
  if (!ACCOUNT.on) return "";
  if (!ACCOUNT.signedIn) return `<section class="prose" id="acct"><h2>Account</h2><p>Sign in to save verses and connections and have them on every device.</p><div class="row wrap"><button class="primary" data-ac="in">Sign in</button><button data-ac="up">Create an account</button></div></section>`;
  return `<section class="prose" id="acct"><h2>Account</h2><p>Signed in as <strong>${esc(ACCOUNT.email)}</strong>, with ${plural(ACCOUNT.items.length, "save")}.</p>
    <div class="row wrap"><button data-ac="out">Sign out</button><button data-ac="pw">Change password</button><button class="quiet" data-ac="del">Delete account</button></div><div id="acctMore" role="status"></div></section>`;
}
async function accountClick(e, redraw) {
  const b = e.target.closest("[data-ac]"); if (!b) return false;
  const more = view.querySelector("#acctMore"), say = t => { if (more && more.isConnected) more.innerHTML = `<p>${esc(t)}</p>`; };
  switch (b.dataset.ac) {
    case "in": openAccount("", redraw, "in"); break;
    case "up": openAccount("", redraw, "up"); break;
    case "out": b.disabled = true; if (await ACCOUNT.signOut()) redraw(); else { b.disabled = false; more.innerHTML = `<p>${plural(ACCOUNT.waiting, "change")} ${ACCOUNT.waiting === 1 ? "hasn't" : "haven't"} reached your account yet. If you sign out now, ${ACCOUNT.waiting === 1 ? "it" : "they"} will be lost.</p><button data-ac="out2">Sign out anyway</button>`; } break;
    case "out2": await ACCOUNT.signOut(true); redraw(); break;
    case "pw": b.disabled = true; try { await ACCOUNT.reset(ACCOUNT.email); say(`We've emailed ${ACCOUNT.email} a link to choose a new password.`); } catch (x) { say(x.message); } b.disabled = false; break;
    case "del": more.innerHTML = `<form id="acDel"><p>This erases your account and all your saves. It can't be undone.</p><label>Password<input type="password" autocomplete="current-password"></label><p class="err" role="alert"></p><button class="primary" type="submit">Delete my account</button></form>`;
      more.querySelector("input").focus();
      more.querySelector("form").onsubmit = async ev => { ev.preventDefault(); const f = ev.target, go = f.querySelector("button"), er = f.querySelector(".err"); er.textContent = ""; go.disabled = true; try { await ACCOUNT.remove(f.querySelector("input").value); redraw(); } catch (x) { er.textContent = /^INVALID_/.test(x.code) ? "That password isn't right." : x.message; go.disabled = false; } }; break;
  }
  return true;
}

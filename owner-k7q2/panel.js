// src/panel/desk.ts
var DESK = location.hostname === "127.0.0.1" ? "http://127.0.0.1:8093" : "https://app-804a9dc99f9869a8.up.railway.app";
var PASS = "ashlight.panel.pass";
var $ = (id) => document.getElementById(id);
var el = (tag, text = "", className = "") => Object.assign(document.createElement(tag), { textContent: text, className });
var KIND = { support: "Help", problem: "Problem", idea: "Idea", review: "Review" };
var APP = { ashlight: "Ashlight", ashguard: "AshGuard" };
var STATUS = { new: "New", open: "Waiting for you", answered: "Answered", planned: "Planned", done: "Done", declined: "Not planned", closed: "Closed" };
var pass = "";
var chosen = "";
var asked = 0;
var timer;
var saved = { get: () => {
  try {
    return sessionStorage.getItem(PASS) ?? "";
  } catch {
    return "";
  }
}, set: (v) => {
  try {
    v ? sessionStorage.setItem(PASS, v) : sessionStorage.removeItem(PASS);
  } catch {}
} };
async function call(path, body) {
  try {
    const r = await fetch(DESK + path, { method: body ? "POST" : "GET", headers: { ...body ? { "Content-Type": "application/json" } : {}, ...pass ? { Authorization: `Bearer ${pass}` } : {} }, ...body ? { body: JSON.stringify(body) } : {}, signal: AbortSignal.timeout(15000) });
    const answer = await r.json().catch(() => null);
    if (r.status === 401 && pass)
      signOut("Sign in again.");
    return r.ok && answer?.ok ? answer : { ok: false, message: answer?.message ?? "The server doesn't know this yet. It needs the new version." };
  } catch {
    return { ok: false, message: "Couldn't reach the server." };
  }
}
function say(text, bad = false) {
  const s = $("status");
  s.textContent = text;
  s.classList.toggle("bad", bad);
  s.classList.add("show");
  clearTimeout(s.timer);
  s.timer = setTimeout(() => s.classList.remove("show"), 4000);
}
function signOut(why = "") {
  if (pass)
    fetch(`${DESK}/admin/logout`, { method: "POST", headers: { Authorization: `Bearer ${pass}` } }).catch(() => {});
  pass = chosen = "";
  saved.set("");
  clearInterval(timer);
  for (const id of ["views", "inbox", "keys", "app"])
    $(id).hidden = true;
  $("tickets").replaceChildren();
  $("ticket").replaceChildren();
  $("keyList").replaceChildren();
  $("madeKey").textContent = "";
  $("door").hidden = false;
  $("doorError").textContent = why;
}
function show(view) {
  for (const id of ["inbox", "keys", "app"])
    $(id).hidden = id !== view;
  document.querySelectorAll("#views [data-view]").forEach((b) => b.classList.toggle("on", b.dataset.view === view));
  $("madeKey").textContent = "";
  if (view === "inbox")
    loadTickets();
  if (view === "keys")
    loadKeys();
}
function enter() {
  $("door").hidden = true;
  $("views").hidden = false;
  $("ticket").replaceChildren(el("p", "Pick a message on the left.", "muted"));
  show("inbox");
  clearInterval(timer);
  timer = setInterval(() => {
    if (!document.hidden && !$("inbox").hidden)
      loadTickets();
  }, 30000);
}
var when = (at) => new Date(at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
async function loadTickets() {
  const mine = ++asked;
  const q = new URLSearchParams({ kind: $("fKind").value, product: $("fProduct").value, status: $("fStatus").value, q: $("fText").value });
  const r = await call(`/admin/tickets?${q}`);
  if (mine !== asked || !pass)
    return;
  if (!r.ok)
    return void $("tickets").replaceChildren(el("li", r.message, "muted pad"));
  const total = Object.values(r.counts).reduce((a, n) => a + n, 0);
  $("waiting").textContent = total ? String(total) : "";
  $("tickets").replaceChildren(...r.tickets.length ? r.tickets.map((t) => {
    const li = el("li"), b = el("button", "", `${t.id === chosen ? "on" : ""}${t.unread ? " unread" : ""}`);
    b.append(el("b", t.title), el("span", `${KIND[t.kind]}${t.stars ? `, ${t.stars} of 5` : ""}, ${APP[t.product]}, ${STATUS[t.status]}`), el("time", when(t.updated)));
    b.addEventListener("click", () => void openTicket(t.id));
    li.append(b);
    return li;
  }) : [el("li", "Nothing here.", "muted pad")]);
}
async function openTicket(id) {
  chosen = id;
  const r = await call(`/admin/tickets/${id}`);
  if (chosen !== id)
    return;
  if (!r.ok)
    return say(r.message, true);
  paintTicket(r.ticket);
  loadTickets();
}
function paintTicket(t) {
  const save = async (change, done) => {
    const r = await call(`/admin/tickets/${t.id}`, change);
    if (!r.ok)
      return say(r.message, true), false;
    say(done);
    if (chosen === t.id && r.ticket)
      paintTicket(r.ticket);
    loadTickets();
    return true;
  };
  const thread = el("div", "", "thread");
  thread.append(...t.messages.map((m) => {
    const box = el("article", "", m.team ? "team" : "");
    box.append(el("time", `${m.team ? "You" : t.name || "Visitor"}, ${when(m.at)}`), el("p", m.text));
    return box;
  }));
  const text = el("textarea"), send = el("button", "Send answer", "primary fit");
  text.rows = 4;
  text.maxLength = 4000;
  text.setAttribute("aria-label", "Your answer");
  send.addEventListener("click", async () => {
    if (!text.value.trim())
      return text.focus();
    send.disabled = true;
    await save({ reply: text.value }, "Sent.");
    send.disabled = false;
  });
  const status = el("select");
  status.setAttribute("aria-label", "Status");
  status.append(...Object.entries(STATUS).map(([v, name]) => Object.assign(el("option", name), { value: v, selected: v === t.status })));
  status.addEventListener("change", () => void save({ status: status.value }, "Status changed."));
  const line = el("div", "", "row acts");
  line.append(send, status);
  if (t.kind !== "support") {
    const b = el("button", t.shown ? "Take off website" : "Show on website", "ghost");
    b.addEventListener("click", () => void save({ shown: !t.shown }, t.shown ? "Taken off." : "On the website now."));
    line.append(b);
  }
  const drop = el("button", "Delete", "ghost");
  drop.addEventListener("click", async () => {
    if (!confirm("Delete this message for good?"))
      return;
    const r = await call(`/admin/tickets/${t.id}`, { delete: true });
    if (!r.ok)
      return say(r.message, true);
    chosen = "";
    $("ticket").replaceChildren(el("p", "Deleted.", "muted"));
    loadTickets();
  });
  line.append(drop);
  $("ticket").replaceChildren(el("h2", t.title), el("p", [KIND[t.kind], APP[t.product], t.version && `version ${t.version}`, t.stars && `${t.stars} of 5 stars`, `sent ${when(t.created)}`, t.shown && "on the website"].filter(Boolean).join(", "), "muted"), thread, text, line);
}
var PLAN = { day: "Day", month: "Month", life: "Lifetime", tester: "Tester" };
async function loadKeys() {
  const r = await call("/admin/licences");
  if (!r.ok)
    return void ($("shopState").textContent = r.message);
  $("shopState").textContent = r.open ? "Plans are on sale." : `Plans aren't on sale yet, so everything in AshGuard is free. Still to set on the server: ${r.missing.join(", ")}.`;
  $("keyList").replaceChildren(...r.licences.length ? r.licences.map((l) => {
    const li = el("li"), acts = el("div", "", "row"), on = l.status === "active";
    const act = (label, what, ask = "") => {
      const b = el("button", label, "ghost small-btn");
      b.addEventListener("click", async () => {
        if (ask && !confirm(ask))
          return;
        const a = await call(`/admin/licences/${l.id}`, { do: what });
        say(a.ok ? "Saved." : a.message, !a.ok);
        loadKeys();
      });
      return b;
    };
    acts.append(on ? act("Stop", "revoke", "Stop this key? AshGuard locks on its PCs at the next check.") : act("Allow again", "restore"));
    if (l.used)
      acts.append(act("Free its PCs", "devices"));
    li.append(el("span", `${PLAN[l.plan] ?? l.plan}, ends in ${l.tail}${l.note ? `, ${l.note}` : ""}, ${l.used} of ${l.devices} PCs${l.until ? `, until ${when(l.until)}` : ""}${on ? "" : `, ${l.status === "off" ? "stopped" : l.status}`}`), acts);
    return li;
  }) : [el("li", "No keys yet.", "muted")]);
}
function openDesk() {
  $("doorForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const box = $("password"), b = $("doorButton");
    if (!box.value)
      return box.focus();
    b.disabled = true;
    b.textContent = "Checking";
    $("doorError").textContent = "";
    const r = await call("/admin/login", { password: box.value });
    b.disabled = false;
    b.textContent = "Sign in";
    box.value = "";
    if (!r.ok)
      return void ($("doorError").textContent = r.message);
    pass = r.token;
    saved.set(pass);
    enter();
  });
  $("leave").addEventListener("click", () => signOut());
  document.querySelectorAll("#views [data-view]").forEach((b) => b.addEventListener("click", () => show(b.dataset.view)));
  for (const id of ["fKind", "fProduct", "fStatus"])
    $(id).addEventListener("change", () => void loadTickets());
  let typing;
  $("fText").addEventListener("input", () => {
    clearTimeout(typing);
    typing = setTimeout(() => void loadTickets(), 250);
  });
  $("newKey").addEventListener("submit", async (e) => {
    e.preventDefault();
    const r = await call("/admin/licences", { note: $("keyNote").value, days: Number($("keyDays").value) });
    if (!r.ok)
      return say(r.message, true);
    $("madeKey").textContent = r.key;
    $("keyNote").value = "";
    loadKeys();
  });
  pass = saved.get();
  if (pass)
    enter();
}
// release.config.json
var release_config_default = {
  updateUrl: "https://ashlightapp.github.io/updates",
  repo: "ashlightapp/ashlightapp.github.io"
};

// src/panel/panel.ts
var API = "https://api.github.com";
var REPO = release_config_default.repo;
var OWNER = REPO.split("/")[0];
var SITE = release_config_default.updateUrl.replace(/\/updates$/, "");
var FILE = "announce.json";
var KEY = "ttool.panel.token";
var TOKEN_URL = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({
  name: "Ashlight panel",
  description: "Sends messages to Ashlight from the admin panel.",
  target_name: OWNER,
  expires_in: "366",
  contents: "write",
  administration: "read",
  pages: "read"
})}`;
var $2 = (id) => document.getElementById(id);
var TEMPLATES = {
  update: { level: "update", title: "A new Ashlight is out", text: "Open Ashlight and press Update to get it." },
  maintenance: { level: "info", title: "Heads up", text: "Some features may be unavailable for a short while." },
  important: { level: "important", title: "Important", text: "" },
  thanks: { level: "info", title: "Thanks for using Ashlight", text: "Tell your friends, it's free." }
};
var store = {
  get: () => {
    try {
      return sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || "";
    } catch {
      return "";
    }
  },
  set: (token, remember) => {
    try {
      sessionStorage.setItem(KEY, token);
      if (remember)
        localStorage.setItem(KEY, token);
    } catch {}
  },
  clear: () => {
    try {
      sessionStorage.removeItem(KEY);
      localStorage.removeItem(KEY);
    } catch {}
  }
};
var token = "";
var current = null;
var level = "info";
var gh = (path, init = {}) => fetch(`${API}${path}`, {
  ...init,
  headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28", ...init.headers ?? {} }
});
var b64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
var unb64 = (data) => new TextDecoder().decode(Uint8Array.from(atob(data.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
function status(text, bad = false) {
  const el2 = $2("status");
  el2.textContent = text;
  el2.classList.toggle("bad", bad);
  el2.classList.add("show");
  clearTimeout(el2.timer);
  el2.timer = setTimeout(() => el2.classList.remove("show"), 5000);
}
async function signIn(candidate, remember) {
  token = candidate.trim();
  if (!token)
    return;
  $2("signInButton").textContent = "Checking";
  $2("signInError").textContent = "";
  try {
    const r = await gh(`/repos/${REPO}`);
    const repo = r.ok ? await r.json() : null;
    if (!repo?.permissions?.push) {
      token = "";
      store.clear();
      $2("signInError").textContent = r.status === 401 ? "GitHub doesn't accept that token. Make a new one." : r.status === 404 ? "That token can't see Ashlight's site. Pick the ashlightapp.github.io repository when making it." : "That token can't change Ashlight's site.";
      return;
    }
    if (!location.hash.startsWith("#local="))
      store.set(token, remember);
    const me = await gh("/user");
    if (me.ok) {
      const user = await me.json();
      $2("who").textContent = user.login;
      $2("whoAvatar").src = user.avatar_url;
    }
    $2("signIn").hidden = true;
    $2("dash").hidden = false;
    await refresh();
  } catch {
    $2("signInError").textContent = "Couldn't reach GitHub. Check your connection.";
  } finally {
    $2("signInButton").textContent = "Sign in";
  }
}
async function loadFile() {
  const r = await gh(`/repos/${REPO}/contents/${FILE}?ref=main`);
  if (r.status === 404)
    return null;
  if (!r.ok)
    throw new Error(String(r.status));
  const j = await r.json();
  return { sha: j.sha, data: JSON.parse(unb64(j.content)) };
}
async function loadCurrent() {
  const file = await loadFile();
  return file && file.data.id ? { sha: file.sha, data: file.data } : null;
}
var LEVEL_ICON = { info: "i", update: "↓", important: "!" };
function previewCard(a) {
  const card = document.createElement("div");
  card.className = `notice ${a.level ?? "info"}`;
  const icon = document.createElement("span");
  icon.className = "notice-icon";
  icon.textContent = LEVEL_ICON[a.level ?? "info"];
  const text = document.createElement("div");
  const title = document.createElement("b");
  title.textContent = a.title || "Your title";
  const body = document.createElement("p");
  body.textContent = a.text || "";
  text.append(title, body);
  card.append(icon, text);
  if (a.url) {
    const open = document.createElement("span");
    open.className = "fake-btn";
    open.textContent = "Open";
    card.append(open);
  }
  return card;
}
function renderLive() {
  const box = $2("live");
  box.replaceChildren();
  const expired = current?.data.expires && new Date(current.data.expires) < new Date;
  if (!current) {
    const p = document.createElement("p");
    p.className = "muted";
    p.textContent = "Nothing is showing.";
    box.append(p);
  } else {
    box.append(previewCard(current.data));
    const when2 = document.createElement("p");
    when2.className = "muted";
    const until = current.data.expires ? ` · ${expired ? "ended" : "until"} ${new Date(current.data.expires).toLocaleString()}` : "";
    when2.textContent = `${current.data.site ? "App and website" : "App only"}${until}`;
    box.append(when2);
  }
  $2("liveActions").hidden = !current;
}
async function loadHistory() {
  const list = $2("history");
  list.replaceChildren();
  const r = await gh(`/repos/${REPO}/commits?path=${FILE}&per_page=10`);
  if (!r.ok)
    return;
  const commits = await r.json();
  for (const c of commits) {
    const li = document.createElement("li");
    const t = document.createElement("span");
    t.textContent = c.commit.message.split(`
`)[0].replace(/^Announcement: /, "");
    const d = document.createElement("time");
    d.textContent = new Date(c.commit.author.date).toLocaleDateString();
    li.append(t, d);
    list.append(li);
  }
  if (!commits.length) {
    const li = document.createElement("li");
    li.className = "muted";
    li.textContent = "Nothing sent yet.";
    list.append(li);
  }
}
async function loadStats() {
  try {
    const latest = await (await fetch(`${SITE}/updates/latest.json?${Date.now()}`, { cache: "no-store" })).json();
    $2("statVersion").textContent = latest.version;
    $2("statNotes").textContent = latest.notes ?? "";
  } catch {
    $2("statVersion").textContent = "?";
  }
  const [pages, views] = await Promise.all([gh(`/repos/${REPO}/pages`), gh(`/repos/${REPO}/traffic/views`)]);
  $2("statSite").textContent = pages.ok ? (await pages.json()).status === "built" ? "Online" : "Updating" : "Online";
  $2("statViews").textContent = views.ok ? String((await views.json()).uniques ?? 0) : "—";
}
var BOT = { name: "Ashlight", email: "bot@ashlightapp.invalid" };
async function readJson(file) {
  const r = await gh(`/repos/${REPO}/contents/${file}?ref=main`, { cache: "no-store" });
  if (r.status === 404)
    return { data: {} };
  if (!r.ok)
    throw new Error(String(r.status));
  const j = await r.json();
  return { sha: j.sha, data: JSON.parse(unb64(j.content)) ?? {} };
}
async function change(file, message, edit) {
  const now = await readJson(file);
  edit(now.data);
  const r = await gh(`/repos/${REPO}/contents/${file}`, { method: "PUT", body: JSON.stringify({ author: BOT, committer: BOT, message, content: b64(`${JSON.stringify(now.data, null, 2)}
`), branch: "main", ...now.sha ? { sha: now.sha } : {} }) });
  if (!r.ok)
    throw new Error(String(r.status));
  return now.data;
}
var row = (tag, text = "", className = "") => Object.assign(document.createElement(tag), { textContent: text, className });
function action(label, run, primary = false) {
  const b = row("button", label, `small-btn ${primary ? "primary fit" : "ghost"}`);
  b.addEventListener("click", async () => {
    b.disabled = true;
    try {
      await run();
    } catch {
      status("GitHub refused that. Refresh and try again.", true);
    }
    b.disabled = false;
  });
  return b;
}
var PARTS = [["music", "Music"], ["popout", "Pop-out"], ["color", "Colour"], ["monitor", "Monitor"], ["display", "Colour rules"], ["crosshair", "Crosshair"], ["boost", "Game boost"], ["potato", "Potato mode"], ["pc", "PC stats"], ["sens", "Sensitivity"], ["windows", "Windows"], ["network", "Connection"], ["sound", "Sound"], ["handy", "Timer and notes"], ["customize", "Customize"]];
function paintControl(data) {
  const off = Array.isArray(data.off) ? data.off : [];
  $2("parts").replaceChildren(...PARTS.map(([id, name]) => {
    const line = row("div", "", "part");
    const on = !off.includes(id);
    const b = action(on ? "On" : "Off", async () => {
      if (on && !confirm(`Hide ${name} for everyone?`))
        return;
      paintControl(await change("control.json", `${name} ${on ? "off" : "on"}`, (d) => {
        d.off = [...new Set([...(Array.isArray(d.off) ? d.off : []).filter((x) => x !== id), ...on ? [id] : []])];
      }));
      status(`${name} is ${on ? "off" : "on"}. Apps follow within 30 minutes, or right away when opened.`);
    });
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", name);
    b.classList.toggle("is-off", !on);
    line.append(row("span", name), b);
    return line;
  }));
  const looks = Array.isArray(data.looks) ? data.looks : [];
  $2("looks").replaceChildren(...looks.length ? looks.map((l) => {
    const li = row("li");
    li.append(row("span", l.name), action("Remove", async () => {
      paintControl(await change("control.json", `Look removed: ${l.name}`, (d) => d.looks = d.looks.filter((x) => x.name !== l.name)));
      status("Removed.");
    }));
    return li;
  }) : [row("li", "None right now.", "muted")]);
}
async function addLook() {
  const name = $2("lookName").value.trim(), code = $2("lookCode").value.match(/ASHLOOK1-([A-Za-z0-9+/=]+)/)?.[1];
  let values = null;
  try {
    values = JSON.parse(atob(code ?? ""));
  } catch {}
  if (!name)
    return status("Give the look a name.", true);
  if (!values || typeof values !== "object")
    return status("That isn't a look code. It starts with ASHLOOK1-", true);
  try {
    paintControl(await change("control.json", `Look featured: ${name}`, (d) => {
      d.looks = [...(Array.isArray(d.looks) ? d.looks : []).filter((x) => x.name !== name), { name, values }].slice(-12);
    }));
    $2("lookName").value = $2("lookCode").value = "";
    status("Added for everyone.");
  } catch {
    status("GitHub refused that. Refresh and try again.", true);
  }
}
async function refresh() {
  readJson("control.json").then((c) => paintControl(c.data)).catch(() => paintControl({}));
  try {
    current = await loadCurrent();
    renderLive();
    await Promise.all([loadHistory(), loadStats()]);
  } catch {
    status("Couldn't load from GitHub.", true);
  }
}
function setLevel(next) {
  level = next;
  document.querySelectorAll("#levels button").forEach((b) => b.classList.toggle("on", b.dataset.level === next));
  paintPreview();
}
function form() {
  const days = Number($2("expires").value);
  const data = {
    id: Date.now().toString(36),
    title: $2("title").value.trim().slice(0, 80),
    text: $2("text").value.trim().slice(0, 600),
    level,
    site: $2("site").checked,
    at: new Date().toISOString()
  };
  const url = $2("url").value.trim();
  if (url)
    data.url = url;
  if (days > 0)
    data.expires = new Date(Date.now() + days * 86400000).toISOString();
  return data;
}
function fill(a) {
  $2("title").value = a.title ?? "";
  $2("text").value = a.text ?? "";
  $2("url").value = a.url ?? "";
  if (a.site !== undefined)
    $2("site").checked = a.site;
  setLevel(a.level ?? "info");
  $2("title").focus();
}
function paintPreview() {
  $2("preview").replaceChildren(previewCard(form()));
  $2("count").textContent = `${$2("text").value.length} / 600`;
}
async function send() {
  const data = form();
  if (!data.title)
    return status("Add a title first.", true);
  if (data.url && !/^https:\/\/\S+$/.test(data.url))
    return status("Links must start with https://", true);
  $2("send").setAttribute("disabled", "");
  $2("send").textContent = "Sending";
  try {
    const latest = await loadFile();
    const r = await gh(`/repos/${REPO}/contents/${FILE}`, {
      method: "PUT",
      body: JSON.stringify({ author: { name: "Ashlight", email: "bot@ashlightapp.invalid" }, committer: { name: "Ashlight", email: "bot@ashlightapp.invalid" }, message: `Announcement: ${data.title}`, content: b64(`${JSON.stringify(data, null, 2)}
`), branch: "main", ...latest ? { sha: latest.sha } : {} })
    });
    if (!r.ok)
      throw new Error(String(r.status));
    status("Sent. Apps show it within 30 minutes, or right away when opened.");
    fill({});
    await refresh();
  } catch {
    status("GitHub refused that. Sign in again and retry.", true);
  } finally {
    $2("send").removeAttribute("disabled");
    $2("send").textContent = "Send to everyone";
  }
}
async function clear() {
  if (!current)
    return;
  if (!confirm("Stop showing this message?"))
    return;
  const r = await gh(`/repos/${REPO}/contents/${FILE}`, { method: "PUT", body: JSON.stringify({ author: { name: "Ashlight", email: "bot@ashlightapp.invalid" }, committer: { name: "Ashlight", email: "bot@ashlightapp.invalid" }, message: "Announcement cleared", content: b64(`{}
`), sha: current.sha, branch: "main" }) });
  if (r.ok) {
    status("Stopped. Apps hide it at their next check.");
    await refresh();
  } else
    status("GitHub refused that.", true);
}
async function localSignIn() {
  const key = location.hash.match(/^#local=([a-f0-9]{32})$/)?.[1];
  if (!key || location.hostname !== "127.0.0.1")
    return false;
  try {
    const r = await fetch(`/session/${key}`, { cache: "no-store" });
    if (!r.ok)
      return false;
    await signIn(await r.text(), false);
    history.replaceState(null, "", location.pathname);
    return true;
  } catch {
    return false;
  }
}
function start() {
  $2("repo").textContent = REPO;
  $2("makeToken").href = TOKEN_URL;
  $2("openSite").href = `${SITE}/`;
  $2("signInForm").addEventListener("submit", (e) => {
    e.preventDefault();
    signIn($2("token").value, $2("remember").checked);
    $2("token").value = "";
  });
  $2("token").addEventListener("paste", () => setTimeout(() => $2("signInForm").dispatchEvent(new Event("submit", { cancelable: true })), 0));
  for (const id of ["title", "text", "url", "expires", "site"])
    $2(id).addEventListener("input", paintPreview);
  document.querySelectorAll("#levels button").forEach((b) => b.addEventListener("click", () => setLevel(b.dataset.level)));
  $2("addLook").addEventListener("click", () => void addLook());
  document.querySelectorAll("#templates button").forEach((b) => b.addEventListener("click", () => fill(TEMPLATES[b.dataset.template])));
  $2("send").addEventListener("click", () => void send());
  $2("clear").addEventListener("click", () => void clear());
  $2("edit").addEventListener("click", () => current && fill(current.data));
  $2("reload").addEventListener("click", () => void refresh());
  $2("signOut").addEventListener("click", () => {
    store.clear();
    token = "";
    location.reload();
  });
  setLevel("info");
  openDesk();
  (async () => {
    if (location.hash.startsWith("#local=")) {
      $2("door").hidden = true;
      $2("app").hidden = false;
    }
    if (await localSignIn())
      return;
    const saved2 = store.get();
    if (saved2)
      signIn(saved2, false);
  })();
}
start();

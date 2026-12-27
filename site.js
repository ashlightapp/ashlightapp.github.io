// website/site.ts
var $ = (id) => document.getElementById(id);
var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
var DESK = location.hostname === "127.0.0.1" ? "http://127.0.0.1:8093" : "https://app-804a9dc99f9869a8.up.railway.app";
var json = (file) => fetch(file, { cache: "no-store" }).then((r) => r.ok ? r.json() : null).catch(() => null);
var el = (tag, text = "", props = {}) => Object.assign(document.createElement(tag), { textContent: text }, props);
function setupIndex() {
  const row = $("index"), links = [...row.querySelectorAll("a")];
  const groups = links.map((l) => $(l.hash.slice(1)));
  let current = -1;
  const paint = () => {
    const line = innerHeight * 0.4;
    const at = Math.max(0, groups.findLastIndex((g) => g.getBoundingClientRect().top < line));
    if (at === current)
      return;
    current = at;
    links.forEach((l, i) => l.classList.toggle("on", i === at));
    const link = links[at];
    if (row.scrollWidth > row.clientWidth)
      row.scrollTo({ left: link.offsetLeft - (row.clientWidth - link.offsetWidth) / 2, behavior: reduced ? "auto" : "smooth" });
  };
  addEventListener("scroll", paint, { passive: true });
  addEventListener("resize", paint);
  paint();
}
async function setupDownload() {
  const ua = navigator.userAgent;
  if (!/Windows/i.test(ua) || /Phone|Android/i.test(ua))
    $("dlElsewhere").hidden = false;
  const latest = await json("updates/latest.json");
  const file = latest?.file ?? "Ashlight-Setup.exe";
  const url = `updates/${file}`;
  for (const id of ["heroButton", "dlButton"]) {
    $(id).href = url;
    $(id).setAttribute("download", file);
  }
  setupStarted(url, file);
  if (latest) {
    $("dlHash").textContent = latest.sha256;
    const copy = $("copyHash");
    copy.hidden = false;
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(latest.sha256);
        copy.textContent = "Copied";
      } catch {
        getSelection()?.selectAllChildren($("dlHash"));
        copy.textContent = "Selected";
      }
      setTimeout(() => copy.textContent = "Copy", 1600);
    });
  }
  const head = await fetch(url, { method: "HEAD", cache: "no-store" }).catch(() => null);
  const bytes = head?.ok ? Number(head.headers.get("content-length")) || 0 : 0;
  const facts = [latest ? `Version ${latest.version}` : "", bytes ? `${(bytes / 1048576).toFixed(1)} MB` : ""].filter(Boolean);
  $("dlMeta").textContent = [...facts, "Windows 10 and 11"].join(", ");
}
var SETUP = ["Open the file from your browser’s downloads.", "If Windows says it protected your PC, that’s because Ashlight isn’t signed yet. Click More info, then Run anyway if the file came from this page.", "Press Install. Ashlight opens when it’s done."];
var PORTABLE = ["Right-click the zip file and choose Extract all.", "Open ashlight.exe in the new folder. Windows may ask first, because it isn’t signed yet.", "Keep the folder together. Your settings are saved inside it."];
function setupStarted(url, file) {
  const box = $("dlBox"), again = $("again");
  const show = (portable, from) => {
    again.href = from.href;
    again.setAttribute("download", from.getAttribute("download") ?? "");
    $("startedTitle").textContent = portable ? "Your portable copy is on its way" : "Your download is on its way";
    $("startedSteps").replaceChildren(...(portable ? PORTABLE : SETUP).map((text, i) => {
      const li = el("li", text);
      li.style.setProperty("--i", String(i));
      return li;
    }));
    box.classList.remove("wait");
    box.classList.add("going");
    from.classList.remove("dropped");
    from.offsetWidth;
    from.classList.add("dropped");
  };
  again.href = url;
  again.setAttribute("download", file);
  $("dlButton").addEventListener("click", () => show(false, $("dlButton")));
  $("dlPortable").addEventListener("click", () => show(true, $("dlPortable")));
  document.querySelectorAll(".hero .get a").forEach((a) => a.addEventListener("click", () => {
    show(a.hasAttribute("data-portable"), a);
    setTimeout(() => $("download").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" }), 350);
  }));
}
async function setupLog() {
  const entries = await json("changelog.json");
  if (!entries?.length)
    return;
  const date = (iso) => {
    const d = new Date(`${iso}T12:00:00`);
    return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  };
  const lines = (notes) => {
    const list = el("ul");
    notes.split(/(?<=[.!])\s+(?=[A-Z0-9])/).filter((l) => l.trim()).forEach((l, i) => {
      const li = el("li", l.trim());
      li.style.setProperty("--i", String(i));
      list.append(li);
    });
    return list;
  };
  const [first, ...older] = entries;
  const newest = el("section", "", { className: "newest" }), side = el("div"), get = el("a", "Download", { className: "button blue", href: "./#download" });
  side.append(el("p", "Newest version", { className: "meta" }), el("h2", first.version), el("time", date(first.date)), get);
  newest.append(side, lines(first.notes));
  $("log").replaceChildren(newest, ...older.length ? [el("h3", "Earlier versions")] : [], ...older.map((entry) => {
    const row = el("details", "", { className: "release" }), summary = el("summary");
    summary.append(el("b", entry.version), el("time", date(entry.date)));
    row.append(summary, lines(entry.notes));
    return row;
  }));
}
var STATUS = { new: "Sent", open: "Being looked at", answered: "Answered", planned: "Planned", done: "Done", declined: "Not planned", closed: "Closed" };
var APP = { ashlight: "Ashlight", ashguard: "AshGuard" };
async function setupFeedback() {
  const all = await json(`${DESK}/public`);
  const reviews = Array.isArray(all?.reviews) ? all.reviews : [], ideas = Array.isArray(all?.ideas) ? all.ideas : [];
  $("said").hidden = !reviews.length;
  $("reviews").replaceChildren(...reviews.slice(0, $("ideas") ? reviews.length : 3).map((r) => {
    const card = el("article", "", { className: "review" });
    const stars = Math.min(5, Math.max(0, Math.round(r.stars)));
    if (stars) {
      const row = el("div", "★".repeat(stars) + "☆".repeat(5 - stars), { className: "star-row" });
      row.setAttribute("role", "img");
      row.setAttribute("aria-label", `${stars} out of 5 stars`);
      card.append(row);
    }
    card.append(el("p", r.text), el("footer", `${r.name}, about ${APP[r.product] ?? "Ashlight"}`));
    return card;
  }));
  if (!$("ideas"))
    return;
  $("ideasPart").hidden = !ideas.length;
  $("ideas").replaceChildren(...ideas.map((i) => {
    const li = el("li");
    li.append(el("b", i.title), el("span", i.status === "new" ? "Being looked at" : STATUS[i.status] ?? ""));
    return li;
  }));
}
var AWAY = "The ticket desk isn’t answering right now. Your message is kept here, so try again in a little while.";
var MINE = "ashlight.tickets";
var DRAFT = "ashlight.draft";
var keep = (key, value) => {
  try {
    value ? localStorage.setItem(key, value) : localStorage.removeItem(key);
  } catch {}
};
var kept = (key) => {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};
var mine = () => {
  try {
    const list = JSON.parse(kept(MINE) || "[]");
    return Array.isArray(list) ? list.filter((t) => typeof t?.id === "string" && typeof t?.key === "string" && typeof t?.title === "string") : [];
  } catch {
    return [];
  }
};
async function desk(path, body) {
  try {
    const r = await fetch(DESK + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    const answer = await r.json().catch(() => null);
    if (answer?.ok && r.ok)
      return answer;
    return { ok: false, gone: r.status === 404 && !!answer?.message, message: answer?.message ?? AWAY };
  } catch {
    return { ok: false, message: AWAY };
  }
}
function setupWrite() {
  const form = $("write"), text = $("text"), stars = $("stars"), button = $("sendButton");
  let count = 5;
  const star = "M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z";
  const labels = [1, 2, 3, 4, 5].map((n) => {
    const label = el("label"), input = el("input", "", { type: "radio", name: "stars", value: String(n), checked: n === count });
    input.setAttribute("aria-label", `${n} star${n > 1 ? "s" : ""}`);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    path.setAttribute("d", star);
    svg.append(path);
    label.append(input, svg);
    return label;
  });
  stars.append(...labels);
  const HINT = {
    support: ["What do you need help with?", "Private. Only you and the team can read it."],
    problem: ["What did you do, and what happened instead?", "Private, unless we list it below as being fixed."],
    idea: ["What should it do?", "Good ideas are listed on this page, without your name."],
    review: ["What do you use it for, and how is it?", "Reviews can be shown on the website with the name you give."]
  };
  const kind = () => new FormData(form).get("kind");
  text.value = kept(DRAFT);
  text.addEventListener("input", () => {
    $("writeError").textContent = "";
    keep(DRAFT, text.value);
  });
  const paint = () => {
    const k = kind();
    count = Number(new FormData(form).get("stars") ?? 5);
    labels.forEach((l, i) => l.classList.toggle("on", i < count));
    stars.hidden = $("nameRow").hidden = k !== "review";
    $("versionRow").hidden = k === "review" || k === "idea";
    [text.placeholder, $("writeNote").textContent] = HINT[k];
  };
  form.addEventListener("change", paint);
  const [asked = "", ...rest] = location.hash.slice(1).split("&");
  if (rest.length && Object.hasOwn(HINT, asked)) {
    const from = new URLSearchParams(rest.join("&"));
    if (from.get("text"))
      text.value = from.get("text").slice(0, 4000);
    $("version").value = (from.get("version") ?? "").slice(0, 20);
    history.replaceState(null, "", location.pathname);
  }
  const wanted = form.querySelector(`[name="kind"][value="${Object.hasOwn(HINT, asked) ? asked : "support"}"]`);
  wanted.checked = true;
  if (new URLSearchParams(location.search).get("app") === "ashguard")
    $("product").value = "ashguard";
  paint();
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const words = text.value.trim();
    $("writeError").textContent = words.length < 5 ? "Write a little more first." : "";
    if (words.length < 5)
      return text.focus();
    button.disabled = true;
    button.textContent = "Sending";
    const k = kind(), r = await desk("/tickets", { kind: k, product: $("product").value, text: words, stars: count, ...k === "review" ? { name: $("name").value } : { version: $("versionRow").hidden ? "" : $("version").value } });
    button.disabled = false;
    button.textContent = "Send";
    if (!r.ok)
      return void ($("writeError").textContent = r.message);
    keep(DRAFT, "");
    text.value = "";
    keep(MINE, JSON.stringify([{ id: r.id, key: r.key, title: words.split(`
`)[0].slice(0, 90) }, ...mine()].slice(0, 30)));
    location.hash = `ticket=${r.id}.${r.key}`;
  });
}
function setupTicket() {
  let open = null, last = "", timer;
  const when = (at) => new Date(at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const paint = (t) => {
    const next = JSON.stringify(t);
    if (next === last)
      return;
    last = next;
    $("ticketTitle").textContent = t.title;
    $("ticketMeta").textContent = `${APP[t.product] ?? "Ashlight"}, ${STATUS[t.status] ?? "Open"}`;
    $("thread").replaceChildren(...t.messages.map((m) => {
      const box = el("article", "", { className: m.team ? "said team" : "said" }), top = el("header");
      top.append(el("b", m.team ? "Ashlight team" : "You"), el("time", when(m.at)));
      box.append(top, el("p", m.text));
      return box;
    }));
    $("ticketClose").hidden = t.status === "closed";
    $("reply").hidden = false;
  };
  const load = async () => {
    if (!open)
      return;
    const at = open, r = await desk("/tickets/open", at);
    if (at !== open)
      return;
    if (r.ok)
      return paint(r.ticket);
    if (last)
      return;
    $("ticketTitle").textContent = r.gone ? "This ticket isn’t here" : "Can’t open the ticket";
    $("ticketMeta").textContent = r.message;
    $("reply").hidden = true;
    if (r.gone)
      keep(MINE, JSON.stringify(mine().filter((t) => t.id !== at.id)));
  };
  const route = () => {
    const m = /^#ticket=([\w-]{8,24})\.([\w-]{20,64})$/.exec(location.hash);
    open = m ? { id: m[1], key: m[2] } : null;
    last = "";
    clearInterval(timer);
    $("ticket").hidden = !open;
    $("compose").hidden = !!open;
    for (const id of ["ideasPart", "said"])
      $(id).classList.toggle("away", !!open);
    const list = mine();
    $("mine").hidden = !list.length;
    $("mineList").replaceChildren(...list.map((t) => {
      const li = el("li");
      li.append(el("a", t.title, { href: `#ticket=${t.id}.${t.key}` }));
      return li;
    }));
    if (!open)
      return;
    $("ticketTitle").textContent = "Opening";
    $("ticketMeta").textContent = "";
    $("thread").replaceChildren();
    $("reply").hidden = true;
    scrollTo(0, 0);
    load();
    timer = setInterval(() => document.hidden || void load(), 20000);
  };
  addEventListener("hashchange", route);
  $("ticketBack").addEventListener("click", (e) => {
    e.preventDefault();
    history.pushState(null, "", location.pathname);
    route();
  });
  $("ticketCopy").addEventListener("click", async () => {
    const b = $("ticketCopy");
    try {
      await navigator.clipboard.writeText(location.href);
      b.textContent = "Copied";
    } catch {
      b.textContent = "Copy it from the address bar";
    }
    setTimeout(() => b.textContent = "Copy link", 2000);
  });
  $("ticketClose").addEventListener("click", async () => {
    const r = await desk("/tickets/close", open ?? {});
    if (r.ok)
      paint(r.ticket);
    else
      $("replyError").textContent = r.message;
  });
  $("reply").addEventListener("submit", async (e) => {
    e.preventDefault();
    const box = $("replyText"), b = $("replyButton");
    if (!box.value.trim() || !open)
      return box.focus();
    b.disabled = true;
    const r = await desk("/tickets/reply", { ...open, text: box.value });
    b.disabled = false;
    $("replyError").textContent = r.ok ? "" : r.message;
    if (!r.ok)
      return;
    box.value = "";
    paint(r.ticket);
  });
  route();
}
function setupAnnouncement() {
  json("announce.json").then((a) => {
    if (!a?.site || !a.title || a.expires && new Date(a.expires) < new Date)
      return;
    const bar = $("announce");
    bar.append(Object.assign(document.createElement("b"), { textContent: a.title }));
    if (a.text)
      bar.append(Object.assign(document.createElement("span"), { textContent: a.text }));
    if (a.url && /^https:\/\//.test(a.url))
      bar.append(Object.assign(document.createElement("a"), { href: a.url, rel: "noopener", textContent: "Open" }));
    bar.hidden = false;
  });
}
function setupScroll() {
  if ($("heroButton"))
    new IntersectionObserver(([e]) => $("top").classList.toggle("at-hero", !!e?.isIntersecting), { rootMargin: "-70px 0px 0px" }).observe($("heroButton"));
  if (reduced)
    return;
  const observer = new IntersectionObserver((entries) => {
    for (const e of entries)
      if (e.isIntersecting) {
        e.target.classList.remove("wait");
        observer.unobserve(e.target);
      }
  }, { rootMargin: "0px 0px -6% 0px" });
  document.querySelectorAll(".reveal").forEach((el2) => {
    if (el2.getBoundingClientRect().top < innerHeight)
      return;
    el2.classList.add("wait");
    observer.observe(el2);
  });
}
setupAnnouncement();
setupScroll();
if ($("index"))
  setupIndex();
if ($("log"))
  setupLog();
if ($("write")) {
  setupWrite();
  setupTicket();
}
if ($("reviews"))
  setupFeedback();
if ($("dlButton"))
  setupDownload();

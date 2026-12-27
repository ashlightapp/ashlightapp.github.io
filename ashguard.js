// The side list. Without this script, every part is simply shown below the other.
const tabs = [...document.querySelectorAll('[role="tab"]')];
const pane = (tab) => document.getElementById(tab.getAttribute("aria-controls"));
const pick = (tab, focus) => {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    pane(t).classList.toggle("on", on);
  }
  if (focus) tab.focus();
};
document.documentElement.classList.add("js");
if (tabs[0]) pick(tabs[0]);
// A link such as hacked.html#paste opens that part.
const fromLink = () => {
  const tab = tabs.find((t) => t.id === "t-" + location.hash.slice(1));
  if (!tab) return;
  pick(tab);
  (matchMedia("(max-width: 900px)").matches ? pane(tab) : tab.closest(".window")).scrollIntoView();
};
addEventListener("hashchange", fromLink);
fromLink();
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => {
    pick(tab);
    if (tab.closest(".guide")) history.replaceState(null, "", "#" + tab.id.slice(2)); // So the address can be sent to a friend.
    // On a phone the steps are below the list, so go there.
    if (tab.closest(".guide") && matchMedia("(max-width: 900px)").matches) pane(tab).scrollIntoView();
  });
  tab.addEventListener("keydown", (e) => {
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(tabs[(to + tabs.length) % tabs.length], true);
  });
});

// Prices come from the shop itself, so this page can never show an old one. Until it opens, the page says so.
const SHOP = location.hostname === "127.0.0.1" ? "http://127.0.0.1:8093" : "https://app-804a9dc99f9869a8.up.railway.app";
if (document.getElementById("plans")) fetch(SHOP + "/shop").then((r) => (r.ok ? r.json() : null)).then((shop) => {
  if (!shop?.open) return;
  for (const p of shop.prices) {
    const tile = document.querySelector(`[data-plan="${CSS.escape(p.id)}"]`);
    if (!tile) continue;
    tile.querySelector(".price").textContent = p.price;
    tile.append(Object.assign(document.createElement("a"), { href: `${SHOP}/buy?plan=${encodeURIComponent(p.id)}`, textContent: "Get it" }));
  }
  const note = document.getElementById("planNote");
  note.textContent = note.textContent.replace("Not on sale yet, so everything is free for now. Later, without", "Payment is handled by Stripe. Without");
  document.querySelectorAll(".buy span")[0].textContent = "Free to start. Windows 10 and 11";
}).catch(() => {});

// The tips list. Ticks stay in this browser.
const ticks = [...document.querySelectorAll("[data-tip]")];
if (ticks.length) {
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem("tips") ?? "[]"); } catch {}
  if (!Array.isArray(saved)) saved = [];
  const count = () => {
    const n = ticks.filter((t) => t.checked).length;
    document.getElementById("done").textContent = !n ? "Tick off what you have done." : n === ticks.length ? "All done. Well protected." : `${n} of ${ticks.length} done.`;
  };
  for (const t of ticks) {
    t.checked = saved.includes(t.dataset.tip);
    t.addEventListener("change", () => {
      count();
      try { localStorage.setItem("tips", JSON.stringify(ticks.filter((x) => x.checked).map((x) => x.dataset.tip))); } catch {}
    });
  }
  count();
}

// The version and the code of the file come from the same place AshGuard updates from.
if (document.getElementById("get")) fetch("ashguard/latest.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((latest) => {
  if (!latest) return;
  document.getElementById("getVersion").textContent = latest.version;
  document.getElementById("getHash").textContent = latest.sha256;
}).catch(() => {});

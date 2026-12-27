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
pick(tabs[0]);
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => pick(tab));
  tab.addEventListener("keydown", (e) => {
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(tabs[(to + tabs.length) % tabs.length], true);
  });
});

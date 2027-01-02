// Tastaturbedienung, Rückgängig und "?"-Erklärungen
(() => {
  const $ = (id) => document.getElementById(id);
  const make = (tag, props) => Object.assign(document.createElement(tag), props);

  const HELP = {
    heroHpTemp: "Temporäre TP sind ein Puffer. Schaden geht zuerst davon ab. Sie addieren sich nicht: Nimm den höheren Wert.",
    heroAC: "Rüstungsklasse (RK): So hoch muss ein Angriff mindestens würfeln, um dich zu treffen.",
    heroSpeed: "Bewegung: So weit kommst du in deinem Zug. Du darfst sie vor und nach der Aktion aufteilen.",
    computedInit: "Initiative: Zu Kampfbeginn 1W20 plus diesen Wert. Höhere Ergebnisse sind früher dran.",
    computedProf: "Übungsbonus: Kommt zu allem dazu, worin du geübt bist. Er steigt mit der Stufe.",
    heroPassivePerc: "Passive Wahrnehmung: Was dir auffällt, ohne aktiv zu suchen. Die Spielleitung nutzt den Wert, du würfelst nicht.",
    spellAbilitySelect: "Zauberattribut: Das Attribut deiner Klasse, mit dem du zauberst.",
    spellSaveDCVal: "Zauber-SG: Diesen Wert muss ein Ziel mit seinem Rettungswurf erreichen, um deinem Zauber zu widerstehen.",
    spellAttackVal: "Zauberangriff: 1W20 plus diesen Wert. Erreichst du die RK des Ziels, triffst du.",
    hitDiceVal: "Trefferwürfel: Damit heilst du dich bei einer Kurzen Rast. Tippe auf „-“ und gib deinen Wurf ein.",
    concentrationSpell: "Konzentration: Nur ein solcher Zauber gleichzeitig. Bei Schaden würfelst du einen KON-Rettungswurf."
  };

  const pop = make("div", { className: "help-pop", hidden: true });
  pop.setAttribute("role", "status");
  const popText = make("p", {});
  const popClose = make("button", { type: "button", className: "btn-mini", textContent: "Schließen" });
  pop.append(popText, popClose);
  let helpOpener = null;
  const closeHelp = () => { pop.hidden = true; helpOpener?.focus(); };
  popClose.addEventListener("click", closeHelp);

  Object.entries(HELP).forEach(([id, text]) => {
    const head = $(id)?.closest(".kpi-box, .stat-box")?.firstElementChild;
    if (!head) return;
    const b = make("button", { type: "button", className: "help-btn", textContent: "?" });
    b.setAttribute("aria-label", "Erklärung: " + head.textContent.trim());
    b.addEventListener("click", () => { helpOpener = b; popText.textContent = text; pop.hidden = false; popClose.focus(); });
    head.append(" ", b);
  });

  // Rückgängig: merkt Spielwerte vor TP-Änderungen, Rasten und Zaubern
  const KEYS = ["charHP", "charHPTemp", "hitDiceRemaining", "usedSlots", "concentration", "pendingDmg", "deathSaves"];
  const WATCH = "[data-hp-delta], [data-help], [data-tab], #heroHpDisplay, #heroHpTemp, #hitDiceSpendBtn, #heroLongRestBtn, #longRestBtn, #heroShortRestBtn, #shortRestBtn, .btn-cast";
  const snap = (c) => JSON.stringify(KEYS.map((k) => c[k] ?? null));
  const history = [];
  const undo = make("button", { type: "button", className: "btn-secondary undo-btn", textContent: "↶ Rückgängig", hidden: true });
  const refresh = () => { undo.hidden = !history.some((h) => h.id === getChar().id); };

  document.addEventListener("click", (e) => {
    if (!e.target.closest(WATCH)) return;
    const c = getChar(), before = snap(c);
    setTimeout(() => {
      if (snap(c) !== before) { history.push({ id: c.id, before }); if (history.length > 20) history.shift(); }
      refresh();
    }, 0);
  }, true);
  document.addEventListener("change", () => setTimeout(refresh, 0));

  undo.addEventListener("click", () => {
    const c = getChar();
    const i = history.map((h) => h.id).lastIndexOf(c.id);
    if (i < 0) return;
    const [entry] = history.splice(i, 1);
    JSON.parse(entry.before).forEach((v, n) => { c[KEYS[n]] = v; });
    saveState(); initAll(); refresh();
    showToast("Letzte Änderung zurückgenommen");
  });
  document.body.append(pop, undo);

  // Tastatur: Zeilen mit Enter/Leertaste, Esc schließt Fenster
  const modals = ["spellModal", "editCharModal"].map($).filter(Boolean);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      modals.forEach((m) => { m.hidden = true; });
      if (!pop.hidden) closeHelp();
      return;
    }
    const row = e.target;
    if ((e.key === "Enter" || e.key === " ") && row.classList?.contains("check-row")) {
      e.preventDefault();
      const key = row.dataset.checkKey;
      row.querySelector(".check-left").click();
      document.querySelector(`[data-check-key="${key}"]`)?.focus();
    }
  });

  // Offenes Fenster: Fokus hinein, Rest sperren, danach zurück
  let lastFocus = null;
  document.addEventListener("focusin", (e) => { if (!e.target.closest(".modal-backdrop")) lastFocus = e.target; });
  modals.forEach((m) => new MutationObserver(() => {
    const open = modals.some((x) => !x.hidden);
    document.querySelectorAll("body > header, body > main, body > footer").forEach((el) => { el.inert = open; });
    if (open) m.querySelector("button")?.focus();
    else lastFocus?.focus();
  }).observe(m, { attributes: true, attributeFilter: ["hidden"] }));
})();

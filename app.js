const APP_VERSION = "v1.0.0";
const STORAGE_KEY = "dnd5e_2024_multi_v4";
const LAST_BACKUP_KEY = "dnd5e_2024_last_backup";

let pendingWorker = null;
let swRegistration = null;
let showManualOverrides = false;
let savesCollapsed = false;
let skillsCollapsed = false;
let combatCheatCollapsed = true;
let showSpellHigherTip = false;

const SKILL_EN_ALIASES = {
  acrobatics: "akrobatik",
  animalHandling: "tierpflege umgang mit tieren",
  arcana: "arkane kunde",
  athletics: "athletik",
  deception: "täuschen",
  history: "geschichte",
  insight: "motiv erkennen",
  intimidation: "einschüchtern",
  investigation: "nachforschung",
  medicine: "heilkunde",
  nature: "naturkunde",
  perception: "wahrnehmung",
  performance: "auftreten",
  persuasion: "überzeugen",
  religion: "religion",
  sleightOfHand: "fingerfertigkeit",
  stealth: "heimlichkeit",
  survival: "überlebenskunst"
};

const ARMOR_OVERVIEW_DE = [
  { type: "Leichte Rüstung", formula: "Basis + GES", strReq: "–", stealth: "Kein Nachteil", donDoff: "1 Min. / 1 Min." },
  { type: "Mittlere Rüstung", formula: "Basis + GES (max. +2)", strReq: "–", stealth: "Teils Nachteil", donDoff: "5 Min. / 1 Min." },
  { type: "Schwere Rüstung", formula: "Festwert (kein GES)", strReq: "13–15 STÄ", stealth: "Oft Nachteil", donDoff: "10 Min. / 5 Min." },
  { type: "Schild", formula: "+2 RK", strReq: "–", stealth: "Kein Nachteil", donDoff: "1 Aktion" }
];

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("visible");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove("visible"), 1800);
}

function explainComponents(compStr) {
  const raw = String(compStr || "").toUpperCase();
  const parts = [];
  if (raw.includes("V")) parts.push("V = Verbal (gesprochene Worte)");
  if (raw.includes("G")) parts.push("G = Gestik (freie Handbewegung)");
  if (raw.includes("M")) parts.push("M = Material (Fokus/Komponentenbeutel, ggf. Kosten)");
  return parts.join(" • ");
}

// --- 5e (2024) Kampf- & Zauber-Helfer ---
function inferSpellAbility(charObj) {
  if (charObj?.spellAbility && ["str", "dex", "con", "int", "wis", "cha"].includes(charObj.spellAbility)) {
    return charObj.spellAbility;
  }
  const cls = (charObj?.charClassName || "").toLowerCase();
  if (cls.includes("kleriker") || cls.includes("druide") || cls.includes("waldläufer") || cls.includes("mönch")) return "wis";
  if (cls.includes("barde") || cls.includes("paladin") || cls.includes("hexenmeister") || cls.includes("zauberer")) return "cha";
  if (charObj?.casterType === "warlock") return "cha";
  if (charObj?.casterType === "half") return "wis";
  return "int";
}

function inferHitDieSize(charObj) {
  const cls = (charObj?.charClassName || "").toLowerCase();
  if (cls.includes("barbar")) return 12;
  if (cls.includes("kämpfer") || cls.includes("paladin") || cls.includes("waldläufer")) return 10;
  if (cls.includes("zauberer") || cls.includes("magier")) return 6;
  return 8;
}

function parseDamageDice(damageStr) {
  const m = String(damageStr || "").match(/(\d+\s*W\s*\d+)/i);
  return m ? m[1].replace(/\s+/g, "").toUpperCase() : (damageStr || "1W6");
}

function isFinesseWeapon(weapon) {
  return /finesse|raffinesse/i.test(`${weapon?.properties || ""} ${weapon?.mastery || ""}`);
}

function ensureCombatFields(charObj, base) {
  charObj.spellAbility = inferSpellAbility(charObj);
  charObj.spellDcOverride = (charObj.spellDcOverride === "" || charObj.spellDcOverride === null || charObj.spellDcOverride === undefined)
    ? null : parseInt(charObj.spellDcOverride, 10);
  charObj.spellAtkOverride = (charObj.spellAtkOverride === "" || charObj.spellAtkOverride === null || charObj.spellAtkOverride === undefined)
    ? null : parseInt(charObj.spellAtkOverride, 10);
  charObj.concentration = {
    active: !!charObj.concentration?.active,
    spell: String(charObj.concentration?.spell || "")
  };
  const lvl = Math.max(1, Math.min(20, parseInt(charObj.charLevel, 10) || 1));
  const die = parseInt(charObj.hitDiceDie, 10) || inferHitDieSize(charObj);
  charObj.hitDiceDie = die;
  charObj.hitDiceMax = Math.max(1, parseInt(charObj.hitDiceMax, 10) || lvl);
  charObj.hitDiceRemaining = Math.max(0, Math.min(
    charObj.hitDiceMax,
    charObj.hitDiceRemaining === undefined ? charObj.hitDiceMax : (parseInt(charObj.hitDiceRemaining, 10) || 0)
  ));
  charObj.charHPTemp = Math.max(0, parseInt(charObj.charHPTemp, 10) || 0);
  charObj.weaponMeta = (charObj.weaponMeta && typeof charObj.weaponMeta === "object") ? charObj.weaponMeta : {};
  if (base && !charObj.charSpeed) charObj.charSpeed = base.charSpeed;
}

function makeFixitCharacter() {
  return {
    id: "fixit",
    charName: "Fixit „Flick“ Glitchnibbler",
    charClassName: "Magier",
    charLevel: 3,
    charSpecies: "Felsengnom",
    charBackground: "Akoluth",
    casterType: "full",
    spellAbility: "int",
    charXP: "Chaotisch Gut",
    charAC: 12,
    charSpeed: "9 m",
    charHP: 18,
    charHPMax: 18,
    charHPTemp: 0,
    hitDiceDie: 6,
    hitDiceMax: 3,
    hitDiceRemaining: 3,
    concentration: { active: false, spell: "" },
    charInspiration: false,
    abilities: { str: 10, dex: 14, con: 14, int: 8, wis: 12, cha: 17 },
    savingThrows: { str: false, dex: false, con: false, int: true, wis: true, cha: false },
    skills: { arcana: 1, persuasion: 1 },
    deathSaves: { s1: false, s2: false, s3: false, f1: false, f2: false, f3: false },
    myWeapons: ["Dolch", "Kampfstab"],
    weaponMeta: {},
    mySpells: ["Magisches Geschoss", "Brennende Hände", "Nebelschritt", "Unsichtbarkeit"],
    feats: [
      { name: "Dunkelsicht", summary: "Siehst im Dunkeln bis 18 m als Graustufen." },
      { name: "Gnomenschläue", summary: "Vorteil bei INT-, WEI- und CHA-Rettungswürfen." },
      { name: "Tüftler (Felsengnom)", summary: "Kannst winzige Uhrwerk-Geräte bauen." }
    ],
    coinGP: 20, coinSP: 0, coinCP: 0,
    sessionNotes: "3x Unidentifizierte Zauberrollen, Gezeitenkompass",
    usedSlots: [0,0,0,0,0,0,0,0,0],
    selectedTermId: "rettungswurf",
    sessions: [
      {
        id: "sess_fixit_1",
        title: "Sitzung 1 – Aufbruch & Gezeitenkompass",
        date: "2026-12-28",
        location: "Hafen / Küste",
        npcs: "Hafenmeister, Gezeiten-Boten",
        quests: "3x unidentifizierte Zauberrollen prüfen.",
        summary: "Fixit (Stufe 3) hat seine Ausrüstung sortiert und die ersten Hinweise notiert."
      }
    ],
    activeSessionId: "sess_fixit_1"
  };
}

function makeDefaultCharacter(name = "Held 1", className = "Waldläufer", casterType = "half") {
  const sid = "sess_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5);
  return {
    id: "char_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    charName: name,
    charClassName: className,
    charLevel: 1,
    charSpecies: "",
    charBackground: "",
    casterType,
    spellAbility: casterType === "warlock" ? "cha" : (casterType === "half" ? "wis" : "int"),
    charXP: "",
    charAC: 12,
    charSpeed: "9 m",
    charHP: 12,
    charHPMax: 12,
    charHPTemp: 0,
    hitDiceDie: inferHitDieSize({ charClassName: className }),
    hitDiceMax: 1,
    hitDiceRemaining: 1,
    concentration: { active: false, spell: "" },
    charInspiration: false,
    abilities: { str: 12, dex: 16, con: 14, int: 10, wis: 14, cha: 10 },
    savingThrows: { str: true, dex: true, con: false, int: false, wis: false, cha: false },
    skills: { perception: 1, stealth: 1 },
    deathSaves: { s1: false, s2: false, s3: false, f1: false, f2: false, f3: false },
    myWeapons: ["Langbogen", "Kurzschwert"],
    weaponMeta: {},
    mySpells: ["Magisches Geschoss", "Heilendes Wort"],
    feats: [
      { name: "Waffenmeisterschaft (2024)", summary: "Besondere Taktiken für deine ausgerüsteten Waffen." },
      { name: "Dunkelsicht", summary: "Siehst im Dunkeln bis 18 m als Graustufen." }
    ],
    coinGP: 15, coinSP: 0, coinCP: 0,
    sessionNotes: "",
    usedSlots: [0,0,0,0,0,0,0,0,0],
    selectedTermId: "rettungswurf",
    sessions: [
      { id: sid, title: "Sitzung 1", date: new Date().toISOString().slice(0, 10), location: "", npcs: "", quests: "", summary: "" }
    ],
    activeSessionId: sid
  };
}

let store = {
  activeId: "fixit",
  characters: [
    makeFixitCharacter(),
    makeDefaultCharacter("Thalion", "Waldläufer", "half"),
    makeDefaultCharacter("Lyra", "Magierin", "full")
  ]
};

function getAllSpells() {
  const custom = Array.isArray(store.customSpells) ? store.customSpells : [];
  return [...SPELLS_DE, ...custom];
}
function getChar() {
  return store.characters.find((c) => c.id === store.activeId) || store.characters[0];
}
function mod(score) { return Math.floor(((parseInt(score, 10) || 10) - 10) / 2); }
function fmtMod(m) { return m >= 0 ? "+" + m : String(m); }
function profBonus(level) {
  const l = Math.max(1, Math.min(20, parseInt(level, 10) || 1));
  return Math.ceil(l / 4) + 1;
}
function esc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function initials(name) {
  const clean = String(name || "DN").replace(/[^A-Za-zÄÖÜäöüß0-9\s]/g, " ").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || parts[0]?.[1] || "")).toUpperCase() || "DN";
}

function repairStoreData() {
  const log = [];
  if (!Array.isArray(store.customSpells)) store.customSpells = [];
  if (!Array.isArray(store.characters) || store.characters.length === 0) {
    store.characters = [makeFixitCharacter()];
    log.push("• Keine Charaktere gefunden → Fixit angelegt.");
  }
  store.characters = store.characters.map((c, idx) => {
    const base = makeDefaultCharacter("Held " + (idx + 1), "", "full");
    const merged = { ...base, ...c };
    merged.charHPMax = Math.max(1, parseInt(merged.charHPMax, 10) || base.charHPMax);
    merged.charHP = Math.max(0, Math.min(merged.charHPMax, parseInt(merged.charHP, 10) || 0));
    merged.charHPTemp = Math.max(0, parseInt(merged.charHPTemp, 10) || 0);
    merged.charSpeed = String(merged.charSpeed ?? base.charSpeed).trim() || base.charSpeed;
    merged.abilities = { ...base.abilities, ...(c.abilities || {}) };
    merged.savingThrows = { ...base.savingThrows, ...(c.savingThrows || {}) };
    merged.skills = { ...(c.skills || {}) };
    merged.deathSaves = { ...base.deathSaves, ...(c.deathSaves || {}) };
    merged.myWeapons = Array.isArray(c.myWeapons) ? c.myWeapons : [];
    merged.mySpells = Array.isArray(c.mySpells) ? c.mySpells : [];
    merged.feats = Array.isArray(c.feats) ? c.feats : [];
    merged.savingThrowOverrides = (c.savingThrowOverrides && typeof c.savingThrowOverrides === "object") ? c.savingThrowOverrides : {};
    merged.skillOverrides = (c.skillOverrides && typeof c.skillOverrides === "object") ? c.skillOverrides : {};
    ensureCombatFields(merged, base);
    if (!Array.isArray(c.usedSlots) || c.usedSlots.length !== 9) {
      merged.usedSlots = [0,0,0,0,0,0,0,0,0];
      log.push(`• Zauberplätze bei '${merged.charName}' repariert.`);
    } else {
      merged.usedSlots = c.usedSlots.map((n) => Math.max(0, parseInt(n, 10) || 0));
    }
    if (!Array.isArray(merged.sessions) || merged.sessions.length === 0) {
      const sid = "sess_" + merged.id + "_1";
      merged.sessions = [{ id: sid, title: "Sitzung 1", date: new Date().toISOString().slice(0, 10), location: "", npcs: "", quests: "", summary: "" }];
      merged.activeSessionId = sid;
    } else if (!merged.sessions.some((s) => s.id === merged.activeSessionId)) {
      merged.activeSessionId = merged.sessions[0].id;
    }
    return merged;
  });
  if (!store.characters.some((c) => c.id === store.activeId)) store.activeId = store.characters[0].id;
  if (log.length === 0) log.push("✓ Alles sauber – keine Fehler gefunden.");
  return log.join("\n");
}

function loadState() {
  if (location.hash.startsWith("#data=")) {
    try {
      const encoded = location.hash.slice(6);
      const imported = JSON.parse(decodeURIComponent(escape(atob(encoded))));
      const charObj = { ...makeDefaultCharacter("Importiert"), ...imported, id: "char_" + Date.now() };
      store.characters.unshift(charObj);
      store.activeId = charObj.id;
      repairStoreData();
      saveState(false);
      history.replaceState(null, "", location.pathname + location.search);
      showToast("Charakter importiert");
      return;
    } catch (e) {}
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.characters)) store = parsed;
    }
  } catch (e) {}
  repairStoreData();
}

function saveState(toast = false) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    const el = document.getElementById("saveStatus");
    if (el) {
      el.textContent = "Gespeichert ✓";
      setTimeout(() => (el.textContent = "Lokal gespeichert"), 1200);
    }
    if (toast) showToast("Gespeichert");
  } catch (e) {}
}

function updateNetworkPill() {
  const el = document.getElementById("netStatusPill");
  if (!el) return;
  const online = navigator.onLine;
  el.textContent = online ? "Online" : "Offline";
  el.classList.toggle("offline", !online);
}

function renderVersionUI() {
  ["headerVersionTag", "syncVersionBadge"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = APP_VERSION;
  });
  const ust = document.getElementById("updateStatusText");
  if (ust) ust.textContent = `Aktive Version: ${APP_VERSION}`;
  const ft = document.getElementById("footerVersionText");
  if (ft) ft.textContent = `D&D 5e (2024) Charakterbogen ${APP_VERSION} • Fan-Projekt • Lokaler Speicher`;
  const last = localStorage.getItem(LAST_BACKUP_KEY);
  const lb = document.getElementById("lastBackupLabel");
  if (lb) lb.textContent = last ? `Letztes Backup: ${last}` : "Letztes Backup: noch keines";
}

function renderCharSelect() {
  const sel = document.getElementById("heroCharSelect");
  if (!sel) return;
  sel.innerHTML = store.characters.map((c) =>
    `<option value="${esc(c.id)}" ${c.id === store.activeId ? "selected" : ""}>${esc(c.charName || "Unbenannt")} (St. ${c.charLevel || 1})</option>`
  ).join("");
}

function renderArmorOverview() {
  const tbody = document.getElementById("armorTableBody");
  if (!tbody) return;
  tbody.innerHTML = ARMOR_OVERVIEW_DE.map((a) => `
    <tr>
      <td style="padding:0.4rem;"><strong>${esc(a.type)}</strong></td>
      <td style="padding:0.4rem;">${esc(a.formula)}</td>
      <td style="padding:0.4rem;">${esc(a.strReq)}</td>
      <td style="padding:0.4rem;">${esc(a.stealth)}</td>
      <td style="padding:0.4rem;">${esc(a.donDoff)}</td>
    </tr>
  `).join("");
}

function noteDamage(c, dmg) {
  if (c.concentration?.active) c.pendingDmg = (c.pendingDmg || 0) + dmg;
}

// Hinweise bei 0 TP und bei Schaden während Konzentration
function renderHpHelp(c) {
  const box = document.getElementById("hpHelp");
  const hp = parseInt(c.charHP, 10) || 0;
  const ds = c.deathSaves;
  let changed = false;
  if (hp > 0 && Object.values(ds).some(Boolean)) {
    Object.keys(ds).forEach((k) => { ds[k] = false; });
    changed = true;
  }
  if (c.concentration?.active && hp <= 0) { c.concentration = { active: false, spell: "" }; changed = true; }
  if (!c.concentration?.active && c.pendingDmg) { c.pendingDmg = 0; changed = true; }
  Object.keys(ds).forEach((k) => { const el = document.getElementById("ds" + k.toUpperCase()); if (el) el.checked = !!ds[k]; });
  if (changed) saveState();
  if (!box) return;
  let html = "";
  if (hp <= 0) {
    const ok = [ds.s1, ds.s2, ds.s3].filter(Boolean).length;
    const bad = [ds.f1, ds.f2, ds.f3].filter(Boolean).length;
    if (bad >= 3) html = "<strong>3 Fehlschläge: Dein Charakter ist gestorben.</strong>";
    else if (ok >= 3) html = "<strong>Stabil.</strong> Du bleibst bei 0 TP bewusstlos, würfelst aber nicht mehr. Neuer Schaden beendet das.";
    else html = `<strong>0 TP: Du bist bewusstlos.</strong> Wirf zu Beginn deines Zuges 1W20 ohne Bonus: ab 10 Erfolg, darunter Fehlschlag. Eine 1 zählt doppelt, bei einer 20 hast du 1 TP. Schaden = 1 Fehlschlag (kritisch: 2). Stand: ${ok}/3 Erfolge, ${bad}/3 Fehlschläge. <button type="button" class="btn-mini" data-help="saves">Zu den Kästchen</button>`;
  } else if (c.pendingDmg) {
    const sg = Math.min(30, Math.max(10, Math.floor(c.pendingDmg / 2)));
    html = `<strong>Konzentration prüfen:</strong> ${c.pendingDmg} Schaden, KON-Rettungswurf gegen <strong>SG ${sg}</strong>. Tippe erst, wenn der ganze Treffer abgezogen ist. <button type="button" class="btn-mini" data-help="keep">Geschafft</button> <button type="button" class="btn-mini" data-help="lose">Misslungen</button>`;
  }
  box.innerHTML = html;
  box.hidden = !html;
}

function renderHeaderAndStats() {
  const c = getChar();
  renderHpHelp(c);
  const lvl = Math.max(1, Math.min(20, parseInt(c.charLevel, 10) || 1));
  const pb = profBonus(lvl);
  const init = mod(c.abilities.dex);
  const hp = parseInt(c.charHP, 10) || 0;
  const hpMax = Math.max(1, parseInt(c.charHPMax, 10) || 1);
  const hpTemp = Math.max(0, parseInt(c.charHPTemp, 10) || 0);
  const pct = Math.max(0, Math.min(100, (hp / hpMax) * 100));
  const percRank = c.skills?.perception || 0;
  const passivePerc = 10 + mod(c.abilities.wis) + percRank * pb;

  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setText("heroAvatar", initials(c.charName));
  setText("heroMetaLine", [c.charSpecies, `${c.charClassName || "Held"} Stufe ${lvl}`, c.charBackground].filter(Boolean).join(" • "));
  setText("heroHpMaxLabel", `Max: ${hpMax}`);
  setText("heroHpDisplay", `${hp} / ${hpMax}`);
  setText("heroHpTemp", hpTemp > 0 ? `+${hpTemp}` : "0");
  setText("heroSpeed", c.charSpeed || "9 m");
  const bar = document.getElementById("heroHpBar");
  if (bar) bar.style.width = `${pct}%`;
  setText("heroAC", `🛡️ ${c.charAC ?? 12}`);
  setText("computedInit", fmtMod(init));
  setText("computedProf", fmtMod(pb));
  setText("heroPassivePerc", String(passivePerc));
  setText("headerCharBadge", `${c.charName || "Charakter"} • St. ${lvl} • ÜB ${fmtMod(pb)}`);
}

function renderSpellAndCombatMeta() {
  const c = getChar();
  const lvl = Math.max(1, Math.min(20, parseInt(c.charLevel, 10) || 1));
  const pb = profBonus(lvl);
  const spellAb = inferSpellAbility(c);
  const abMod = mod(c.abilities?.[spellAb] ?? 10);

  const dc = Number.isFinite(c.spellDcOverride) ? c.spellDcOverride : (8 + pb + abMod);
  const atk = Number.isFinite(c.spellAtkOverride) ? c.spellAtkOverride : (pb + abMod);

  const sel = document.getElementById("spellAbilitySelect");
  if (sel) sel.value = spellAb;
  const dcEl = document.getElementById("spellSaveDCVal");
  if (dcEl) dcEl.textContent = String(dc);
  const atkEl = document.getElementById("spellAttackVal");
  if (atkEl) atkEl.textContent = fmtMod(atk);

  const hdEl = document.getElementById("hitDiceVal");
  if (hdEl) hdEl.textContent = `${c.hitDiceRemaining}/${c.hitDiceMax} W${c.hitDiceDie}`;

  const concChk = document.getElementById("concentrationActive");
  const concInp = document.getElementById("concentrationSpell");
  const concHint = document.getElementById("concentrationHint");
  if (concChk) concChk.checked = !!c.concentration?.active;
  if (concInp) concInp.value = c.concentration?.spell || "";
  if (concHint) concHint.hidden = !c.concentration?.active;
}

function renderAbilities() {
  const c = getChar();
  const container = document.getElementById("abilityCards");
  if (!container) return;
  container.innerHTML = "";
  ABILITIES_DE.forEach((ab) => {
    const val = c.abilities[ab.key] ?? 10;
    const card = document.createElement("div");
    card.className = "ability-card";
    card.innerHTML = `
      <div class="ability-name">${ab.name}</div>
      <div class="ability-mod" id="mod-${ab.key}">${fmtMod(mod(val))}</div>
      <input type="number" min="1" max="30" value="${val}" aria-label="${ab.name}" />
    `;
    card.querySelector("input").addEventListener("input", (e) => {
      c.abilities[ab.key] = parseInt(e.target.value, 10) || 10;
      const modEl = document.getElementById("mod-" + ab.key);
      if (modEl) modEl.textContent = fmtMod(mod(c.abilities[ab.key]));
      saveState();
      renderHeaderAndStats();
      renderSpellAndCombatMeta();
      renderSavingThrows();
      renderSkills();
      renderMyWeapons();
    });
    container.appendChild(card);
  });
}

function renderCheckJumpDropdown() {
  const c = getChar();
  const pb = profBonus(c.charLevel);
  const sel = document.getElementById("checkJumpSelect");
  if (!sel) return;
  const saveOpts = ABILITIES_DE.map((ab) => {
    const total = mod(c.abilities[ab.key]) + (c.savingThrows[ab.key] ? pb : 0);
    return `<option value="save:${ab.key}">Rettung: ${ab.name} (${fmtMod(total)})</option>`;
  });
  const skillOpts = SKILLS_DE.map((sk) => {
    const total = mod(c.abilities[sk.ability]) + (c.skills[sk.key] || 0) * pb;
    return `<option value="skill:${sk.key}">${sk.name} (${fmtMod(total)})</option>`;
  });
  sel.innerHTML = `<option value="">Schnellauswahl…</option><optgroup label="Rettungswürfe">${saveOpts.join("")}</optgroup><optgroup label="Fertigkeiten">${skillOpts.join("")}</optgroup>`;
}

function renderSavingThrows() {
  const c = getChar();
  const pb = profBonus(c.charLevel);
  const el = document.getElementById("savingThrowsList");
  if (!el) return;
  el.innerHTML = "";
  c.savingThrowOverrides = c.savingThrowOverrides || {};

  ABILITIES_DE.forEach((ab) => {
    const isProf = !!c.savingThrows[ab.key];
    const autoTotal = mod(c.abilities[ab.key]) + (isProf ? pb : 0);
    const hasOverride = Object.prototype.hasOwnProperty.call(c.savingThrowOverrides, ab.key) && c.savingThrowOverrides[ab.key] !== "" && c.savingThrowOverrides[ab.key] !== null;
    const total = hasOverride ? (parseInt(c.savingThrowOverrides[ab.key], 10) || 0) : autoTotal;

    const row = document.createElement("div");
    row.className = "check-row";
    row.tabIndex = 0;
    row.setAttribute("role", "button");
    row.dataset.checkKey = `save:${ab.key}`;
    row.innerHTML = `
      <div class="check-left">
        <span class="prof-dot">${isProf ? "●" : "○"}</span>
        <span>${ab.name}</span>
      </div>
      <div class="check-right">
        ${hasOverride && showManualOverrides
          ? `<input type="number" class="manual-bonus-input" value="${total}" aria-label="${ab.name} Bonus manuell" />`
          : `<span class="check-bonus">${fmtMod(total)}${hasOverride ? " ✎" : ""}</span>`
        }
        ${showManualOverrides ? `<button type="button" class="btn-mini ${hasOverride ? "active" : ""}">${hasOverride ? "Auto" : "✎"}</button>` : ""}
      </div>
    `;
    row.querySelector(".check-left").addEventListener("click", () => {
      c.savingThrows[ab.key] = !c.savingThrows[ab.key];
      saveState(); renderSavingThrows(); renderCheckJumpDropdown();
    });
    const inp = row.querySelector(".manual-bonus-input");
    if (inp) {
      inp.addEventListener("click", (e) => e.stopPropagation());
      inp.addEventListener("input", (e) => { c.savingThrowOverrides[ab.key] = parseInt(e.target.value, 10) || 0; saveState(); });
    }
    const mini = row.querySelector(".btn-mini");
    if (mini) {
      mini.addEventListener("click", (e) => {
        e.stopPropagation();
        if (hasOverride) delete c.savingThrowOverrides[ab.key];
        else c.savingThrowOverrides[ab.key] = autoTotal;
        saveState(); renderSavingThrows(); renderCheckJumpDropdown();
      });
    }
    el.appendChild(row);
  });
}

function renderSkills() {
  const c = getChar();
  const pb = profBonus(c.charLevel);
  const q = (document.getElementById("skillSearch")?.value || "").toLowerCase().trim();
  const el = document.getElementById("skillsList");
  const banner = document.getElementById("skillLookupBanner");
  if (!el) return;
  el.innerHTML = "";
  c.skillOverrides = c.skillOverrides || {};

  const matches = SKILLS_DE.filter((sk) => {
    if (!q) return true;
    const abObj = ABILITIES_DE.find((a) => a.key === sk.ability);
    const enAlias = SKILL_EN_ALIASES[sk.key] || "";
    return (sk.name + " " + enAlias + " " + abObj.name + " " + abObj.short).toLowerCase().includes(q);
  });

  if (banner) {
    if (q && matches.length > 0) {
      const top = matches[0];
      const abObj = ABILITIES_DE.find((a) => a.key === top.ability);
      const rank = c.skills[top.key] || 0;
      const autoTotal = mod(c.abilities[top.key]) + rank * pb;
      const hasOverride = Object.prototype.hasOwnProperty.call(c.skillOverrides, top.key) && c.skillOverrides[top.key] !== "" && c.skillOverrides[top.key] !== null;
      const total = hasOverride ? (parseInt(c.skillOverrides[top.key], 10) || 0) : autoTotal;
      banner.classList.add("visible");
      banner.innerHTML = `<span>🎲 <strong>${top.name}</strong> → <strong>${abObj.name}</strong> (${abObj.short})</span><span class="check-bonus">W20 ${fmtMod(total)}</span>`;
    } else if (q) {
      banner.classList.add("visible");
      banner.innerHTML = `<span>Keine Fertigkeit für „${esc(q)}“ gefunden.</span>`;
    } else {
      banner.classList.remove("visible");
      banner.innerHTML = "";
    }
  }

  matches.forEach((sk) => {
    const rank = c.skills[sk.key] || 0;
    const abObj = ABILITIES_DE.find((a) => a.key === sk.ability);
    const autoTotal = mod(c.abilities[sk.ability]) + rank * pb;
    const hasOverride = Object.prototype.hasOwnProperty.call(c.skillOverrides, sk.key) && c.skillOverrides[sk.key] !== "" && c.skillOverrides[sk.key] !== null;
    const total = hasOverride ? (parseInt(c.skillOverrides[sk.key], 10) || 0) : autoTotal;
    const icon = rank === 2 ? "◆" : (rank === 1 ? "●" : "○");

    const row = document.createElement("div");
    row.className = "check-row";
    row.tabIndex = 0;
    row.setAttribute("role", "button");
    row.dataset.checkKey = `skill:${sk.key}`;
    row.innerHTML = `
      <div class="check-left">
        <span class="prof-dot">${icon}</span>
        <span>${sk.name} <span class="ability-tag">(${abObj.short})</span></span>
      </div>
      <div class="check-right">
        ${hasOverride && showManualOverrides
          ? `<input type="number" class="manual-bonus-input" value="${total}" aria-label="${sk.name} Bonus manuell" />`
          : `<span class="check-bonus">${fmtMod(total)}${hasOverride ? " ✎" : ""}</span>`
        }
        ${showManualOverrides ? `<button type="button" class="btn-mini ${hasOverride ? "active" : ""}">${hasOverride ? "Auto" : "✎"}</button>` : ""}
      </div>
    `;
    row.querySelector(".check-left").addEventListener("click", () => {
      c.skills[sk.key] = (rank + 1) % 3;
      saveState(); renderSkills(); renderHeaderAndStats(); renderCheckJumpDropdown();
    });
    const inp = row.querySelector(".manual-bonus-input");
    if (inp) {
      inp.addEventListener("click", (e) => e.stopPropagation());
      inp.addEventListener("input", (e) => { c.skillOverrides[sk.key] = parseInt(e.target.value, 10) || 0; saveState(); });
    }
    const mini = row.querySelector(".btn-mini");
    if (mini) {
      mini.addEventListener("click", (e) => {
        e.stopPropagation();
        if (hasOverride) delete c.skillOverrides[sk.key];
        else c.skillOverrides[sk.key] = autoTotal;
        saveState(); renderSkills(); renderCheckJumpDropdown();
      });
    }
    el.appendChild(row);
  });
}

function openSpellModal(spellName) {
  const s = getAllSpells().find((x) => x.name === spellName);
  if (!s) return;

  const c = getChar();
  const lvl = Math.max(1, Math.min(20, parseInt(c.charLevel, 10) || 1));
  const pb = profBonus(lvl);
  const spellAb = inferSpellAbility(c);
  const abMod = mod(c.abilities?.[spellAb] ?? 10);
  const dc = Number.isFinite(c.spellDcOverride) ? c.spellDcOverride : (8 + pb + abMod);
  const atk = Number.isFinite(c.spellAtkOverride) ? c.spellAtkOverride : (pb + abMod);

  const fullText = `${s.desc || ""} ${s.short || ""}`.toLowerCase();
  const needsAttack = /angriff|trefferwurf|strahl|geschoss/.test(fullText);
  const needsSave = /rettungswurf|sg\b|ausweichen|hält stand/.test(fullText);
  const needsConc = /konzentration/.test(fullText);

  const checks = [];
  if (needsAttack) checks.push(`Angriffswurf: W20 ${fmtMod(atk)}`);
  if (needsSave) checks.push(`Ziel würfelt Rettungswurf gegen SG ${dc}`);
  if (checks.length === 0) checks.push("Meist kein Wurf nötig – Effekt tritt direkt ein");
  if (needsConc) checks.push("Konzentration halten (bei Schaden KON-Rettungswurf)");

  const slotHint = s.level === 0
    ? "Zaubertrick (kein Zauberplatz nötig)"
    : (c.casterType === "warlock"
      ? "Paktmagie (Hexenmeister): Skaliert mit deinem Paktplatz-Grad bei Kurzer Rast."
      : "Normale Zauberplätze (Lange Rast).");

  document.getElementById("modalSpellTitle").textContent = s.name;
  document.getElementById("modalSpellMeta").textContent =
    (s.level === 0 ? "Zaubertrick" : "Grad " + s.level) +
    " • " + (s.school || "Magie") +
    " • " + slotHint;

  const compEl = document.getElementById("modalSpellComponentsHint");
  if (compEl) {
    const exp = explainComponents(s.components);
    compEl.textContent = s.components ? `Komponenten (${s.components}): ${exp}` : "";
    compEl.hidden = !exp;
  }

  document.getElementById("modalSpellDice").textContent = s.dice || "Effekt";
  document.getElementById("modalSpellTiming").textContent =
    `Zeit: ${s.cast || "–"} • Reichweite: ${s.range || "–"} • Dauer: ${s.duration || "–"}`;

  const quickEl = document.getElementById("modalSpellQuickCheck");
  if (quickEl) quickEl.textContent = checks.join(" • ");

  document.getElementById("modalSpellDesc").textContent = s.desc || s.short || "Keine Beschreibung hinterlegt.";

  const higherEl = document.getElementById("modalSpellHigher");
  const higherBox = document.getElementById("modalSpellHigherBox");
  const higherBtn = document.getElementById("toggleSpellHigherBtn");
  if (higherEl) {
    higherEl.textContent =
      s.higher ||
      (s.level === 0
        ? "Zaubertricks skalieren mit deiner Charakterstufe (z. B. Stufe 5, 11, 17) – verbrauchen keinen Zauberplatz."
        : "Wenn du einen höheren Zauberplatz nutzt, frag die Spielleitung nach Zusatzwürfeln oder mehr Zielen.");
  }
  if (higherBox) higherBox.hidden = !showSpellHigherTip;
  if (higherBtn) {
    higherBtn.setAttribute("aria-expanded", String(showSpellHigherTip));
    higherBtn.textContent = showSpellHigherTip
      ? "⬆️ Höherer Zauberplatz / Tipp ausblenden"
      : "⬆️ Höherer Zauberplatz / Tipp anzeigen";
  }

  document.getElementById("spellModal").hidden = false;
}

function renderSheetSpells() {
  const c = getChar();
  const picker = document.getElementById("sheetSpellPicker");
  if (picker) {
    picker.innerHTML = getAllSpells().map((s) => `<option value="${esc(s.name)}">${esc(s.name)} (${s.level === 0 ? "Trick" : "Grad " + s.level})</option>`).join("");
  }
  const maxArr = getMaxSlotsFor(c.casterType, c.charLevel);
  const list = document.getElementById("sheetSpellsList");
  if (!list) return;
  list.innerHTML = "";
  if (!c.mySpells || c.mySpells.length === 0) {
    list.innerHTML = `<p class="hint">Noch keine Zauber ausgewählt.</p>`;
    return;
  }
  c.mySpells.forEach((sName, idx) => {
    const s = getAllSpells().find((x) => x.name === sName);
    if (!s) return;
    const card = document.createElement("div");
    card.className = "sheet-spell-card";
    let actionHtml = `<button type="button" class="btn-cast btn-cantrip">✨ Trick wirken</button>`;
    if (s.level > 0) {
      const opts = [];
      for (let g = s.level; g <= 9; g++) {
        const max = maxArr[g - 1];
        const rem = max - Math.min(c.usedSlots[g - 1] || 0, max);
        if (max > 0) opts.push(`<option value="${g}" ${rem === 0 ? "disabled" : ""}>Grad ${g} (${rem}/${max})</option>`);
      }
      const hasAny = opts.some((o) => !o.includes("disabled"));
      actionHtml = opts.length
        ? `<select class="cast-select">${opts.join("")}</select><button type="button" class="btn-cast" ${hasAny ? "" : "disabled"}>⚡ Wirken</button>`
        : `<button type="button" class="btn-cast" disabled>Kein Platz</button>`;
    }
    card.innerHTML = `
      <div>
        <div class="sheet-spell-top"><strong>${esc(s.name)}</strong><button type="button" class="spell-link-btn">Details →</button></div>
        <div class="item-meta">${s.level === 0 ? "Zaubertrick" : "Grad " + s.level} • ${esc(s.dice)} • ${esc(s.cast)}</div>
        <p class="sheet-spell-short">${esc(s.short)}</p>
      </div>
      <div class="cast-row">${actionHtml}<button type="button" class="btn-danger">✕</button></div>
    `;
    card.querySelector(".spell-link-btn").addEventListener("click", () => openSpellModal(s.name));
    card.querySelector(".btn-danger").addEventListener("click", () => { c.mySpells.splice(idx, 1); saveState(true); renderSheetSpells(); });
    const castBtn = card.querySelector(".btn-cast");
    const sel = card.querySelector(".cast-select");
    if (castBtn && s.level > 0 && sel) {
      castBtn.addEventListener("click", () => {
        const gIdx = parseInt(sel.value, 10) - 1;
        if ((c.usedSlots[gIdx] || 0) < maxArr[gIdx]) {
          c.usedSlots[gIdx] = (c.usedSlots[gIdx] || 0) + 1;
          saveState(true); renderSlots(); renderSheetSpells(); renderSpells();
        }
      });
    } else if (castBtn && s.level === 0) {
      castBtn.addEventListener("click", () => showToast(`${s.name} gewirkt`));
    }
    list.appendChild(card);
  });
}

function renderFeats() {
  const c = getChar();
  const el = document.getElementById("featsList");
  if (!el) return;
  el.innerHTML = "";
  (c.feats || []).forEach((f, idx) => {
    const row = document.createElement("div");
    row.className = "feat-item";
    row.innerHTML = `<div><strong>${esc(f.name)}</strong><span class="feat-summary">${esc(f.summary || "")}</span></div><button type="button" class="btn-danger">✕</button>`;
    row.querySelector("button").addEventListener("click", () => { c.feats.splice(idx, 1); saveState(true); renderFeats(); });
    el.appendChild(row);
  });
}

function renderMyWeapons() {
  const c = getChar();
  const el = document.getElementById("myWeaponsList");
  if (!el) return;
  const pb = profBonus(c.charLevel);
  el.innerHTML = "";
  c.weaponMeta = c.weaponMeta || {};

  (c.myWeapons || []).forEach((wName, idx) => {
    const w = WEAPONS_DE.find((x) => x.name === wName);
    if (!w) return;
    const finesse = isFinesseWeapon(w);
    const meta = c.weaponMeta[wName] || {
      proficient: true,
      ability: finesse ? (mod(c.abilities.dex) >= mod(c.abilities.str) ? "dex" : "str") : "str",
      bonus: 0
    };
    const abMod = mod(c.abilities?.[meta.ability] ?? 10);
    const bonus = parseInt(meta.bonus, 10) || 0;
    const atkMod = abMod + (meta.proficient ? pb : 0) + bonus;
    const dmgMod = abMod + bonus;
    const dice = parseDamageDice(w.damage);

    const item = document.createElement("div");
    item.className = "my-weapon-item";
    item.innerHTML = `
      <div style="flex:1;min-width:0;">
        <strong>${esc(w.name)}</strong> • Angriff <strong>${fmtMod(atkMod)}</strong> • Schaden <strong>${esc(dice)} ${fmtMod(dmgMod)}</strong>
        <div class="my-weapon-meta">Meisterschaft: ${esc(w.mastery)} • ${esc(w.properties)}</div>
        <div class="cast-row mt-05" style="gap:0.4rem;flex-wrap:wrap;">
          <label class="toggle-label"><input type="checkbox" class="w-prof" ${meta.proficient ? "checked" : ""} /> Geübt</label>
          <select class="w-ab" aria-label="Attribut für ${esc(w.name)}">
            <option value="str" ${meta.ability === "str" ? "selected" : ""}>STR</option>
            <option value="dex" ${meta.ability === "dex" ? "selected" : ""}>DEX</option>
          </select>
          <input type="number" class="w-bonus" value="${bonus}" title="Magischer Bonus" style="width:4.5rem;max-width:100%;" />
        </div>
      </div>
      <button type="button" class="btn-danger">✕</button>
    `;

    const saveMeta = () => {
      c.weaponMeta[wName] = {
        proficient: item.querySelector(".w-prof").checked,
        ability: item.querySelector(".w-ab").value,
        bonus: parseInt(item.querySelector(".w-bonus").value, 10) || 0
      };
      saveState();
      renderMyWeapons();
    };

    item.querySelector(".w-prof").addEventListener("change", saveMeta);
    item.querySelector(".w-ab").addEventListener("change", saveMeta);
    item.querySelector(".w-bonus").addEventListener("change", saveMeta);
    item.querySelector(".btn-danger").addEventListener("click", () => {
      c.myWeapons.splice(idx, 1);
      saveState(true);
      renderMyWeapons();
    });
    el.appendChild(item);
  });
}

function getHighestSpellLevel() {
  const maxArr = getMaxSlotsFor(getChar().casterType, getChar().charLevel);
  let h = 0;
  for (let i = 0; i < maxArr.length; i++) if (maxArr[i] > 0) h = i + 1;
  return h;
}

function renderSlots() {
  const c = getChar();
  const container = document.getElementById("slotsContainer");
  const preview = document.getElementById("sheetSlotsPreview");
  if (!container || !preview) return;
  container.innerHTML = ""; preview.innerHTML = "";
  const maxArr = getMaxSlotsFor(c.casterType, c.charLevel);
  if (c.casterType === "none") {
    container.innerHTML = `<p class="hint">Keine Zauberplätze.</p>`;
    preview.innerHTML = `<span class="hint">Kein Zauberwirker</span>`;
    return;
  }
  for (let i = 0; i < 9; i++) {
    const max = maxArr[i];
    if (max <= 0) continue;
    const rem = max - Math.min(c.usedSlots[i] || 0, max);
    const pill = document.createElement("span");
    pill.className = "mini-slot-pill";
    pill.textContent = `Grad ${i + 1}: ${rem}/${max}`;
    preview.appendChild(pill);
    let pips = "";
    for (let p = 0; p < max; p++) pips += `<span class="pip ${p >= rem ? "used" : ""}"></span>`;
    const card = document.createElement("div");
    card.className = "slot-card";
    card.innerHTML = `<div class="slot-title">Grad ${i + 1}</div><div class="slot-count">${rem} / ${max}</div><div class="slot-pips">${pips}</div>`;
    container.appendChild(card);
  }
}

function renderSpells() {
  const c = getChar();
  const q = (document.getElementById("spellSearch")?.value || "").toLowerCase().trim();
  const onlyCastable = !!document.getElementById("onlyCastableToggle")?.checked;
  const highestAllowed = getHighestSpellLevel();
  const list = document.getElementById("spellList");
  const countHint = document.getElementById("spellCountHint");
  if (!list) return;
  list.innerHTML = "";
  const all = getAllSpells();
  const filtered = all.filter((s) => {
    const ok = !q || (s.name + " " + s.school + " " + s.short + " " + s.desc + " " + (s.dice || "")).toLowerCase().includes(q);
    if (!ok) return false;
    return !onlyCastable || s.level === 0 || (c.casterType !== "none" && s.level <= highestAllowed);
  });
  if (countHint) countHint.textContent = `${filtered.length} von ${all.length} Zaubern angezeigt`;
  filtered.forEach((s) => {
    const onSheet = (c.mySpells || []).includes(s.name);
    const el = document.createElement("article");
    el.className = "item-card";
    el.innerHTML = `
      <div>
        <h3>${esc(s.name)}</h3>
        <div class="item-meta">${s.level === 0 ? "Zaubertrick" : "Grad " + s.level} • ${esc(s.school)} • ${esc(s.cast || "")}</div>
        <span class="item-pill">${esc(s.dice || "Effekt")}</span>
        <p>${esc(s.short)}</p>
      </div>
      <div class="cast-row"><button type="button" class="btn-cast ${onSheet ? "btn-cantrip" : ""}">${onSheet ? "✓ Auf Charakterbogen" : "+ Auf Charakterbogen"}</button></div>
    `;
    el.querySelector("button").addEventListener("click", () => {
      if (!onSheet) { c.mySpells.push(s.name); saveState(true); renderSheetSpells(); renderSpells(); }
      else switchTab("sheet");
    });
    list.appendChild(el);
  });
}

function renderWeapons() {
  const c = getChar();
  const q = (document.getElementById("weaponSearch")?.value || "").toLowerCase();
  const list = document.getElementById("weaponList");
  if (!list) return;
  list.innerHTML = "";
  WEAPONS_DE.filter((w) => (w.name + " " + w.category + " " + w.damage + " " + w.mastery + " " + w.properties).toLowerCase().includes(q)).forEach((w) => {
    const el = document.createElement("article");
    el.className = "item-card";
    el.innerHTML = `
      <div>
        <h3>${esc(w.name)}</h3>
        <div class="item-meta">${esc(w.category)} • ${esc(w.weight)} • ${esc(w.cost)}</div>
        <span class="item-pill">Schaden: ${esc(w.damage)}</span>
        <p><strong>Meisterschaft:</strong> ${esc(w.mastery)}</p>
      </div>
      <div class="cast-row"><button type="button" class="btn-cast">+ Auf Charakterbogen</button></div>
    `;
    el.querySelector("button").addEventListener("click", () => {
      if (!c.myWeapons.includes(w.name)) { c.myWeapons.push(w.name); saveState(true); renderMyWeapons(); }
    });
    list.appendChild(el);
  });
}

function renderSessions() {
  const c = getChar();
  const q = (document.getElementById("sessionSearch")?.value || "").toLowerCase().trim();
  const listEl = document.getElementById("sessionList");
  const editorEl = document.getElementById("sessionEditor");
  if (!listEl || !editorEl) return;
  const filtered = (c.sessions || []).filter((s) => !q || [s.title, s.date, s.location, s.npcs, s.quests, s.summary].some((v) => (v || "").toLowerCase().includes(q)));
  listEl.innerHTML = "";
  filtered.forEach((s) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "session-item" + (s.id === c.activeSessionId ? " active" : "");
    btn.innerHTML = `<div class="session-item-top"><span>${esc(s.title || "Sitzung")}</span><span class="session-item-date">${esc(s.date || "")}</span></div><div class="session-item-sub">${esc(s.location || s.summary || "Noch keine Notizen")}</div>`;
    btn.addEventListener("click", () => { c.activeSessionId = s.id; saveState(); renderSessions(); });
    listEl.appendChild(btn);
  });
  const active = (c.sessions || []).find((s) => s.id === c.activeSessionId) || c.sessions[0];
  if (!active) return;
  editorEl.innerHTML = `
    <div class="card-head-row"><strong>Sitzungsnotizen</strong><button type="button" class="btn-danger" id="delSessionBtn">🗑️ Löschen</button></div>
    <div class="session-grid-2">
      <label>Titel<input type="text" id="sessTitle" value="${esc(active.title)}" /></label>
      <label>Datum<input type="date" id="sessDate" value="${esc(active.date)}" /></label>
    </div>
    <div class="session-grid-2">
      <label>Orte<input type="text" id="sessLocation" value="${esc(active.location)}" /></label>
      <label>NPCs<input type="text" id="sessNPCs" value="${esc(active.npcs)}" /></label>
    </div>
    <label>Quests<input type="text" id="sessQuests" value="${esc(active.quests)}" /></label>
    <label>Zusammenfassung<textarea id="sessSummary" rows="7">${esc(active.summary)}</textarea></label>
  `;
  [["sessTitle","title"],["sessDate","date"],["sessLocation","location"],["sessNPCs","npcs"],["sessQuests","quests"],["sessSummary","summary"]].forEach(([id, k]) => {
    document.getElementById(id).addEventListener("input", (e) => { active[k] = e.target.value; saveState(); });
  });
  document.getElementById("delSessionBtn").addEventListener("click", () => {
    if (c.sessions.length <= 1) return showToast("Mindestens 1 Sitzung nötig");
    c.sessions = c.sessions.filter((x) => x.id !== active.id);
    c.activeSessionId = c.sessions[0].id;
    saveState(true); renderSessions();
  });
}

function renderRules() {
  const c = getChar();
  const buttonsEl = document.getElementById("termButtons");
  if (!buttonsEl) return;
  buttonsEl.innerHTML = "";
  RULES_DE.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "term-btn" + (item.id === c.selectedTermId ? " active" : "");
    btn.textContent = item.title;
    btn.addEventListener("click", () => { c.selectedTermId = item.id; saveState(); renderRules(); });
    buttonsEl.appendChild(btn);
  });
  const current = RULES_DE.find((r) => r.id === c.selectedTermId) || RULES_DE[0];
  document.getElementById("detailDice").textContent = current.dice;
  document.getElementById("detailTitle").textContent = current.title;
  document.getElementById("detailSummary").textContent = current.summary;
  document.getElementById("detailStep").textContent = current.step;
  document.getElementById("detailExample").textContent = current.example;
  document.getElementById("detailTip").textContent = current.tip;
}

function switchTab(tabId) {
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabId));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === "tab-" + tabId));
}

function openEditCharModal() {
  const c = getChar();
  document.getElementById("modalCharName").value = c.charName || "";
  document.getElementById("modalCharClassName").value = c.charClassName || "";
  document.getElementById("modalCharLevel").value = c.charLevel || 1;
  document.getElementById("modalCharSpecies").value = c.charSpecies || "";
  document.getElementById("modalCharBackground").value = c.charBackground || "";
  document.getElementById("modalCharHPMax").value = c.charHPMax ?? 18;
  const tempInp = document.getElementById("modalCharHPTemp");
  if (tempInp) tempInp.value = c.charHPTemp ?? 0;
  document.getElementById("modalCharSpeed").value = c.charSpeed || "9 m";
  document.getElementById("modalCharAC").value = c.charAC ?? 12;
  document.getElementById("modalCasterType").value = c.casterType || "full";
  document.getElementById("modalCharXP").value = c.charXP || "";
  document.getElementById("editCharModal").hidden = false;
}

function buildBackupFilename() {
  const c = getChar();
  const slug = (c.charName || "dnd").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "dnd";
  const date = new Date().toISOString().slice(0, 10);
  return `dnd-${slug}-${date}.json`;
}

function recordBackupTimestamp() {
  const ts = new Date().toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" });
  localStorage.setItem(LAST_BACKUP_KEY, ts);
  renderVersionUI();
}

function performShortRest() {
  const c = getChar();
  if (c.casterType === "warlock") {
    c.usedSlots = [0,0,0,0,0,0,0,0,0];
    saveState(true); renderSlots(); renderSpells(); renderSheetSpells();
    showToast("Kurze Rast: Paktmagie aufgefüllt");
  } else {
    showToast("Kurze Rast notiert (Trefferwürfel oben nutzen)");
  }
}

function performLongRest() {
  const c = getChar();
  if ((parseInt(c.charHP, 10) || 0) <= 0) return showToast("Rasten geht erst ab 1 TP");
  c.usedSlots = [0,0,0,0,0,0,0,0,0];
  c.charHP = c.charHPMax;
  c.charHPTemp = 0;
  c.hitDiceRemaining = c.hitDiceMax;
  c.concentration = { active: false, spell: "" };
  saveState(true); initAll();
  showToast("Lange Rast: TP, Zauberplätze & alle Trefferwürfel voll");
}

function showSyncUpdateBox(msg = "Neue App-Version bereit.") {
  const banner = document.getElementById("updateBanner");
  if (banner) banner.hidden = true;
  const text = document.getElementById("syncUpdateText");
  if (text) text.textContent = msg;
  const box = document.getElementById("syncUpdateBox");
  if (box) box.hidden = false;
}

function initServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", async () => {
    try {
      swRegistration = await navigator.serviceWorker.register("./sw.js");
      if (swRegistration.waiting) {
        pendingWorker = swRegistration.waiting;
        showSyncUpdateBox("Neue App-Version bereit.");
      }
      swRegistration.addEventListener("updatefound", () => {
        const nw = swRegistration.installing;
        if (!nw) return;
        nw.addEventListener("statechange", () => {
          if (nw.state === "installed" && navigator.serviceWorker.controller) {
            pendingWorker = nw;
            showSyncUpdateBox("Neue App-Version bereit.");
          }
        });
      });
    } catch (e) {}
  });
}

let inputsBound = false;
function bindInputs() {
  if (inputsBound) return;
  inputsBound = true;

  document.querySelectorAll(".tab-btn").forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));
  document.getElementById("gotoWeaponsBtn")?.addEventListener("click", () => switchTab("weapons"));
  document.getElementById("heroCharSelect")?.addEventListener("change", (e) => { store.activeId = e.target.value; saveState(); initAll(); });

  document.getElementById("spellAbilitySelect")?.addEventListener("change", (e) => {
    getChar().spellAbility = e.target.value;
    saveState();
    renderSpellAndCombatMeta();
  });

  document.getElementById("hitDiceSpendBtn")?.addEventListener("click", () => {
    const c = getChar();
    if (c.hitDiceRemaining <= 0) return showToast("Keine Trefferwürfel mehr übrig");
    if ((parseInt(c.charHP, 10) || 0) <= 0) return showToast("Rasten geht erst ab 1 TP");
    const die = c.hitDiceDie;
    const kon = mod(c.abilities.con);
    const input = prompt(`Wirf 1W${die} und gib das Würfelergebnis ein (ohne KON, ${fmtMod(kon)} rechnet die App dazu):`);
    if (input === null) return;
    const roll = Number(input.trim());
    if (!Number.isInteger(roll) || roll < 1 || roll > die) return showToast(`Bitte eine Zahl von 1 bis ${die} eingeben`);
    const heal = Math.max(1, roll + kon);
    const before = parseInt(c.charHP, 10) || 0;
    c.charHP = Math.min(parseInt(c.charHPMax, 10) || 1, before + heal);
    c.hitDiceRemaining -= 1;
    saveState();
    renderHeaderAndStats();
    renderSpellAndCombatMeta();
    showToast(`+${c.charHP - before} TP geheilt`);
  });

  document.getElementById("hitDiceRefundBtn")?.addEventListener("click", () => {
    const c = getChar();
    if (c.hitDiceRemaining >= c.hitDiceMax) return;
    c.hitDiceRemaining += 1;
    saveState();
    renderSpellAndCombatMeta();
  });

  document.getElementById("concentrationActive")?.addEventListener("change", (e) => {
    const c = getChar();
    c.concentration = c.concentration || { active: false, spell: "" };
    c.concentration.active = e.target.checked;
    saveState();
    renderSpellAndCombatMeta();
  });

  document.getElementById("concentrationSpell")?.addEventListener("input", (e) => {
    const c = getChar();
    c.concentration = c.concentration || { active: false, spell: "" };
    c.concentration.spell = e.target.value;
    saveState();
  });

  document.querySelectorAll("[data-hp-delta]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const c = getChar();
      const delta = parseInt(btn.dataset.hpDelta, 10) || 0;
      const max = Math.max(1, parseInt(c.charHPMax, 10) || 1);
      if (delta < 0) {
        let dmg = Math.abs(delta);
        noteDamage(c, dmg);
        const temp = Math.max(0, parseInt(c.charHPTemp, 10) || 0);
        if (temp > 0) {
          const absorbed = Math.min(temp, dmg);
          c.charHPTemp = temp - absorbed;
          dmg -= absorbed;
        }
        c.charHP = Math.max(0, (parseInt(c.charHP, 10) || 0) - dmg);
      } else {
        c.charHP = Math.max(0, Math.min(max, (parseInt(c.charHP, 10) || 0) + delta));
      }
      saveState(); renderHeaderAndStats();
    });
  });

  document.getElementById("hpHelp")?.addEventListener("click", (e) => {
    const action = e.target.dataset.help;
    if (!action) return;
    if (action === "saves") return document.getElementById("dsS1")?.scrollIntoView({ behavior: "smooth", block: "center" });
    const c = getChar();
    c.pendingDmg = 0;
    if (action === "lose") c.concentration = { active: false, spell: "" };
    saveState();
    renderHeaderAndStats();
    renderSpellAndCombatMeta();
  });

  ["dsS1","dsS2","dsS3","dsF1","dsF2","dsF3"].forEach((id) =>
    document.getElementById(id)?.addEventListener("change", () => setTimeout(renderHeaderAndStats, 0)));
  document.getElementById("concentrationActive")?.addEventListener("change", () => setTimeout(renderHeaderAndStats, 0));

  document.getElementById("heroHpDisplay")?.addEventListener("click", () => {
    const c = getChar();
    const max = Math.max(1, parseInt(c.charHPMax, 10) || 1);
    const input = prompt(`Aktuelle Trefferpunkte (0–${max}):`, String(c.charHP ?? max));
    if (input === null) return;
    const parsed = parseInt(input, 10);
    if (Number.isNaN(parsed)) return;
    const next = Math.max(0, Math.min(max, parsed));
    if (next < c.charHP) noteDamage(c, c.charHP - next);
    c.charHP = next;
    saveState(true); renderHeaderAndStats();
  });

  document.getElementById("heroHpTemp")?.addEventListener("click", () => {
    const c = getChar();
    const input = prompt("Temporäre Trefferpunkte (0 oder höher):", String(c.charHPTemp ?? 0));
    if (input === null) return;
    const parsed = parseInt(input, 10);
    if (Number.isNaN(parsed)) return;
    c.charHPTemp = Math.max(0, parsed);
    saveState(true); renderHeaderAndStats();
  });

  document.getElementById("toggleCombatCheatBtn")?.addEventListener("click", (e) => {
    combatCheatCollapsed = !combatCheatCollapsed;
    const box = document.getElementById("combatCheatCollapse");
    if (box) box.hidden = combatCheatCollapsed;
    e.currentTarget.setAttribute("aria-expanded", String(!combatCheatCollapsed));
    e.currentTarget.textContent = combatCheatCollapsed ? "Aufklappen" : "Einklappen";
  });

  document.getElementById("toggleSpellHigherBtn")?.addEventListener("click", (e) => {
    showSpellHigherTip = !showSpellHigherTip;
    const box = document.getElementById("modalSpellHigherBox");
    if (box) box.hidden = !showSpellHigherTip;
    e.currentTarget.setAttribute("aria-expanded", String(showSpellHigherTip));
    e.currentTarget.textContent = showSpellHigherTip
      ? "⬆️ Höherer Zauberplatz / Tipp ausblenden"
      : "⬆️ Höherer Zauberplatz / Tipp anzeigen";
  });

  document.getElementById("heroShortRestBtn")?.addEventListener("click", performShortRest);
  document.getElementById("shortRestBtn")?.addEventListener("click", performShortRest);
  document.getElementById("heroLongRestBtn")?.addEventListener("click", performLongRest);
  document.getElementById("longRestBtn")?.addEventListener("click", performLongRest);

  document.getElementById("toggleManualOverridesBtn")?.addEventListener("click", (e) => {
    showManualOverrides = !showManualOverrides;
    e.currentTarget.textContent = `✎ Manuell: ${showManualOverrides ? "An" : "Aus"}`;
    e.currentTarget.classList.toggle("active", showManualOverrides);
    renderSavingThrows(); renderSkills();
  });

  document.getElementById("toggleSavesCollapseBtn")?.addEventListener("click", (e) => {
    savesCollapsed = !savesCollapsed;
    const box = document.getElementById("savingThrowsCollapse");
    if (box) box.hidden = savesCollapsed;
    e.currentTarget.textContent = savesCollapsed ? "Aufklappen" : "Einklappen";
  });

  document.getElementById("toggleSkillsCollapseBtn")?.addEventListener("click", (e) => {
    skillsCollapsed = !skillsCollapsed;
    const box = document.getElementById("skillsCollapse");
    if (box) box.hidden = skillsCollapsed;
    e.currentTarget.textContent = skillsCollapsed ? "Aufklappen" : "Einklappen";
  });

  document.getElementById("checkJumpSelect")?.addEventListener("change", (e) => {
    const val = e.target.value;
    if (!val) return;
    if (val.startsWith("save:")) { savesCollapsed = false; const b = document.getElementById("savingThrowsCollapse"); if (b) b.hidden = false; }
    if (val.startsWith("skill:")) { skillsCollapsed = false; const b = document.getElementById("skillsCollapse"); if (b) b.hidden = false; }
    const target = document.querySelector(`[data-check-key="${val}"]`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.style.borderColor = "var(--accent)";
      setTimeout(() => (target.style.borderColor = ""), 1200);
    }
  });

  document.getElementById("editCharBtn")?.addEventListener("click", openEditCharModal);
  document.getElementById("closeEditCharModalBtn")?.addEventListener("click", () => { document.getElementById("editCharModal").hidden = true; });
  document.getElementById("cancelEditCharBtn")?.addEventListener("click", () => { document.getElementById("editCharModal").hidden = true; });
  document.getElementById("editCharModal")?.addEventListener("click", (e) => { if (e.target.id === "editCharModal") e.target.hidden = true; });
  document.getElementById("editCharForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const c = getChar();
    c.charName = document.getElementById("modalCharName").value.trim() || c.charName;
    c.charClassName = document.getElementById("modalCharClassName").value.trim();
    c.charLevel = Math.max(1, Math.min(20, parseInt(document.getElementById("modalCharLevel").value, 10) || 1));
    c.charSpecies = document.getElementById("modalCharSpecies").value.trim();
    c.charBackground = document.getElementById("modalCharBackground").value.trim();
    c.charHPMax = Math.max(1, Math.min(999, parseInt(document.getElementById("modalCharHPMax").value, 10) || 1));
    c.charHP = Math.max(0, Math.min(c.charHPMax, parseInt(c.charHP, 10) || 0));
    const tempInp = document.getElementById("modalCharHPTemp");
    if (tempInp) c.charHPTemp = Math.max(0, Math.min(999, parseInt(tempInp.value, 10) || 0));
    c.charSpeed = document.getElementById("modalCharSpeed").value.trim() || "9 m";
    c.charAC = Math.max(1, Math.min(35, parseInt(document.getElementById("modalCharAC").value, 10) || 12));
    c.casterType = document.getElementById("modalCasterType").value;
    c.charXP = document.getElementById("modalCharXP").value.trim();
    c.hitDiceMax = c.charLevel;
    c.hitDiceDie = inferHitDieSize(c);
    c.hitDiceRemaining = Math.min(c.hitDiceRemaining, c.hitDiceMax);
    saveState(true);
    document.getElementById("editCharModal").hidden = true;
    initAll();
  });

  document.getElementById("customSpellForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("csName")?.value.trim();
    const shortDesc = document.getElementById("csShort")?.value.trim();
    if (!name || !shortDesc) return;

    const level = Math.max(0, Math.min(9, parseInt(document.getElementById("csLevel")?.value, 10) || 0));
    const school = document.getElementById("csSchool")?.value.trim() || "Hervorrufung";
    const dice = document.getElementById("csDice")?.value.trim() || "Effekt";
    const cast = document.getElementById("csCast")?.value.trim() || "1 Aktion";
    const range = document.getElementById("csRange")?.value.trim() || "18 m";
    const desc = document.getElementById("csDesc")?.value.trim() || shortDesc;

    if (!Array.isArray(store.customSpells)) store.customSpells = [];
    const existingIdx = store.customSpells.findIndex((s) => s.name.toLowerCase() === name.toLowerCase());
    const spellObj = { name, level, school, dice, cast, range, short: shortDesc, desc, custom: true };

    if (existingIdx >= 0) store.customSpells[existingIdx] = spellObj;
    else store.customSpells.push(spellObj);

    saveState(true);
    e.target.reset();
    document.getElementById("csLevel").value = "1";
    document.getElementById("csSchool").value = "Hervorrufung";
    document.getElementById("csCast").value = "1 Aktion";
    document.getElementById("csRange").value = "18 m";
    renderSheetSpells();
    renderSpells();
    showToast(`Zauber „${name}“ gespeichert`);
  });

  document.getElementById("addCharBtn")?.addEventListener("click", () => {
    const newC = makeDefaultCharacter("Held " + (store.characters.length + 1), "", "full");
    store.characters.push(newC); store.activeId = newC.id; saveState(true); initAll();
  });
  document.getElementById("dupCharBtn")?.addEventListener("click", () => {
    const copy = JSON.parse(JSON.stringify(getChar()));
    copy.id = "char_" + Date.now();
    copy.charName = (copy.charName || "Held") + " (Kopie)";
    store.characters.push(copy); store.activeId = copy.id; saveState(true); initAll();
  });
  document.getElementById("delCharBtn")?.addEventListener("click", () => {
    if (store.characters.length <= 1) return showToast("Mindestens 1 Charakter nötig");
    const c = getChar();
    if (!confirm(`Charakter '${c.charName}' wirklich löschen?`)) return;
    store.characters = store.characters.filter((x) => x.id !== c.id);
    store.activeId = store.characters[0].id; saveState(true); initAll();
  });

  ["charSpeed","charHPTemp","coinGP","coinSP","coinCP","sessionNotes"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("input", () => { getChar()[id] = el.value; saveState(); });
  });
  document.getElementById("charInspiration")?.addEventListener("change", (e) => { getChar().charInspiration = e.target.checked; saveState(); });
  ["s1","s2","s3","f1","f2","f3"].forEach((k) => {
    const el = document.getElementById("ds" + k.toUpperCase());
    if (el) el.addEventListener("change", (e) => { getChar().deathSaves[k] = e.target.checked; saveState(); });
  });

  document.getElementById("addSessionBtn")?.addEventListener("click", () => {
    const c = getChar();
    const sid = "sess_" + Date.now();
    c.sessions.unshift({ id: sid, title: `Sitzung ${c.sessions.length + 1}`, date: new Date().toISOString().slice(0, 10), location: "", npcs: "", quests: "", summary: "" });
    c.activeSessionId = sid; saveState(true); renderSessions();
  });
  document.getElementById("sheetAddSpellBtn")?.addEventListener("click", () => {
    const c = getChar();
    const name = document.getElementById("sheetSpellPicker")?.value;
    if (name && !c.mySpells.includes(name)) { c.mySpells.push(name); saveState(true); renderSheetSpells(); }
  });
  document.getElementById("addFeatBtn")?.addEventListener("click", () => {
    const c = getChar();
    const n = document.getElementById("featNameInput");
    const s = document.getElementById("featSummaryInput");
    if (!n || !n.value.trim()) return;
    c.feats.push({ name: n.value.trim(), summary: s?.value.trim() || "" });
    n.value = ""; if (s) s.value = ""; saveState(true); renderFeats();
  });

  document.getElementById("closeSpellModalBtn")?.addEventListener("click", () => { document.getElementById("spellModal").hidden = true; });
  document.getElementById("spellModal")?.addEventListener("click", (e) => { if (e.target.id === "spellModal") e.target.hidden = true; });

  document.getElementById("copyLinkBtn")?.addEventListener("click", () => {
    const url = location.origin + location.pathname + "#data=" + btoa(unescape(encodeURIComponent(JSON.stringify(getChar()))));
    navigator.clipboard?.writeText(url).then(() => { document.getElementById("linkFeedback").textContent = "Link kopiert ✓"; showToast("Link kopiert"); }).catch(() => prompt("Kopiere diesen Link:", url));
  });

  const exportFile = (shareFirst) => {
    const filename = buildBackupFilename();
    const json = JSON.stringify(store, null, 2);
    const file = new File([json], filename, { type: "application/json" });
    if (shareFirst && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: filename, text: "D&D Charakter-Backup" })
        .then(() => { recordBackupTimestamp(); document.getElementById("fileFeedback").textContent = `Geteilt: ${filename}`; })
        .catch(() => {});
      return;
    }
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    recordBackupTimestamp();
    document.getElementById("fileFeedback").textContent = `Gespeichert: ${filename}`;
    showToast("Backup erstellt");
  };

  document.getElementById("shareBackupBtn")?.addEventListener("click", () => exportFile(true));
  document.getElementById("exportBtn")?.addEventListener("click", () => exportFile(false));

  document.getElementById("importInput")?.addEventListener("change", (ev) => {
    const file = ev.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (parsed && Array.isArray(parsed.characters)) store = parsed;
        else { const obj = { ...makeDefaultCharacter("Importiert"), ...parsed, id: "char_" + Date.now() }; store.characters.unshift(obj); store.activeId = obj.id; }
        repairStoreData(); saveState(true); initAll();
        document.getElementById("fileFeedback").textContent = "Import erfolgreich ✓";
      } catch (e) { document.getElementById("fileFeedback").textContent = "Fehler: Ungültige JSON-Datei."; }
    };
    reader.readAsText(file);
  });

  let reloadingForUpdate = false;
  let controllerReloaded = false;

  async function finalizeCacheClearAndReload() {
    if (reloadingForUpdate) return;
    reloadingForUpdate = true;

    if ("caches" in window) {
      const keys = await caches.keys().catch(() => []);
      await Promise.all(keys.map((k) => caches.delete(k))).catch(() => {});
    }

    const url = new URL(location.href);
    url.searchParams.set("v", Date.now().toString());
    location.replace(url.toString());
  }

  async function clearCachesAndReload() {
    if (reloadingForUpdate) return;

    const worker = swRegistration?.waiting || pendingWorker;
    if (worker) {
      reloadingForUpdate = true;
      let fallbackTimer = null;
      const onControllerChange = () => {
        if (controllerReloaded) return;
        controllerReloaded = true;
        clearTimeout(fallbackTimer);
        reloadingForUpdate = false;
        finalizeCacheClearAndReload();
      };
      navigator.serviceWorker?.addEventListener("controllerchange", onControllerChange, { once: true });
      worker.postMessage({ type: "SKIP_WAITING" });
      fallbackTimer = setTimeout(() => {
        navigator.serviceWorker?.removeEventListener("controllerchange", onControllerChange);
        reloadingForUpdate = false;
        finalizeCacheClearAndReload();
      }, 600);
      return;
    }

    await finalizeCacheClearAndReload();
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (controllerReloaded || reloadingForUpdate) return;
      controllerReloaded = true;
      finalizeCacheClearAndReload();
    });
  }

  document.getElementById("checkUpdateBtn")?.addEventListener("click", async () => {
    const status = document.getElementById("syncUpdateText") || document.getElementById("updateStatusText");
    const banner = document.getElementById("updateBanner");
    if (banner) banner.hidden = true;

    if (!swRegistration) {
      if (status) status.textContent = "Kein Service Worker aktiv – Cache wird neu geprüft.";
      await clearCachesAndReload();
      return;
    }

    if (status) status.textContent = "Suche nach Updates…";
    await swRegistration.update().catch(() => {});

    if (swRegistration.waiting) {
      pendingWorker = swRegistration.waiting;
      showSyncUpdateBox("Update gefunden! Klicke auf „Neue Version laden“.");
    } else {
      if (status) status.textContent = `Du nutzt bereits den aktuellen Stand (${APP_VERSION}).`;
      showToast("Bereits aktuell");
    }
  });

  document.getElementById("applyUpdateBtn")?.addEventListener("click", clearCachesAndReload);
  document.getElementById("syncApplyUpdateBtn")?.addEventListener("click", clearCachesAndReload);
  document.getElementById("fixitCacheBtn")?.addEventListener("click", clearCachesAndReload);

  document.getElementById("fixitRepairBtn")?.addEventListener("click", () => {
    const report = repairStoreData(); saveState(true); initAll();
    const logEl = document.getElementById("fixitLog");
    if (logEl) logEl.textContent = report;
  });
  document.getElementById("fixitResetAllBtn")?.addEventListener("click", () => {
    if (!confirm("Wirklich ALLE Spielstände und Charaktere löschen?")) return;
    localStorage.removeItem(STORAGE_KEY);
    store = { activeId: "fixit", characters: [makeFixitCharacter()] };
    saveState(true); initAll();
    const logEl = document.getElementById("fixitLog");
    if (logEl) logEl.textContent = "Spielstände zurückgesetzt (Fixit aktiv).";
  });

  window.addEventListener("online", updateNetworkPill);
  window.addEventListener("offline", updateNetworkPill);
  document.getElementById("weaponSearch")?.addEventListener("input", renderWeapons);
  document.getElementById("spellSearch")?.addEventListener("input", renderSpells);
  document.getElementById("onlyCastableToggle")?.addEventListener("change", renderSpells);
  document.getElementById("sessionSearch")?.addEventListener("input", renderSessions);
  document.getElementById("skillSearch")?.addEventListener("input", renderSkills);
}

function initAll() {
  const c = getChar();
  ["charSpeed","charHPTemp","coinGP","coinSP","coinCP","sessionNotes"].forEach((id) => {
    const el = document.getElementById(id); if (el) el.value = c[id] ?? "";
  });
  const inspEl = document.getElementById("charInspiration");
  if (inspEl) inspEl.checked = !!c.charInspiration;
  ["s1","s2","s3","f1","f2","f3"].forEach((k) => {
    const el = document.getElementById("ds" + k.toUpperCase());
    if (el) el.checked = !!c.deathSaves[k];
  });
  renderVersionUI(); updateNetworkPill(); renderCharSelect(); renderHeaderAndStats();
  renderSpellAndCombatMeta();
  renderAbilities(); renderCheckJumpDropdown(); renderSavingThrows(); renderSkills();
  renderSheetSpells(); renderFeats(); renderMyWeapons(); renderSlots(); renderSpells();
  renderArmorOverview(); renderWeapons(); renderSessions(); renderRules();
}

initServiceWorker();
loadState();
initAll();
bindInputs();
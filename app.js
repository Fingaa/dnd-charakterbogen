const APP_VERSION = "v4.1.2";
const STORAGE_KEY = "dnd5e_2024_multi_v4";
const LAST_BACKUP_KEY = "dnd5e_2024_last_backup";

let pendingWorker = null;
let swRegistration = null;
let showManualOverrides = false;
let savesCollapsed = false;
let skillsCollapsed = false;

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("visible");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove("visible"), 1800);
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
    charXP: "Chaotisch Gut",
    charAC: 12,
    charSpeed: "7,5 m",
    charHP: 18,
    charHPMax: 18,
    charHPTemp: 0,
    charInspiration: false,
    abilities: { str: 10, dex: 14, con: 14, int: 8, wis: 12, cha: 17 },
    savingThrows: { str: false, dex: false, con: false, int: true, wis: true, cha: false },
    skills: { arcana: 1, persuasion: 1 },
    deathSaves: { s1: false, s2: false, s3: false, f1: false, f2: false, f3: false },
    myWeapons: ["Dolch", "Kampfstab"],
    mySpells: ["Magisches Geschoss", "Brennende Hände", "Nebelschritt", "Unsichtbarkeit"],
    feats: [
      { name: "Dunkelsicht", summary: "Siehst im Dunkeln bis 18 m als Graustufen." },
      { name: "Gnomenschläue", summary: "Vorteil bei INT-, WIS- und CHA-Rettungswürfen gegen Magie." },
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
    charXP: "",
    charAC: 12,
    charSpeed: "9 m",
    charHP: 12,
    charHPMax: 12,
    charHPTemp: 0,
    charInspiration: false,
    abilities: { str: 12, dex: 16, con: 14, int: 10, wis: 14, cha: 10 },
    savingThrows: { str: true, dex: true, con: false, int: false, wis: false, cha: false },
    skills: { perception: 1, stealth: 1 },
    deathSaves: { s1: false, s2: false, s3: false, f1: false, f2: false, f3: false },
    myWeapons: ["Langbogen", "Kurzschwert"],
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

function renderHeaderAndStats() {
  const c = getChar();
  const lvl = Math.max(1, Math.min(20, parseInt(c.charLevel, 10) || 1));
  const pb = profBonus(lvl);
  const init = mod(c.abilities.dex);
  const hp = parseInt(c.charHP, 10) || 0;
  const hpMax = Math.max(1, parseInt(c.charHPMax, 10) || 1);
  const pct = Math.max(0, Math.min(100, (hp / hpMax) * 100));
  const percRank = c.skills?.perception || 0;
  const passivePerc = 10 + mod(c.abilities.wis) + percRank * pb;

  document.getElementById("heroAvatar").textContent = initials(c.charName);
  document.getElementById("heroMetaLine").textContent =
    [c.charSpecies, `${c.charClassName || "Held"} Stufe ${lvl}`, c.charBackground].filter(Boolean).join(" • ");
  document.getElementById("heroHpMaxLabel").textContent = `Max: ${hpMax}`;
  document.getElementById("heroHpDisplay").textContent = `${hp} / ${hpMax}`;
  document.getElementById("heroHpBar").style.width = `${pct}%`;
  document.getElementById("heroAC").textContent = `🛡️ ${c.charAC ?? 12}`;
  document.getElementById("computedInit").textContent = fmtMod(init);
  document.getElementById("computedProf").textContent = fmtMod(pb);
  document.getElementById("heroPassivePerc").textContent = String(passivePerc);
  document.getElementById("headerCharBadge").textContent = `${c.charName || "Charakter"} • St. ${lvl} • ÜB ${fmtMod(pb)}`;
}

function renderAbilities() {
  const c = getChar();
  const container = document.getElementById("abilityCards");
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
      document.getElementById("mod-" + ab.key).textContent = fmtMod(mod(c.abilities[ab.key]));
      saveState(); renderHeaderAndStats(); renderSavingThrows(); renderSkills();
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
  el.innerHTML = "";
  c.savingThrowOverrides = c.savingThrowOverrides || {};

  ABILITIES_DE.forEach((ab) => {
    const isProf = !!c.savingThrows[ab.key];
    const autoTotal = mod(c.abilities[ab.key]) + (isProf ? pb : 0);
    const hasOverride = Object.prototype.hasOwnProperty.call(c.savingThrowOverrides, ab.key) && c.savingThrowOverrides[ab.key] !== "" && c.savingThrowOverrides[ab.key] !== null;
    const total = hasOverride ? (parseInt(c.savingThrowOverrides[ab.key], 10) || 0) : autoTotal;

    const row = document.createElement("div");
    row.className = "check-row";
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
  el.innerHTML = "";
  c.skillOverrides = c.skillOverrides || {};

  const matches = SKILLS_DE.filter((sk) => {
    if (!q) return true;
    const abObj = ABILITIES_DE.find((a) => a.key === sk.ability);
    return (sk.name + " " + abObj.name + " " + abObj.short).toLowerCase().includes(q);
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
  document.getElementById("modalSpellTitle").textContent = s.name;
  document.getElementById("modalSpellMeta").textContent = (s.level === 0 ? "Zaubertrick" : "Grad " + s.level) + " • " + s.school;
  document.getElementById("modalSpellDice").textContent = s.dice;
  document.getElementById("modalSpellTiming").textContent = `Zeit: ${s.cast} • Reichweite: ${s.range}`;
  document.getElementById("modalSpellDesc").textContent = s.desc;
  document.getElementById("spellModal").hidden = false;
}

function renderSheetSpells() {
  const c = getChar();
  const picker = document.getElementById("sheetSpellPicker");
  picker.innerHTML = getAllSpells().map((s) => `<option value="${esc(s.name)}">${esc(s.name)} (${s.level === 0 ? "Trick" : "Grad " + s.level})</option>`).join("");
  const maxArr = getMaxSlotsFor(c.casterType, c.charLevel);
  const list = document.getElementById("sheetSpellsList");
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
  el.innerHTML = "";
  (c.myWeapons || []).forEach((wName, idx) => {
    const w = WEAPONS_DE.find((x) => x.name === wName);
    if (!w) return;
    const item = document.createElement("div");
    item.className = "my-weapon-item";
    item.innerHTML = `<div><strong>${esc(w.name)}</strong> • ${esc(w.damage)}<div class="my-weapon-meta">Meisterschaft: ${esc(w.mastery)} • ${esc(w.properties)}</div></div><button type="button" class="btn-danger">✕</button>`;
    item.querySelector("button").addEventListener("click", () => { c.myWeapons.splice(idx, 1); saveState(true); renderMyWeapons(); });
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
  const q = (document.getElementById("spellSearch").value || "").toLowerCase().trim();
  const onlyCastable = document.getElementById("onlyCastableToggle").checked;
  const highestAllowed = getHighestSpellLevel();
  const list = document.getElementById("spellList");
  const countHint = document.getElementById("spellCountHint");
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
  const q = (document.getElementById("weaponSearch").value || "").toLowerCase();
  const list = document.getElementById("weaponList");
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
    showToast("Kurze Rast notiert");
  }
}

function performLongRest() {
  const c = getChar();
  c.usedSlots = [0,0,0,0,0,0,0,0,0];
  c.charHP = c.charHPMax;
  c.charHPTemp = 0;
  saveState(true); initAll();
  showToast("Lange Rast: TP & Zauberplätze voll");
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
  document.getElementById("gotoWeaponsBtn").addEventListener("click", () => switchTab("weapons"));
  document.getElementById("heroCharSelect").addEventListener("change", (e) => { store.activeId = e.target.value; saveState(); initAll(); });

  document.querySelectorAll("[data-hp-delta]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const c = getChar();
      const delta = parseInt(btn.dataset.hpDelta, 10) || 0;
      const max = Math.max(1, parseInt(c.charHPMax, 10) || 1);
      c.charHP = Math.max(0, Math.min(max, (parseInt(c.charHP, 10) || 0) + delta));
      saveState(); renderHeaderAndStats();
    });
  });

  document.getElementById("heroHpDisplay")?.addEventListener("click", () => {
    const c = getChar();
    const max = Math.max(1, parseInt(c.charHPMax, 10) || 1);
    const input = prompt(`Aktuelle Trefferpunkte (0–${max}):`, String(c.charHP ?? max));
    if (input === null) return;
    const parsed = parseInt(input, 10);
    if (Number.isNaN(parsed)) return;
    c.charHP = Math.max(0, Math.min(max, parsed));
    saveState(true); renderHeaderAndStats();
  });

  document.getElementById("heroShortRestBtn").addEventListener("click", performShortRest);
  document.getElementById("shortRestBtn").addEventListener("click", performShortRest);
  document.getElementById("heroLongRestBtn").addEventListener("click", performLongRest);
  document.getElementById("longRestBtn").addEventListener("click", performLongRest);

  document.getElementById("toggleManualOverridesBtn").addEventListener("click", (e) => {
    showManualOverrides = !showManualOverrides;
    e.currentTarget.textContent = `✎ Manuell: ${showManualOverrides ? "An" : "Aus"}`;
    e.currentTarget.classList.toggle("active", showManualOverrides);
    renderSavingThrows(); renderSkills();
  });

  document.getElementById("toggleSavesCollapseBtn").addEventListener("click", (e) => {
    savesCollapsed = !savesCollapsed;
    document.getElementById("savingThrowsCollapse").hidden = savesCollapsed;
    e.currentTarget.textContent = savesCollapsed ? "Aufklappen" : "Einklappen";
  });

  document.getElementById("toggleSkillsCollapseBtn").addEventListener("click", (e) => {
    skillsCollapsed = !skillsCollapsed;
    document.getElementById("skillsCollapse").hidden = skillsCollapsed;
    e.currentTarget.textContent = skillsCollapsed ? "Aufklappen" : "Einklappen";
  });

  document.getElementById("checkJumpSelect").addEventListener("change", (e) => {
    const val = e.target.value;
    if (!val) return;
    if (val.startsWith("save:")) { savesCollapsed = false; document.getElementById("savingThrowsCollapse").hidden = false; }
    if (val.startsWith("skill:")) { skillsCollapsed = false; document.getElementById("skillsCollapse").hidden = false; }
    const target = document.querySelector(`[data-check-key="${val}"]`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.style.borderColor = "var(--accent)";
      setTimeout(() => (target.style.borderColor = ""), 1200);
    }
  });

  document.getElementById("editCharBtn").addEventListener("click", openEditCharModal);
  document.getElementById("closeEditCharModalBtn").addEventListener("click", () => { document.getElementById("editCharModal").hidden = true; });
  document.getElementById("cancelEditCharBtn").addEventListener("click", () => { document.getElementById("editCharModal").hidden = true; });
  document.getElementById("editCharModal").addEventListener("click", (e) => { if (e.target.id === "editCharModal") e.target.hidden = true; });
  document.getElementById("editCharForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const c = getChar();
    c.charName = document.getElementById("modalCharName").value.trim() || c.charName;
    c.charClassName = document.getElementById("modalCharClassName").value.trim();
    c.charLevel = Math.max(1, Math.min(20, parseInt(document.getElementById("modalCharLevel").value, 10) || 1));
    c.charSpecies = document.getElementById("modalCharSpecies").value.trim();
    c.charBackground = document.getElementById("modalCharBackground").value.trim();
    c.charHPMax = Math.max(1, Math.min(999, parseInt(document.getElementById("modalCharHPMax").value, 10) || 1));
    c.charHP = Math.max(0, Math.min(c.charHPMax, parseInt(c.charHP, 10) || 0));
    c.charSpeed = document.getElementById("modalCharSpeed").value.trim() || "9 m";
    c.charAC = Math.max(1, Math.min(35, parseInt(document.getElementById("modalCharAC").value, 10) || 12));
    c.casterType = document.getElementById("modalCasterType").value;
    c.charXP = document.getElementById("modalCharXP").value.trim();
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

    if (existingIdx >= 0) {
      store.customSpells[existingIdx] = spellObj;
    } else {
      store.customSpells.push(spellObj);
    }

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

  document.getElementById("addCharBtn").addEventListener("click", () => {
    const newC = makeDefaultCharacter("Held " + (store.characters.length + 1), "", "full");
    store.characters.push(newC); store.activeId = newC.id; saveState(true); initAll();
  });
  document.getElementById("dupCharBtn").addEventListener("click", () => {
    const copy = JSON.parse(JSON.stringify(getChar()));
    copy.id = "char_" + Date.now();
    copy.charName = (copy.charName || "Held") + " (Kopie)";
    store.characters.push(copy); store.activeId = copy.id; saveState(true); initAll();
  });
  document.getElementById("delCharBtn").addEventListener("click", () => {
    if (store.characters.length <= 1) return showToast("Mindestens 1 Charakter nötig");
    const c = getChar();
    if (!confirm(`Charakter '${c.charName}' wirklich löschen?`)) return;
    store.characters = store.characters.filter((x) => x.id !== c.id);
    store.activeId = store.characters[0].id; saveState(true); initAll();
  });

  ["charSpeed","charHPTemp","coinGP","coinSP","coinCP","sessionNotes"].forEach((id) => {
    const el = document.getElementById(id);
    el.addEventListener("input", () => { getChar()[id] = el.value; saveState(); });
  });
  document.getElementById("charInspiration").addEventListener("change", (e) => { getChar().charInspiration = e.target.checked; saveState(); });
  ["s1","s2","s3","f1","f2","f3"].forEach((k) => {
    document.getElementById("ds" + k.toUpperCase()).addEventListener("change", (e) => { getChar().deathSaves[k] = e.target.checked; saveState(); });
  });

  document.getElementById("addSessionBtn").addEventListener("click", () => {
    const c = getChar();
    const sid = "sess_" + Date.now();
    c.sessions.unshift({ id: sid, title: `Sitzung ${c.sessions.length + 1}`, date: new Date().toISOString().slice(0, 10), location: "", npcs: "", quests: "", summary: "" });
    c.activeSessionId = sid; saveState(true); renderSessions();
  });
  document.getElementById("sheetAddSpellBtn").addEventListener("click", () => {
    const c = getChar();
    const name = document.getElementById("sheetSpellPicker").value;
    if (name && !c.mySpells.includes(name)) { c.mySpells.push(name); saveState(true); renderSheetSpells(); }
  });
  document.getElementById("addFeatBtn").addEventListener("click", () => {
    const c = getChar();
    const n = document.getElementById("featNameInput");
    const s = document.getElementById("featSummaryInput");
    if (!n.value.trim()) return;
    c.feats.push({ name: n.value.trim(), summary: s.value.trim() });
    n.value = ""; s.value = ""; saveState(true); renderFeats();
  });

  document.getElementById("closeSpellModalBtn").addEventListener("click", () => { document.getElementById("spellModal").hidden = true; });
  document.getElementById("spellModal").addEventListener("click", (e) => { if (e.target.id === "spellModal") e.target.hidden = true; });

  document.getElementById("copyLinkBtn").addEventListener("click", () => {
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

  document.getElementById("shareBackupBtn").addEventListener("click", () => exportFile(true));
  document.getElementById("exportBtn").addEventListener("click", () => exportFile(false));

  document.getElementById("importInput").addEventListener("change", (ev) => {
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

  document.getElementById("fixitRepairBtn").addEventListener("click", () => {
    const report = repairStoreData(); saveState(true); initAll();
    document.getElementById("fixitLog").textContent = report;
  });
  document.getElementById("fixitResetAllBtn").addEventListener("click", () => {
    if (!confirm("Wirklich ALLE Spielstände und Charaktere löschen?")) return;
    localStorage.removeItem(STORAGE_KEY);
    store = { activeId: "fixit", characters: [makeFixitCharacter()] };
    saveState(true); initAll();
    document.getElementById("fixitLog").textContent = "Spielstände zurückgesetzt (Fixit aktiv).";
  });

  window.addEventListener("online", updateNetworkPill);
  window.addEventListener("offline", updateNetworkPill);
  document.getElementById("weaponSearch").addEventListener("input", renderWeapons);
  document.getElementById("spellSearch").addEventListener("input", renderSpells);
  document.getElementById("onlyCastableToggle").addEventListener("change", renderSpells);
  document.getElementById("sessionSearch").addEventListener("input", renderSessions);
  document.getElementById("skillSearch").addEventListener("input", renderSkills);
}

function initAll() {
  const c = getChar();
  ["charSpeed","charHPTemp","coinGP","coinSP","coinCP","sessionNotes"].forEach((id) => {
    const el = document.getElementById(id); if (el) el.value = c[id] ?? "";
  });
  document.getElementById("charInspiration").checked = !!c.charInspiration;
  ["s1","s2","s3","f1","f2","f3"].forEach((k) => { document.getElementById("ds" + k.toUpperCase()).checked = !!c.deathSaves[k]; });
  renderVersionUI(); updateNetworkPill(); renderCharSelect(); renderHeaderAndStats();
  renderAbilities(); renderCheckJumpDropdown(); renderSavingThrows(); renderSkills();
  renderSheetSpells(); renderFeats(); renderMyWeapons(); renderSlots(); renderSpells(); renderWeapons(); renderSessions(); renderRules();
}

initServiceWorker();
loadState();
initAll();
bindInputs();
```[cite: 22, 23]
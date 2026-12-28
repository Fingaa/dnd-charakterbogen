const STORAGE_KEY = "dnd5e_2024_multi_v4";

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
    mySpells: [
      "Magisches Geschoss",
      "Brennende Hände",
      "Nebelschritt",
      "Unsichtbarkeit"
    ],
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
      {
        id: sid,
        title: "Sitzung 1",
        date: new Date().toISOString().slice(0, 10),
        location: "",
        npcs: "",
        quests: "",
        summary: ""
      }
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

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

function mod(score) { return Math.floor(((parseInt(score, 10) || 10) - 10) / 2); }
function fmtMod(m) { return m >= 0 ? "+" + m : String(m); }
function profBonus(level) {
  const l = Math.max(1, Math.min(20, parseInt(level, 10) || 1));
  return Math.ceil(l / 4) + 1;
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
      log.push(`• Zauberplätze bei '${merged.charName || base.charName}' repariert.`);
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
  if (!store.characters.some((c) => c.id === store.activeId)) {
    store.activeId = store.characters[0].id;
    log.push("• Aktiver Charakter-ID neu verknüpft.");
  }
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
      saveState();
      history.replaceState(null, "", location.pathname + location.search);
      alert("Charakter aus dem Teilen-Link wurde als neuer Charakter hinzugefügt!");
      return;
    } catch (e) {}
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.characters)) {
        store = parsed;
      }
    }
  } catch (e) {}
  repairStoreData();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    const el = document.getElementById("saveStatus");
    if (el) {
      el.textContent = "Gespeichert ✓";
      setTimeout(() => (el.textContent = "Automatisch gespeichert"), 1200);
    }
  } catch (e) {}
}

function renderCharTabs() {
  const el = document.getElementById("charTabs");
  el.innerHTML = "";
  store.characters.forEach((c) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "char-tab" + (c.id === store.activeId ? " active" : "");
    btn.textContent = `${c.charName || "Unbenannt"} (St. ${c.charLevel || 1})`;
    btn.addEventListener("click", () => {
      store.activeId = c.id;
      saveState();
      initAll();
    });
    el.appendChild(btn);
  });
}

function renderHeaderAndStats() {
  const c = getChar();
  const lvl = Math.max(1, Math.min(20, parseInt(c.charLevel, 10) || 1));
  const pb = profBonus(lvl);
  document.getElementById("computedProf").textContent = fmtMod(pb);
  document.getElementById("computedInit").textContent = fmtMod(mod(c.abilities.dex));
  document.getElementById("headerCharBadge").textContent = `${c.charName || "Charakter"} • Stufe ${lvl} • ÜB ${fmtMod(pb)}`;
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
    row.innerHTML = `
      <div class="check-left">
        <span class="prof-dot">${isProf ? "●" : "○"}</span>
        <span>${ab.name}</span>
      </div>
      <div class="check-right">
        ${hasOverride
          ? `<input type="number" class="manual-bonus-input" value="${total}" aria-label="${ab.name} Bonus manuell" />`
          : `<span class="check-bonus">${fmtMod(total)}</span>`
        }
        <button type="button" class="btn-mini ${hasOverride ? "active" : ""}" title="Bonus manuell anpassen / zurücksetzen">${hasOverride ? "Auto" : "✎"}</button>
      </div>
    `;

    row.querySelector(".check-left").addEventListener("click", () => {
      c.savingThrows[ab.key] = !c.savingThrows[ab.key];
      saveState();
      renderSavingThrows();
    });

    const inp = row.querySelector(".manual-bonus-input");
    if (inp) {
      inp.addEventListener("click", (e) => e.stopPropagation());
      inp.addEventListener("input", (e) => {
        c.savingThrowOverrides[ab.key] = parseInt(e.target.value, 10) || 0;
        saveState();
      });
    }

    row.querySelector(".btn-mini").addEventListener("click", (e) => {
      e.stopPropagation();
      if (hasOverride) {
        delete c.savingThrowOverrides[ab.key];
      } else {
        c.savingThrowOverrides[ab.key] = autoTotal;
      }
      saveState();
      renderSavingThrows();
    });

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
      banner.innerHTML = `
        <span>🎲 <strong>${top.name}</strong> → Attribut: <strong>${abObj.name}</strong> (${abObj.short}) ${hasOverride ? "• manuell" : ""}</span>
        <span class="check-bonus">W20 ${fmtMod(total)}</span>
      `;
    } else if (q && matches.length === 0) {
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
    row.innerHTML = `
      <div class="check-left">
        <span class="prof-dot">${icon}</span>
        <span>${sk.name} <span class="ability-tag">(${abObj.short})</span></span>
      </div>
      <div class="check-right">
        ${hasOverride
          ? `<input type="number" class="manual-bonus-input" value="${total}" aria-label="${sk.name} Bonus manuell" />`
          : `<span class="check-bonus">${fmtMod(total)}</span>`
        }
        <button type="button" class="btn-mini ${hasOverride ? "active" : ""}" title="Bonus manuell anpassen / zurücksetzen">${hasOverride ? "Auto" : "✎"}</button>
      </div>
    `;

    row.querySelector(".check-left").addEventListener("click", () => {
      c.skills[sk.key] = (rank + 1) % 3;
      saveState();
      renderSkills();
    });

    const inp = row.querySelector(".manual-bonus-input");
    if (inp) {
      inp.addEventListener("click", (e) => e.stopPropagation());
      inp.addEventListener("input", (e) => {
        c.skillOverrides[sk.key] = parseInt(e.target.value, 10) || 0;
        saveState();
      });
    }

    row.querySelector(".btn-mini").addEventListener("click", (e) => {
      e.stopPropagation();
      if (hasOverride) {
        delete c.skillOverrides[sk.key];
      } else {
        c.skillOverrides[sk.key] = autoTotal;
      }
      saveState();
      renderSkills();
    });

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
  picker.innerHTML = getAllSpells().map((s) => `<option value="${s.name}">${s.name} (${s.level === 0 ? "Trick" : "Grad " + s.level})</option>`).join("");

  const maxArr = getMaxSlotsFor(c.casterType, c.charLevel);
  const list = document.getElementById("sheetSpellsList");
  list.innerHTML = "";
  if (!c.mySpells || c.mySpells.length === 0) {
    list.innerHTML = `<p class="hint">Noch keine Zauber ausgewählt. Wähle oben einen Zauber aus und klicke auf „+ Zauber hinzufügen“.</p>`;
    return;
  }

  c.mySpells.forEach((sName, idx) => {
    const s = getAllSpells().find((x) => x.name === sName);
    if (!s) return;
    const card = document.createElement("div");
    card.className = "sheet-spell-card";
    const lvlLabel = s.level === 0 ? "Zaubertrick" : "Grad " + s.level;
    let actionHtml = "";
    if (s.level === 0) {
      actionHtml = `<button type="button" class="btn-cast btn-cantrip">✨ Trick wirken</button>`;
    } else {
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
        <div class="sheet-spell-top">
          <strong>${s.name}</strong>
          <button type="button" class="spell-link-btn">Kompletter Zauber →</button>
        </div>
        <div class="item-meta">${lvlLabel} • ${s.dice} • ${s.cast}</div>
        <p class="sheet-spell-short">${s.short}</p>
      </div>
      <div class="cast-row">
        ${actionHtml}
        <button type="button" class="btn-danger" title="Entfernen">✕</button>
      </div>
    `;

    card.querySelector(".spell-link-btn").addEventListener("click", () => openSpellModal(s.name));
    const delBtn = card.querySelector(".btn-danger");
    delBtn.addEventListener("click", () => { c.mySpells.splice(idx, 1); saveState(); renderSheetSpells(); });

    const castBtn = card.querySelector(".btn-cast");
    const sel = card.querySelector(".cast-select");
    if (castBtn && s.level > 0 && sel) {
      castBtn.addEventListener("click", () => {
        const gIdx = parseInt(sel.value, 10) - 1;
        if ((c.usedSlots[gIdx] || 0) < maxArr[gIdx]) {
          c.usedSlots[gIdx] = (c.usedSlots[gIdx] || 0) + 1;
          saveState(); renderSlots(); renderSheetSpells(); renderSpells();
        }
      });
    }
    list.appendChild(card);
  });
}

function renderFeats() {
  const c = getChar();
  const el = document.getElementById("featsList");
  el.innerHTML = "";
  if (!c.feats || c.feats.length === 0) {
    el.innerHTML = `<p class="hint">Noch keine Merkmale eingetragen.</p>`;
    return;
  }
  c.feats.forEach((f, idx) => {
    const row = document.createElement("div");
    row.className = "feat-item";
    row.innerHTML = `<div><strong>${f.name}</strong><span class="feat-summary">${f.summary || ""}</span></div><button type="button" class="btn-danger">✕</button>`;
    row.querySelector("button").addEventListener("click", () => { c.feats.splice(idx, 1); saveState(); renderFeats(); });
    el.appendChild(row);
  });
}

function renderMyWeapons() {
  const c = getChar();
  const el = document.getElementById("myWeaponsList");
  el.innerHTML = "";
  if (!c.myWeapons || c.myWeapons.length === 0) {
    el.innerHTML = `<p class="hint">Noch keine Waffen ausgewählt. Klicke auf „+ Aus Liste wählen“.</p>`;
    return;
  }
  c.myWeapons.forEach((wName, idx) => {
    const w = WEAPONS_DE.find((x) => x.name === wName);
    if (!w) return;
    const item = document.createElement("div");
    item.className = "my-weapon-item";
    item.innerHTML = `<div><strong>${w.name}</strong> • ${w.damage}<div class="my-weapon-meta">Meisterschaft: ${w.mastery} • ${w.properties}</div></div><button type="button" class="btn-danger">✕</button>`;
    item.querySelector("button").addEventListener("click", () => { c.myWeapons.splice(idx, 1); saveState(); renderMyWeapons(); });
    el.appendChild(item);
  });
}

function getHighestSpellLevel() {
  const c = getChar();
  const maxArr = getMaxSlotsFor(c.casterType, c.charLevel);
  let highest = 0;
  for (let i = 0; i < maxArr.length; i++) if (maxArr[i] > 0) highest = i + 1;
  return highest;
}

function renderSlots() {
  const c = getChar();
  const container = document.getElementById("slotsContainer");
  const preview = document.getElementById("sheetSlotsPreview");
  container.innerHTML = "";
  preview.innerHTML = "";
  const maxArr = getMaxSlotsFor(c.casterType, c.charLevel);

  if (c.casterType === "none") {
    container.innerHTML = `<p class="hint">Diese Klasse besitzt keine Zauberplätze.</p>`;
    preview.innerHTML = `<span class="hint">Kein Zauberwirker</span>`;
    return;
  }

  for (let i = 0; i < 9; i++) {
    const max = maxArr[i];
    if (max <= 0) continue;
    const used = Math.min(c.usedSlots[i] || 0, max);
    const remaining = max - used;
    const pill = document.createElement("span");
    pill.className = "mini-slot-pill";
    pill.textContent = `Grad ${i + 1}: ${remaining}/${max}`;
    preview.appendChild(pill);

    let pips = "";
    for (let p = 0; p < max; p++) pips += `<span class="pip ${p >= remaining ? "used" : ""}"></span>`;
    const card = document.createElement("div");
    card.className = "slot-card";
    card.innerHTML = `<div class="slot-title">Grad ${i + 1}</div><div class="slot-count">${remaining} / ${max}</div><div class="slot-pips">${pips}</div>`;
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
    const matchesText = !q || (s.name + " " + s.school + " " + s.short + " " + s.desc + " " + (s.dice || "")).toLowerCase().includes(q);
    if (!matchesText) return false;
    if (onlyCastable) return s.level === 0 || (c.casterType !== "none" && s.level <= highestAllowed);
    return true;
  });

  if (countHint) {
    countHint.textContent = `${filtered.length} von ${all.length} Zaubern angezeigt`;
  }

  filtered.forEach((s) => {
    const onSheet = Array.isArray(c.mySpells) && c.mySpells.includes(s.name);
    const el = document.createElement("article");
    el.className = "item-card";
    const lvlLabel = s.level === 0 ? "Zaubertrick" : "Grad " + s.level;
    el.innerHTML = `
      <div>
        <h3>${esc(s.name)}</h3>
        <div class="item-meta">${lvlLabel} • ${esc(s.school)} • ${esc(s.cast || "")} • ${esc(s.range || "")}</div>
        <span class="item-pill">${esc(s.dice || "Effekt")}</span>
        <p><strong>Kurz:</strong> ${esc(s.short)}</p>
        <p>${esc(s.desc || s.short)}</p>
      </div>
      <div class="cast-row">
        <button type="button" class="btn-cast ${onSheet ? "btn-cantrip" : ""}">
          ${onSheet ? "✓ Auf Charakterbogen" : "+ Auf Charakterbogen"}
        </button>
      </div>
    `;
    el.querySelector("button").addEventListener("click", () => {
      if (!Array.isArray(c.mySpells)) c.mySpells = [];
      if (!c.mySpells.includes(s.name)) {
        c.mySpells.push(s.name);
        saveState();
        renderSheetSpells();
        renderSpells();
      } else {
        switchTab("sheet");
      }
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
        <h3>${w.name}</h3>
        <div class="item-meta">${w.category} • ${w.weight} • ${w.cost}</div>
        <span class="item-pill">Schaden: ${w.damage}</span>
        <p><strong>Meisterschaft:</strong> ${w.mastery}</p>
        <p><strong>Eigenschaften:</strong> ${w.properties}</p>
      </div>
      <div class="cast-row"><button type="button" class="btn-cast">+ Auf Charakterbogen</button></div>
    `;
    el.querySelector("button").addEventListener("click", () => {
      if (!c.myWeapons.includes(w.name)) { c.myWeapons.push(w.name); saveState(); renderMyWeapons(); }
      el.querySelector("button").textContent = "✓ Auf Bogen hinzugefügt";
      setTimeout(() => (el.querySelector("button").textContent = "+ Auf Charakterbogen"), 1200);
    });
    list.appendChild(el);
  });
}

function esc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderSessions() {
  const c = getChar();
  const q = (document.getElementById("sessionSearch")?.value || "").toLowerCase().trim();
  const listEl = document.getElementById("sessionList");
  const editorEl = document.getElementById("sessionEditor");
  if (!listEl || !editorEl) return;

  const filtered = (c.sessions || []).filter((s) => {
    if (!q) return true;
    return [s.title, s.date, s.location, s.npcs, s.quests, s.summary].some((v) => (v || "").toLowerCase().includes(q));
  });

  listEl.innerHTML = filtered.length ? "" : `<p class="hint">Keine passenden Sitzungen gefunden.</p>`;
  filtered.forEach((s) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "session-item" + (s.id === c.activeSessionId ? " active" : "");
    btn.innerHTML = `
      <div class="session-item-top"><span>${esc(s.title || "Sitzung")}</span><span class="session-item-date">${esc(s.date || "")}</span></div>
      <div class="session-item-sub">${esc(s.location || s.summary || "Noch keine Notizen")}</div>
    `;
    btn.addEventListener("click", () => { c.activeSessionId = s.id; saveState(); renderSessions(); });
    listEl.appendChild(btn);
  });

  const active = (c.sessions || []).find((s) => s.id === c.activeSessionId) || c.sessions[0];
  if (!active) { editorEl.innerHTML = `<p class="hint">Keine Sitzung ausgewählt.</p>`; return; }
  c.activeSessionId = active.id;

  editorEl.innerHTML = `
    <div class="card-head-row">
      <strong>Sitzungsnotizen bearbeiten</strong>
      <button type="button" class="btn-danger" id="delSessionBtn">🗑️ Löschen</button>
    </div>
    <div class="session-grid-2">
      <label>Titel<input type="text" id="sessTitle" value="${esc(active.title)}" /></label>
      <label>Datum<input type="date" id="sessDate" value="${esc(active.date)}" /></label>
    </div>
    <div class="session-grid-2">
      <label>Orte<input type="text" id="sessLocation" value="${esc(active.location)}" placeholder="z. B. Taverne, Ruinen..." /></label>
      <label>NPCs &amp; Fraktionen<input type="text" id="sessNPCs" value="${esc(active.npcs)}" placeholder="z. B. Hafenmeister..." /></label>
    </div>
    <label>Offene Quests &amp; Hinweise
      <input type="text" id="sessQuests" value="${esc(active.quests)}" placeholder="Was steht als Nächstes an?" />
    </label>
    <label>Zusammenfassung &amp; Ereignisse
      <textarea id="sessSummary" rows="8" placeholder="Was ist in dieser Session passiert?">${esc(active.summary)}</textarea>
    </label>
  `;

  const bindField = (id, key) => {
    document.getElementById(id).addEventListener("input", (e) => {
      active[key] = e.target.value;
      saveState();
      if (key === "title" || key === "date" || key === "location") renderSessionsListOnly();
    });
  };
  bindField("sessTitle", "title");
  bindField("sessDate", "date");
  bindField("sessLocation", "location");
  bindField("sessNPCs", "npcs");
  bindField("sessQuests", "quests");
  bindField("sessSummary", "summary");

  document.getElementById("delSessionBtn").addEventListener("click", () => {
    if (c.sessions.length <= 1) return alert("Mindestens eine Sitzung muss erhalten bleiben.");
    if (!confirm("Diese Sitzung wirklich löschen?")) return;
    c.sessions = c.sessions.filter((x) => x.id !== active.id);
    c.activeSessionId = c.sessions[0].id;
    saveState(); renderSessions();
  });
}

function renderSessionsListOnly() {
  const c = getChar();
  const q = (document.getElementById("sessionSearch")?.value || "").toLowerCase().trim();
  const listEl = document.getElementById("sessionList");
  if (!listEl) return;
  const filtered = (c.sessions || []).filter((s) => !q || [s.title, s.date, s.location, s.npcs, s.quests, s.summary].some((v) => (v || "").toLowerCase().includes(q)));
  listEl.innerHTML = "";
  filtered.forEach((s) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "session-item" + (s.id === c.activeSessionId ? " active" : "");
    btn.innerHTML = `
      <div class="session-item-top"><span>${esc(s.title || "Sitzung")}</span><span class="session-item-date">${esc(s.date || "")}</span></div>
      <div class="session-item-sub">${esc(s.location || s.summary || "Noch keine Notizen")}</div>
    `;
    btn.addEventListener("click", () => { c.activeSessionId = s.id; saveState(); renderSessions(); });
    listEl.appendChild(btn);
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
  document.getElementById("modalCasterType").value = c.casterType || "full";
  document.getElementById("modalCharXP").value = c.charXP || "";
  document.getElementById("editCharModal").hidden = false;
}

document.querySelectorAll(".tab-btn").forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));
document.getElementById("gotoWeaponsBtn").addEventListener("click", () => switchTab("weapons"));
document.getElementById("closeSpellModalBtn").addEventListener("click", () => { document.getElementById("spellModal").hidden = true; });
document.getElementById("spellModal").addEventListener("click", (e) => { if (e.target.id === "spellModal") e.target.hidden = true; });

document.getElementById("editCharBtn").addEventListener("click", openEditCharModal);
document.getElementById("editCharBtnSheet").addEventListener("click", openEditCharModal);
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
  c.casterType = document.getElementById("modalCasterType").value;
  c.charXP = document.getElementById("modalCharXP").value.trim();
  saveState();
  document.getElementById("editCharModal").hidden = true;
  initAll();
});

document.getElementById("addCharBtn").addEventListener("click", () => {
  const newC = makeDefaultCharacter("Held " + (store.characters.length + 1), "", "full");
  store.characters.push(newC);
  store.activeId = newC.id;
  saveState(); initAll();
});
document.getElementById("dupCharBtn").addEventListener("click", () => {
  const src = getChar();
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = "char_" + Date.now();
  copy.charName = (src.charName || "Held") + " (Kopie)";
  store.characters.push(copy);
  store.activeId = copy.id;
  saveState(); initAll();
});
document.getElementById("delCharBtn").addEventListener("click", () => {
  if (store.characters.length <= 1) return alert("Mindestens ein Charakter muss erhalten bleiben.");
  const c = getChar();
  if (!confirm(`Charakter '${c.charName || "Unbenannt"}' wirklich löschen?`)) return;
  store.characters = store.characters.filter((x) => x.id !== c.id);
  store.activeId = store.characters[0].id;
  saveState(); initAll();
});

document.getElementById("addSessionBtn").addEventListener("click", () => {
  const c = getChar();
  const num = (c.sessions || []).length + 1;
  const sid = "sess_" + Date.now();
  c.sessions.unshift({
    id: sid,
    title: `Sitzung ${num}`,
    date: new Date().toISOString().slice(0, 10),
    location: "",
    npcs: "",
    quests: "",
    summary: ""
  });
  c.activeSessionId = sid;
  saveState();
  renderSessions();
});


document.getElementById("customSpellForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("csName").value.trim();
  if (!name) return;
  if (getAllSpells().some((s) => s.name.toLowerCase() === name.toLowerCase())) {
    alert("Ein Zauber mit diesem Namen existiert bereits.");
    return;
  }
  const newSpell = {
    name,
    level: Math.max(0, Math.min(9, parseInt(document.getElementById("csLevel").value, 10) || 0)),
    school: document.getElementById("csSchool").value.trim() || "Hervorrufung",
    dice: document.getElementById("csDice").value.trim() || "Effekt",
    cast: document.getElementById("csCast").value.trim() || "1 Aktion",
    range: document.getElementById("csRange").value.trim() || "Selbst",
    short: document.getElementById("csShort").value.trim(),
    desc: document.getElementById("csDesc").value.trim() || document.getElementById("csShort").value.trim()
  };
  if (!Array.isArray(store.customSpells)) store.customSpells = [];
  store.customSpells.push(newSpell);
  saveState();
  e.target.reset();
  document.getElementById("csLevel").value = 1;
  document.getElementById("csSchool").value = "Hervorrufung";
  document.getElementById("csCast").value = "1 Aktion";
  document.getElementById("csRange").value = "18 m";
  renderSheetSpells();
  renderSpells();
});

document.getElementById("sheetAddSpellBtn").addEventListener("click", () => {
  const c = getChar();
  const sName = document.getElementById("sheetSpellPicker").value;
  if (sName && !c.mySpells.includes(sName)) { c.mySpells.push(sName); saveState(); renderSheetSpells(); }
});
document.getElementById("addFeatBtn").addEventListener("click", () => {
  const c = getChar();
  const nameEl = document.getElementById("featNameInput");
  const sumEl = document.getElementById("featSummaryInput");
  const name = nameEl.value.trim();
  if (!name) return;
  c.feats.push({ name, summary: sumEl.value.trim() });
  nameEl.value = ""; sumEl.value = "";
  saveState(); renderFeats();
});

document.getElementById("longRestBtn").addEventListener("click", () => {
  const c = getChar(); c.usedSlots = [0,0,0,0,0,0,0,0,0]; saveState(); renderSlots(); renderSpells(); renderSheetSpells();
});
document.getElementById("shortRestBtn").addEventListener("click", () => {
  const c = getChar();
  if (c.casterType === "warlock") {
    c.usedSlots = [0,0,0,0,0,0,0,0,0]; saveState(); renderSlots(); renderSpells(); renderSheetSpells();
    alert("Kurze Rast: Alle Paktmagie-Plätze wurden wiederhergestellt!");
  } else {
    alert("Kurze Rast: Nur Hexenmeister erhalten Zauberplätze bei einer Kurzen Rast zurück.");
  }
});

const simpleInputs = ["charName","charClassName","charLevel","charSpecies","charBackground","casterType","charXP","charAC","charSpeed","charHP","charHPMax","charHPTemp","coinGP","coinSP","coinCP","sessionNotes"];
let inputsBound = false;
function bindInputs() {
  if (inputsBound) return;
  inputsBound = true;
  simpleInputs.forEach((id) => {
    const el = document.getElementById(id);
    el.addEventListener("input", () => {
      const c = getChar();
      c[id] = el.value;
      saveState(); renderHeaderAndStats();
      if (id === "charName" || id === "charLevel") renderCharTabs();
      if (id === "charLevel" || id === "casterType") { renderSavingThrows(); renderSkills(); renderSlots(); renderSpells(); renderSheetSpells(); }
    });
  });

  document.getElementById("charInspiration").addEventListener("change", (e) => { getChar().charInspiration = e.target.checked; saveState(); });
  ["s1","s2","s3","f1","f2","f3"].forEach((k) => {
    document.getElementById("ds" + k.toUpperCase()).addEventListener("change", (e) => { getChar().deathSaves[k] = e.target.checked; saveState(); });
  });

  document.getElementById("copyLinkBtn").addEventListener("click", () => {
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(getChar()))));
    const url = location.origin + location.pathname + "#data=" + encoded;
    navigator.clipboard.writeText(url).then(() => { document.getElementById("linkFeedback").textContent = "Link kopiert!"; }).catch(() => prompt("Kopiere diesen Link:", url));
  });

  document.getElementById("exportBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "dnd-charaktere-backup.json";
    a.click();
    document.getElementById("fileFeedback").textContent = "Alle Charaktere exportiert.";
  });

  document.getElementById("importInput").addEventListener("change", (ev) => {
    const file = ev.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (parsed && Array.isArray(parsed.characters)) { store = parsed; }
        else { const obj = { ...makeDefaultCharacter("Importiert"), ...parsed, id: "char_" + Date.now() }; store.characters.unshift(obj); store.activeId = obj.id; }
        repairStoreData(); saveState(); initAll();
        document.getElementById("fileFeedback").textContent = "Import erfolgreich ✓";
      } catch (e) { document.getElementById("fileFeedback").textContent = "Fehler: Ungültige JSON-Datei."; }
    };
    reader.readAsText(file);
  });

  document.getElementById("fixitRepairBtn").addEventListener("click", () => {
    const report = repairStoreData(); saveState(); initAll();
    document.getElementById("fixitLog").textContent = "Fixit-Reparatur:\n" + report;
  });
  document.getElementById("fixitCacheBtn").addEventListener("click", async () => {
    if ("caches" in window) { const keys = await caches.keys(); await Promise.all(keys.map((k) => caches.delete(k))); }
    location.reload();
  });
  document.getElementById("fixitResetAllBtn").addEventListener("click", () => {
    if (!confirm("Wirklich ALLE Charaktere und Daten löschen?")) return;
    localStorage.removeItem(STORAGE_KEY);
    store = { activeId: "fixit", characters: [makeFixitCharacter()] };
    saveState(); initAll();
    document.getElementById("fixitLog").textContent = "Alle Daten wurden zurückgesetzt (Fixit wiederhergestellt).";
  });
}

function initAll() {
  const c = getChar();
  simpleInputs.forEach((id) => { const el = document.getElementById(id); if (el) el.value = c[id] ?? ""; });
  document.getElementById("charInspiration").checked = !!c.charInspiration;
  ["s1","s2","s3","f1","f2","f3"].forEach((k) => { document.getElementById("ds" + k.toUpperCase()).checked = !!c.deathSaves[k]; });
  const roIds = ["charName","charClassName","charLevel","charSpecies","charBackground","charXP"];
  roIds.forEach((id) => { const el = document.getElementById(id); if (el) el.readOnly = true; });
  const ctEl = document.getElementById("casterType"); if (ctEl) ctEl.disabled = true;
  renderCharTabs(); renderHeaderAndStats(); renderAbilities(); renderSavingThrows(); renderSkills();
  renderSheetSpells(); renderFeats(); renderMyWeapons(); renderSlots(); renderSpells(); renderWeapons(); renderSessions(); renderRules();
}

document.getElementById("weaponSearch").addEventListener("input", renderWeapons);
document.getElementById("spellSearch").addEventListener("input", renderSpells);
document.getElementById("onlyCastableToggle").addEventListener("change", renderSpells);
document.getElementById("sessionSearch").addEventListener("input", renderSessionsListOnly);
document.getElementById("skillSearch").addEventListener("input", renderSkills);

loadState();
initAll();
bindInputs();

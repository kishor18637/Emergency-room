(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  const LOGICAL_W = 1160;
  const LOGICAL_H = 620;

  function initCanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;
    canvas.style.aspectRatio = `${LOGICAL_W} / ${LOGICAL_H}`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  initCanvas();
  window.addEventListener("resize", initCanvas);

  const uiTime = document.getElementById("ui-time");
  const uiPatients = document.getElementById("ui-patients");
  const uiRep = document.getElementById("ui-rep");
  const uiDischarged = document.getElementById("ui-discharged");
  const uiDeaths = document.getElementById("ui-deaths");
  const uiWalkouts = document.getElementById("ui-walkouts");
  const uiBeds = document.getElementById("ui-beds");
  const uiStaff = document.getElementById("ui-staff");
  const uiEquip = document.getElementById("ui-equip");
  const uiMeds = document.getElementById("ui-meds");
  const uiSupplies = document.getElementById("ui-supplies");
  const uiScore = document.getElementById("ui-score");
  const erStatus = document.getElementById("er-status");
  const guideBar = document.getElementById("guide-bar");
  const guideText = document.getElementById("guide-text");
  const btnGuideHide = document.getElementById("btn-guide-hide");
  const inspectorBody = document.getElementById("inspector-body");
  const btnPower = document.getElementById("btn-power");
  const btnIsolation = document.getElementById("btn-isolation");
  const btnSurge = document.getElementById("btn-surge");
  const btnPause = document.getElementById("btn-pause");
  const btnSpeed = document.getElementById("btn-speed");
  const btnRestart = document.getElementById("btn-restart");
  const overlay = document.getElementById("overlay");
  const ovTitle = document.getElementById("ov-title");
  const ovDesc = document.getElementById("ov-desc");
  const ovStats = document.getElementById("ov-stats");
  const btnStart = document.getElementById("btn-start");
  const btnLevel2 = document.getElementById("btn-level2");
  const btnLevel3 = document.getElementById("btn-level3");

  const LEVEL_META = {
    1: { name: "Resuscitation", color: "#ef4444", decay: 4.8, patienceDecay: 0 },
    2: { name: "Emergent", color: "#f97316", decay: 3.1, patienceDecay: 0 },
    3: { name: "Urgent", color: "#eab308", decay: 1.7, patienceDecay: 1.3 },
    4: { name: "Less Urgent", color: "#22c55e", decay: 0.7, patienceDecay: 1.8 },
    5: { name: "Non-Urgent", color: "#3b82f6", decay: 0.25, patienceDecay: 2.3 },
  };

  const CASES = [
    { label: "Cardiac Arrest", plan: ["trauma", "bed", "discharge"], source: "ambulance", vitals: { hr: 0, spo2: 72, temp: 36.1 }, flags: ["unresponsive", "airway"] },
    { label: "Severe Trauma", plan: ["trauma", "xray", "bed", "discharge"], source: "ambulance", vitals: { hr: 138, spo2: 86, temp: 36.4 }, flags: ["heavy_bleeding", "shock"] },
    { label: "Chest Pain", plan: ["triage", "xray", "bed", "discharge"], source: "ambulance", vitals: { hr: 118, spo2: 92, temp: 36.9 }, flags: ["high_risk", "chest_pain"] },
    { label: "Stroke Symptoms", plan: ["triage", "xray", "bed", "discharge"], source: "walk_in", vitals: { hr: 102, spo2: 94, temp: 37.0 }, flags: ["neuro_deficit"] },
    { label: "Arm Fracture", plan: ["triage", "xray", "bed", "discharge"], source: "walk_in", vitals: { hr: 96, spo2: 98, temp: 36.8 }, flags: ["imaging_needed"] },
    { label: "High Fever", plan: ["triage", "bed", "discharge"], source: "walk_in", vitals: { hr: 108, spo2: 97, temp: 39.6 }, flags: ["fever", "iv_needed"] },
    { label: "Minor Laceration", plan: ["triage", "bed", "discharge"], source: "walk_in", vitals: { hr: 82, spo2: 99, temp: 36.7 }, flags: ["sutures"] },
    { label: "Ankle Sprain", plan: ["triage", "xray", "discharge"], source: "walk_in", vitals: { hr: 78, spo2: 99, temp: 36.6 }, flags: ["minor_injury"] },
    { label: "Mild Cold", plan: ["triage", "discharge"], source: "walk_in", vitals: { hr: 74, spo2: 99, temp: 37.2 }, flags: [] },
    { label: "Rx Refill", plan: ["triage", "discharge"], source: "walk_in", vitals: { hr: 70, spo2: 99, temp: 36.6 }, flags: [] },
  ];

  // Assigns ESI-style triage priority (1–5) from fictional case vitals & symptom flags
  function evaluateTriage(caseData) {
    const { vitals, flags } = caseData;
    if (flags.includes("unresponsive") || flags.includes("airway") || flags.includes("shock") || vitals.spo2 < 88) {
      return { level: 1, reason: "Immediate life-saving intervention" };
    }
    if (flags.includes("high_risk") || flags.includes("chest_pain") || flags.includes("neuro_deficit") || vitals.hr >= 115 || vitals.spo2 < 95) {
      return { level: 2, reason: "High-risk condition / abnormal vitals" };
    }
    if (flags.includes("imaging_needed") || flags.includes("iv_needed") || vitals.temp >= 39.0) {
      return { level: 3, reason: "Urgent — multiple resources needed" };
    }
    if (flags.includes("sutures") || flags.includes("minor_injury")) {
      return { level: 4, reason: "Less urgent — single resource" };
    }
    return { level: 5, reason: "Non-urgent — stable vitals" };
  }

  const NAMES = [
    "A. Patel", "M. Rivera", "J. Chen", "S. Kim", "D. Brooks",
    "L. Novak", "R. Nair", "K. Okafor", "T. Sato", "E. Garcia",
    "N. Carter", "P. Rossi", "H. Park", "C. Silva", "B. Hall"
  ];

  const STEP_LABELS = {
    triage: "Triage",
    xray: "X-Ray",
    bed: "Treatment Bay",
    trauma: "Trauma Bay",
    discharge: "Discharge",
  };

  const STEP_DURATION = {
    triage: 4.0,
    xray: 5.5,
    bed: 7.0,
    trauma: 8.0,
    discharge: 2.5,
  };

  // Floor plan stations
  const STATIONS = [
    // West Wing: Intake & Reception
    { id: "reception", type: "reception", label: "RECEPTION / CHECK-IN", x: 20, y: 20, w: 220, h: 78, capacity: 2, bg: "#e0f2fe" },
    { id: "waiting", type: "waiting", label: "WAITING ROOM", x: 20, y: 112, w: 220, h: 280, capacity: 8, bg: "#e2e8f0" },
    { id: "ambulance", type: "ambulance", label: "AMBULANCE BAY", x: 20, y: 408, w: 220, h: 192, capacity: 3, bg: "#fee2e2" },
    // Center Spine: Assessment & Diagnostics
    { id: "triage1", type: "triage", label: "TRIAGE DESK", x: 266, y: 20, w: 190, h: 120, capacity: 1, bg: "#dbeafe" },
    { id: "xray1", type: "xray", label: "X-RAY / SCANNER", x: 266, y: 158, w: 190, h: 120, capacity: 1, bg: "#ede9fe" },
    { id: "lab1", type: "lab", label: "LAB / BLOOD DRAW", x: 266, y: 296, w: 190, h: 96, capacity: 1, bg: "#f3e8ff" },
    { id: "trauma1", type: "trauma", label: "TRAUMA / RESUS", x: 266, y: 408, w: 190, h: 192, capacity: 1, bg: "#fecaca" },
    // East Wing: Patient Beds & Treatment Areas
    { id: "bed1", type: "bed", label: "TREATMENT BAY 1", x: 484, y: 20, w: 280, h: 132, capacity: 1, bg: "#dcfce7" },
    { id: "bed2", type: "bed", label: "TREATMENT BAY 2", x: 484, y: 170, w: 280, h: 132, capacity: 1, bg: "#dcfce7" },
    { id: "bed3", type: "bed", label: "TREATMENT BAY 3", x: 484, y: 320, w: 280, h: 132, capacity: 1, bg: "#dcfce7" },
    { id: "proc1", type: "proc", label: "PROCEDURE ROOM", x: 484, y: 470, w: 280, h: 130, capacity: 1, bg: "#ccfbf1" },
    // Far East: Resource Stations & Discharge
    { id: "pharmacy", type: "resource", label: "PHARMACY / MEDS", x: 794, y: 20, w: 346, h: 112, capacity: 0, bg: "#ffedd5" },
    { id: "supply", type: "resource", label: "SUPPLY CABINET", x: 794, y: 150, w: 346, h: 112, capacity: 0, bg: "#f1f5f9" },
    { id: "discharge1", type: "discharge", label: "DISCHARGE DESK", x: 794, y: 320, w: 346, h: 280, capacity: 2, bg: "#fef9c3" },
  ];

  const SHIFT_SECONDS = 180;
  const MAX_DEATHS = 3;

  let state = null;
  let lastTs = 0;

  function resetGame(level = 1) {
    const isL2 = level === 2;
    const isL3 = level === 3;
    state = {
      level,
      running: true,
      paused: false,
      speed: 1,
      timeLeft: SHIFT_SECONDS,
      reputation: 100,
      discharged: 0,
      deaths: 0,
      walkouts: 0,
      score: 0,
      resources: {
        meds: isL3 ? 4 : isL2 ? 5 : 10,
        supplies: isL3 ? 4 : isL2 ? 5 : 10,
        maxMeds: isL3 ? 5 : isL2 ? 6 : 15,
        maxSupplies: isL3 ? 5 : isL2 ? 6 : 15,
        restocksLeft: isL3 ? 1 : isL2 ? 2 : 99,
      },
      switches: {
        powerOn: !isL3, // Level 3 starts in a power outage
        isolationOn: false,
        surgeOn: isL3,
      },
      spawnTimer: 1.5,
      nextId: 1,
      selectedId: null,
      guideStep: 0,
      patients: [],
      staff: [
        { id: "doc1", role: "doctor", label: "DR", color: "#ffffff", accent: "#0284c7", homeStation: "bed1", x: 600, y: 80, tx: 600, ty: 80 },
        { id: "doc2", role: "doctor", label: "DR", color: "#ffffff", accent: "#0284c7", homeStation: "bed2", x: 600, y: 230, tx: 600, ty: 230 },
        { id: "nurse1", role: "nurse", label: "RN", color: "#14b8a6", accent: "#0f766e", homeStation: "triage1", x: 340, y: 95, tx: 340, ty: 95 },
        { id: "nurse2", role: "nurse", label: "RN", color: "#14b8a6", accent: "#0f766e", homeStation: "reception", x: 140, y: 70, tx: 140, ty: 70 },
        { id: "tech1", role: "tech", label: "TX", color: "#8b5cf6", accent: "#5b21b6", homeStation: "xray1", x: 340, y: 220, tx: 340, ty: 220 },
        { id: "traumaDoc", role: "trauma", label: "ER", color: "#dc2626", accent: "#7f1d1d", homeStation: "trauma1", x: 330, y: 510, tx: 330, ty: 510 },
      ],
      toasts: [],
    };
    overlay.classList.add("hidden");
    btnPause.textContent = "⏸ Pause";
    btnSpeed.textContent = "1× Speed";
    btnPower.textContent = state.switches.powerOn ? "⚡ Power: ON" : "⚡ Power: OUTAGE";
    btnIsolation.textContent = state.switches.isolationOn ? "🛡 Isolation: ON" : "🛡 Isolation: OFF";
    btnSurge.textContent = state.switches.surgeOn ? "🚑 Surge: ON" : "🚑 Surge: OFF";
    spawnPatient("walk_in");
    spawnPatient(isL3 ? "ambulance" : "walk_in");
    updateHUD();
  }

  function addToast(text, x, y, color = "#0f172a") {
    state.toasts.push({ text, x, y, color, life: 1.8 });
  }

  function spawnPatient(forcedSource) {
    const waiting = state.patients.filter(p => p.stationId === "waiting");
    const amb = state.patients.filter(p => p.stationId === "ambulance");

    let template;
    if (forcedSource === "ambulance") {
      const crit = CASES.filter(c => evaluateTriage(c).level <= 2);
      template = crit[Math.floor(Math.random() * crit.length)];
    } else if (forcedSource === "walk_in") {
      const walk = CASES.filter(c => evaluateTriage(c).level >= 2);
      template = walk[Math.floor(Math.random() * walk.length)];
    } else {
      template = CASES[Math.floor(Math.random() * CASES.length)];
    }

    const triage = evaluateTriage(template);
    const isAmb = template.source === "ambulance" && triage.level === 1;
    const stationId = isAmb ? "ambulance" : "waiting";
    if (stationId === "waiting" && waiting.length >= 8) return;
    if (stationId === "ambulance" && amb.length >= 3) return;

    const p = {
      id: state.nextId++,
      name: NAMES[Math.floor(Math.random() * NAMES.length)],
      condition: template.label,
      vitals: template.vitals,
      triageReason: triage.reason,
      level: triage.level,
      triaged: isAmb, // Ambulance arrivals are pre-tagged critical
      plan: [...template.plan],
      stepIndex: 0,
      stepProgress: 0,
      stability: 100,
      patience: 100,
      waitTime: 0,
      codeBlue: false,
      codeBlueTimer: 12,
      stationId,
      x: 100,
      y: 100,
    };
    state.patients.push(p);
    layoutPatients();

    const st = getStation(stationId);
    addToast(isAmb ? "🚑 Critical arrival!" : "New walk-in", st.x + st.w / 2, st.y + 40, isAmb ? "#dc2626" : "#0369a1");
  }

  function getStation(id) {
    return STATIONS.find(s => s.id === id);
  }

  function occupantsOf(stationId) {
    return state.patients.filter(p => p.stationId === stationId);
  }

  function nextStepOf(p) {
    return p.plan[p.stepIndex] || null;
  }

  function layoutPatients() {
    for (const st of STATIONS) {
      const occ = occupantsOf(st.id);
      if (st.id === "waiting" || st.id === "ambulance") {
        occ.sort((a, b) => a.level - b.level || a.stability - b.stability || b.waitTime - a.waitTime);
      }
      occ.forEach((p, idx) => {
        if (st.id === "waiting") {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          p.x = st.x + 62 + col * 106;
          p.y = st.y + 72 + row * 72;
        } else if (st.id === "ambulance") {
          p.x = st.x + 115;
          p.y = st.y + 62 + idx * 54;
        } else if (st.capacity === 2) {
          p.x = st.x + 95 + idx * 126;
          p.y = st.y + st.h / 2 + 12;
        } else {
          p.x = st.x + st.w / 2;
          p.y = st.y + st.h / 2 + 12;
        }
      });
    }
  }

  function assignPatientToStation(patient, station) {
    const occ = occupantsOf(station.id);
    if (occ.length >= station.capacity) {
      addToast("Station full!", station.x + station.w / 2, station.y + 30, "#b91c1c");
      return;
    }

    const needed = nextStepOf(patient);
    if (station.type !== needed && station.type !== "waiting") {
      addToast(`Needs ${STEP_LABELS[needed]}`, station.x + station.w / 2, station.y + 30, "#b45309");
      return;
    }

    // Warn if a lower-priority patient takes a treatment space while a critical patient waits
    if ((station.type === "bed" || station.type === "trauma") && patient.level >= 4) {
      const waitingCrit = state.patients.find(p => (p.stationId === "waiting" || p.stationId === "ambulance") && p.level <= 2);
      if (waitingCrit) {
        addToast("⚠ Critical patient waiting!", station.x + station.w / 2, station.y + 18, "#dc2626");
      }
    }

    // Check consumable resource availability for treatment stations
    if (station.type === "bed" && state.resources.meds <= 0) {
      addToast("No meds! Restock Pharmacy", station.x + station.w / 2, station.y + 30, "#ea580c");
      return;
    }
    if ((station.type === "trauma" || station.type === "xray") && state.resources.supplies <= 0) {
      addToast("No supplies! Restock Cabinet", station.x + station.w / 2, station.y + 30, "#0284c7");
      return;
    }

    patient.stationId = station.id;
    patient.stepProgress = 0;
    if (patient.codeBlue && station.type === "trauma") {
      patient.codeBlue = false;
      patient.stability = 45;
      addToast("Stabilized!", station.x + station.w / 2, station.y + 28, "#15803d");
    }
    layoutPatients();
  }

  function resolveSpriteCollisions() {
    const minDist = 28;
    // Keep staff from overlapping each other
    for (let i = 0; i < state.staff.length; i++) {
      for (let j = i + 1; j < state.staff.length; j++) {
        const a = state.staff[i];
        const b = state.staff[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < minDist) {
          const push = (minDist - d) * 0.5;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
    // Keep staff from stacking directly on top of patient sprites
    for (const s of state.staff) {
      for (const p of state.patients) {
        const dx = s.x - p.x;
        const dy = s.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 30) {
          const push = 30 - d;
          s.x += (dx / d) * push;
          s.y += (dy / d) * push;
        }
      }
    }
  }

  function finishShift(won, reason) {
    state.running = false;
    const total = state.discharged + state.deaths + state.walkouts;
    const rate = total > 0 ? Math.round((state.discharged / total) * 100) : 100;

    let grade = "F";
    if (won) {
      if (rate >= 95 && state.deaths === 0 && state.reputation >= 90) grade = "S";
      else if (rate >= 85 && state.deaths <= 1) grade = "A";
      else if (rate >= 70) grade = "B";
      else grade = "C";
    }

    ovTitle.textContent = won ? `Victory! Level ${state.level} Complete` : "Game Over — Shift Failed";
    ovTitle.style.color = won ? "#4ade80" : "#f87171";
    ovDesc.textContent = reason;
    ovStats.innerHTML = `
      <div><strong>Performance Grade:</strong> <span style="color:${won ? "#fde047" : "#f87171"};font-size:18px;">${grade}</span></div>
      <div><strong>Final Score:</strong> ${state.score}</div>
      <div><strong>Reputation:</strong> ${Math.max(0, Math.round(state.reputation))}%</div>
      <div><strong>Survival Rate:</strong> ${rate}% (${state.discharged} discharged)</div>
      <div><strong>Deaths:</strong> ${state.deaths} | <strong>Walk-outs:</strong> ${state.walkouts}</div>
      <div><strong>Reserves Left:</strong> ${state.resources.meds} Meds · ${state.resources.supplies} Supplies</div>
    `;
    ovStats.classList.remove("hidden");
    btnStart.textContent = won ? "Replay Level 1" : "Retry Level 1";
    overlay.classList.remove("hidden");
  }

  function update(dt) {
    if (!state.running || state.paused) return;
    const scaled = dt * state.speed;

    state.timeLeft = Math.max(0, state.timeLeft - scaled);
    if (state.timeLeft <= 0) {
      finishShift(true, "You kept the ER running until shift change. Great triage under pressure!");
      return;
    }

    // Dynamic arrival rate gets faster as shift progresses (affected by Isolation / Surge switches)
    const progress = 1 - state.timeLeft / SHIFT_SECONDS;
    let spawnInterval = Math.max(4.5, 9.5 - progress * 4.5);
    if (state.switches.isolationOn) spawnInterval *= 1.45;
    if (state.switches.surgeOn) spawnInterval *= 0.6;
    state.spawnTimer -= scaled;
    if (state.spawnTimer <= 0) {
      spawnPatient(state.switches.surgeOn && Math.random() < 0.55 ? "ambulance" : undefined);
      state.spawnTimer = spawnInterval;
    }

    // Update patients
    const toRemove = [];
    for (const p of state.patients) {
      const meta = LEVEL_META[p.level];
      const st = getStation(p.stationId);
      const needed = nextStepOf(p);

      // Process treatment step if inside matching station
      if (st && st.type === needed) {
        const dur = STEP_DURATION[needed] || 4;
        const powerFactor = state.switches.powerOn ? 1 : 0.5;
        p.stepProgress += (scaled * powerFactor) / dur;
        // Slowly stabilize while actively treated
        if (!p.codeBlue) {
          p.stability = Math.min(100, p.stability + scaled * 2.5);
        }
        if (p.stepProgress >= 1) {
          if (needed === "triage") p.triaged = true;
          if (needed === "bed" && state.resources.meds > 0) state.resources.meds -= 1;
          if ((needed === "trauma" || needed === "xray") && state.resources.supplies > 0) state.resources.supplies -= 1;
          p.stepIndex += 1;
          p.stepProgress = 0;

          if (p.stepIndex >= p.plan.length) {
            state.discharged += 1;
            const baseBonus = Math.round(p.stability) + (6 - p.level) * 40;
            const bonus = state.switches.surgeOn ? Math.round(baseBonus * 1.5) : baseBonus;
            state.score += bonus;
            state.reputation = Math.min(100, state.reputation + 2);
            addToast(`+${bonus} Discharged`, st.x + st.w / 2, st.y + 30, "#15803d");
            toRemove.push(p.id);
            continue;
          } else {
            addToast(`Next: ${STEP_LABELS[nextStepOf(p)]}`, st.x + st.w / 2, st.y + 30, "#0369a1");
          }
        }
      } else {
        p.waitTime += scaled;
        // Decay stability when waiting
        if (p.codeBlue) {
          p.codeBlueTimer -= scaled;
          if (p.codeBlueTimer <= 0) {
            state.deaths += 1;
            state.reputation = Math.max(0, state.reputation - 22);
            addToast("PATIENT LOST", p.x, p.y - 24, "#991b1b");
            toRemove.push(p.id);
            continue;
          }
        } else {
          const decayMult = (state.switches.isolationOn && p.stationId === "waiting") ? 0.6 : 1;
          p.stability = Math.max(0, p.stability - meta.decay * decayMult * scaled);
          if (p.stability <= 0) {
            p.codeBlue = true;
            p.codeBlueTimer = 12;
            p.triaged = true;
            addToast("CODE BLUE!", p.x, p.y - 26, "#dc2626");
          }
        }

        // Patience decay for walk-ins in waiting room
        if (p.stationId === "waiting" && meta.patienceDecay > 0) {
          p.patience = Math.max(0, p.patience - meta.patienceDecay * scaled);
          if (p.patience <= 0) {
            state.walkouts += 1;
            state.reputation = Math.max(0, state.reputation - 8);
            addToast("Walked out!", p.x, p.y - 24, "#b45309");
            toRemove.push(p.id);
            continue;
          }
        }
      }
    }

    if (toRemove.length > 0) {
      state.patients = state.patients.filter(p => !toRemove.includes(p.id));
      if (toRemove.includes(state.selectedId)) state.selectedId = null;
      layoutPatients();
    }

    // Update staff targets & smooth movement
    for (const s of state.staff) {
      let targetPatient = null;
      if (s.role === "doctor") {
        targetPatient = state.patients.find(p => p.stationId.startsWith("bed") && (s.id === "doc1" ? p.stationId === "bed1" : p.stationId !== "bed1"));
      } else if (s.role === "nurse") {
        targetPatient = state.patients.find(p => p.stationId === (s.id === "nurse1" ? "triage1" : "waiting"));
      } else if (s.role === "tech") {
        targetPatient = state.patients.find(p => p.stationId === "xray1" || p.stationId === "lab1");
      } else if (s.role === "trauma") {
        targetPatient = state.patients.find(p => p.stationId === "trauma1");
      }

      if (targetPatient) {
        s.tx = targetPatient.x - 28;
        s.ty = targetPatient.y - 6;
      } else {
        const home = getStation(s.homeStation);
        if (home) {
          s.tx = home.x + 36;
          s.ty = home.y + home.h - 26;
        }
      }

      const dx = s.tx - s.x;
      const dy = s.ty - s.y;
      const dist = Math.hypot(dx, dy);
      const speed = 95 * scaled;
      if (dist > 1) {
        s.x += (dx / dist) * Math.min(speed, dist);
        s.y += (dy / dist) * Math.min(speed, dist);
      }
    }

    // Sprite collision detection & soft separation (staff vs staff, staff vs patients)
    resolveSpriteCollisions();

    // Level completion based on successful resource management
    const goalDischarged = state.level === 3 ? 9 : state.level === 2 ? 7 : 5;
    const minRep = state.level === 3 ? 65 : 60;
    if (state.discharged >= goalDischarged && state.reputation >= minRep && state.resources.meds > 0 && state.resources.supplies > 0) {
      const nextMsg = state.level === 3
        ? "Level 3 Complete! You survived the Advanced ER under surge, outage, and strict scarcity!"
        : state.level === 2
          ? "Level 2 Complete! You mastered limited-resource ER allocation. Try Level 3!"
          : "Stage 1 Complete! You discharged 5 patients with healthy reserves. Try Level 2 or 3!";
      finishShift(true, nextMsg);
      return;
    }

    // Update toasts
    state.toasts.forEach(t => {
      t.y -= scaled * 18;
      t.life -= scaled;
    });
    state.toasts = state.toasts.filter(t => t.life > 0);

    // Fail checks
    if (state.deaths >= MAX_DEATHS) {
      finishShift(false, `Fatalities reached the shift limit (${MAX_DEATHS}).`);
      return;
    }
    if (state.reputation <= 0) {
      finishShift(false, "Hospital reputation dropped to 0%.");
      return;
    }

    updateHUD();
  }

  function updateHUD() {
    const mins = Math.floor(state.timeLeft / 60);
    const secs = Math.floor(state.timeLeft % 60);
    uiTime.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    uiPatients.textContent = state.patients.length;
    uiRep.textContent = `${Math.round(state.reputation)}%`;
    uiDischarged.textContent = state.discharged;
    uiDeaths.textContent = `${state.deaths} / ${MAX_DEATHS}`;
    uiWalkouts.textContent = state.walkouts;
    const bedStations = STATIONS.filter(s => s.type === "bed" || s.type === "trauma" || s.type === "proc");
    const bedsFree = bedStations.filter(s => occupantsOf(s.id).length < s.capacity).length;
    const equipStations = STATIONS.filter(s => s.type === "xray" || s.type === "lab");
    const equipFree = equipStations.filter(s => occupantsOf(s.id).length < s.capacity).length;
    const staffBusy = state.staff.filter(s => {
      if (s.role === "doctor") return state.patients.some(p => p.stationId.startsWith("bed") && (s.id === "doc1" ? p.stationId === "bed1" : p.stationId !== "bed1"));
      if (s.role === "nurse") return state.patients.some(p => p.stationId === (s.id === "nurse1" ? "triage1" : "waiting"));
      if (s.role === "tech") return state.patients.some(p => p.stationId === "xray1" || p.stationId === "lab1");
      if (s.role === "trauma") return state.patients.some(p => p.stationId === "trauma1");
      return false;
    }).length;
    const staffFree = state.staff.length - staffBusy;

    uiBeds.textContent = `${bedsFree} / ${bedStations.length}`;
    uiStaff.textContent = `${staffFree} / ${state.staff.length}`;
    uiEquip.textContent = `${equipFree} / ${equipStations.length}`;
    uiMeds.textContent = state.resources.meds;
    uiSupplies.textContent = state.resources.supplies;
    uiScore.textContent = state.score;

    const waitingPatients = state.patients.filter(p => p.stationId === "waiting" || p.stationId === "ambulance");
    const activePatients = state.patients.filter(p => p.stationId !== "waiting" && p.stationId !== "ambulance");
    const maxWait = waitingPatients.length > 0 ? Math.floor(Math.max(...waitingPatients.map(p => p.waitTime))) : 0;
    const totalDone = state.discharged + state.deaths + state.walkouts;
    const rate = totalDone > 0 ? Math.round((state.discharged / totalDone) * 100) : 100;
    const pCounts = [1, 2, 3, 4, 5].map(l => state.patients.filter(p => p.level === l).length);
    erStatus.innerHTML = `
      <div>Waiting: <strong>${waitingPatients.length}</strong> (max ${maxWait}s)</div>
      <div>In Treatment: <strong>${activePatients.length}</strong></div>
      <div>Priorities: <strong>L1:${pCounts[0]} L2:${pCounts[1]} L3:${pCounts[2]} L4:${pCounts[3]} L5:${pCounts[4]}</strong></div>
      <div>Completed: <strong>${state.discharged}</strong> (${rate}% saved)</div>
      <div>Beds: <strong>${bedsFree}/${bedStations.length}</strong> · Equip: <strong>${equipFree}/${equipStations.length}</strong></div>
      <div>Meds: <strong>${state.resources.meds}</strong> · Supplies: <strong>${state.resources.supplies}</strong></div>
    `;

    // Guided starter stage progression
    if (state.guideStep === 0 && state.patients.some(p => p.stationId === "triage1" || p.triaged)) {
      state.guideStep = 1;
    }
    if (state.guideStep === 1 && state.patients.some(p => p.stationId.startsWith("bed") || p.stationId === "trauma1" || p.stationId === "xray1")) {
      state.guideStep = 2;
    }
    if (state.guideStep === 2 && state.discharged >= 1) {
      state.guideStep = 3;
    }
    const GUIDE_MESSAGES = [
      "<strong>Stage 1 · Step 1/3:</strong> Click a patient in the Waiting Room and assign them to the <strong>Triage Desk</strong> to reveal priority.",
      "<strong>Stage 1 · Step 2/3:</strong> Prioritize the highest acuity patient (L1–L2 first) and assign them to an open <strong>Bed, X-Ray, or Trauma Bay</strong>.",
      "<strong>Stage 1 · Step 3/3:</strong> Send a finished patient to the <strong>Discharge Desk</strong>. Click Pharmacy/Supply Cabinet to restock!",
      "<strong>Stage 1 Complete!</strong> Great work — manage the incoming rush until the shift timer ends."
    ];
    guideText.innerHTML = GUIDE_MESSAGES[state.guideStep];

    const p = state.patients.find(pt => pt.id === state.selectedId);
    if (!p) {
      inspectorBody.className = "muted";
      inspectorBody.innerHTML = "Click a patient to inspect vitals and assign them to an available station.";
      return;
    }

    const meta = LEVEL_META[p.level];
    const stabColor = p.stability > 55 ? "#22c55e" : p.stability > 30 ? "#eab308" : "#ef4444";
    const stepsHtml = p.plan.map((s, idx) => {
      const cls = idx < p.stepIndex ? "step-done" : idx === p.stepIndex ? "step-next" : "";
      return `<li class="${cls}">${STEP_LABELS[s]}</li>`;
    }).join("");

    const nextStep = nextStepOf(p);
    const openMatch = nextStep
      ? STATIONS.find(s => s.type === nextStep && occupantsOf(s.id).length < s.capacity)
      : null;

    inspectorBody.className = "";
    inspectorBody.innerHTML = `
      <div class="p-badge" style="background:${p.triaged ? meta.color : "#64748b"}">
        ${p.triaged ? `L${p.level} · ${meta.name}` : "Untriaged"}
      </div>
      <div><strong>${p.name}</strong></div>
      <div style="color:#94a3b8;font-size:12px;margin-bottom:8px;">
        ${p.triaged ? p.condition : "Needs triage assessment"}
      </div>
      ${p.triaged ? `<div style="font-size:11px;color:#cbd5e1;background:#0f172a;padding:6px 8px;border-radius:6px;margin-bottom:8px;">
        <strong>Vitals:</strong> HR ${p.vitals.hr} · SpO₂ ${p.vitals.spo2}% · ${p.vitals.temp}°C<br/>
        <strong>Triage:</strong> ${p.triageReason}
      </div>` : ""}
      <div>Stability: <strong>${p.codeBlue ? "CODE BLUE" : Math.round(p.stability) + "%"}</strong></div>
      <div class="bar"><div style="width:${p.stability}%;background:${stabColor}"></div></div>
      <div>Patience: <strong>${Math.round(p.patience)}%</strong></div>
      <div class="bar"><div style="width:${p.patience}%;background:#38bdf8"></div></div>
      <div>Wait Time: <strong>${Math.floor(p.waitTime)}s</strong></div>
      <div style="margin-top:6px;"><strong>Treatment Plan:</strong></div>
      <ul class="step-list">${stepsHtml}</ul>
      ${nextStep ? `<button id="btn-quick-assign" style="width:100%;margin-top:8px;" ${openMatch ? "" : "disabled"}>
        ${openMatch ? `Assign → ${openMatch.label}` : `No open ${STEP_LABELS[nextStep]}`}
      </button>` : ""}
      <div style="font-size:12px;color:#94a3b8;margin-top:6px;">
        Click a highlighted station to move this patient.
      </div>
    `;

    const quickBtn = document.getElementById("btn-quick-assign");
    if (quickBtn && openMatch) {
      quickBtn.addEventListener("click", () => {
        assignPatientToStation(p, openMatch);
        updateHUD();
      });
    }
  }

  function drawStationFurniture(st) {
    ctx.save();
    if (st.type === "reception") {
      // Reception counter + monitor
      ctx.fillStyle = "#0ea5e9";
      ctx.beginPath(); ctx.roundRect(st.x + 24, st.y + 34, st.w - 48, 22, 6); ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(st.x + 42, st.y + 38, 24, 14);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(st.x + 44, st.y + 40, 20, 10);
    } else if (st.type === "waiting") {
      // Rows of waiting room chairs
      ctx.fillStyle = "#94a3b8";
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.beginPath();
          ctx.roundRect(st.x + 26 + c * 44, st.y + 62 + r * 72, 30, 16, 4);
          ctx.fill();
        }
      }
      // Small magazine table
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(st.x + 76, st.y + 250, 68, 22);
    } else if (st.type === "ambulance") {
      // Striped hazard border + ambulance silhouette
      ctx.fillStyle = "#fca5a5";
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(st.x + 16 + i * 32, st.y + st.h - 14, 18, 6);
      }
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#dc2626";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(st.x + 26, st.y + 48, 168, 86, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(st.x + 98, st.y + 72, 24, 8);
      ctx.fillRect(st.x + 106, st.y + 64, 8, 24);
    } else if (st.type === "triage") {
      // Triage desk + vitals monitor
      ctx.fillStyle = "#60a5fa";
      ctx.beginPath(); ctx.roundRect(st.x + 26, st.y + 40, st.w - 52, 26, 6); ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(st.x + 118, st.y + 44, 24, 16);
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(st.x + 121, st.y + 50, 18, 2);
    } else if (st.type === "xray") {
      // X-Ray bed + scanner gantry
      ctx.fillStyle = "#c4b5fd";
      ctx.beginPath(); ctx.roundRect(st.x + 34, st.y + 46, 122, 46, 8); ctx.fill();
      ctx.fillStyle = "#6d28d9";
      ctx.beginPath(); ctx.roundRect(st.x + 76, st.y + 38, 38, 62, 6); ctx.fill();
    } else if (st.type === "lab") {
      // Lab bench + test tubes
      ctx.fillStyle = "#a855f7";
      ctx.beginPath(); ctx.roundRect(st.x + 22, st.y + 42, st.w - 44, 22, 5); ctx.fill();
      ctx.fillStyle = "#f8fafc";
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(st.x + 40 + i * 28, st.y + 46, 10, 14);
      }
    } else if (st.type === "trauma") {
      // Trauma bed + crash cart + ECG
      ctx.fillStyle = "#f87171";
      ctx.beginPath(); ctx.roundRect(st.x + 42, st.y + 56, 106, 94, 10); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(st.x + 56, st.y + 64, 78, 20);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(st.x + 16, st.y + 136, 22, 36); // crash cart
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(st.x + 152, st.y + 60, 26, 22); // ECG monitor
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(st.x + 155, st.y + 70, 20, 2);
    } else if (st.type === "bed") {
      // Standard hospital bed + pillow + IV stand
      ctx.fillStyle = "#86efac";
      ctx.strokeStyle = "#16a34a";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(st.x + 70, st.y + 40, 140, 68, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.roundRect(st.x + 80, st.y + 48, 32, 52, 6); ctx.fill();
      // IV pole
      ctx.fillStyle = "#64748b";
      ctx.beginPath(); ctx.arc(st.x + 48, st.y + 52, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath(); ctx.arc(st.x + 48, st.y + 52, 4, 0, Math.PI * 2); ctx.fill();
      // Bedside monitor
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(st.x + 224, st.y + 44, 30, 24);
      ctx.fillStyle = "#4ade80";
      ctx.fillRect(st.x + 228, st.y + 55, 22, 2);
    } else if (st.type === "proc") {
      // Surgical table + overhead lamp
      ctx.fillStyle = "#5eead4";
      ctx.beginPath(); ctx.roundRect(st.x + 72, st.y + 42, 136, 56, 8); ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath(); ctx.arc(st.x + 140, st.y + 70, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(st.x + 26, st.y + 52, 32, 40); // instrument tray
    } else if (st.type === "resource") {
      // Shelves & restock badge
      const accent = st.id === "pharmacy" ? "#ea580c" : "#0284c7";
      ctx.fillStyle = accent;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.roundRect(st.x + 26 + i * 74, st.y + 42, 58, 28, 5); ctx.fill();
      }
      ctx.fillStyle = "#334155";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("CLICK TO RESTOCK", st.x + st.w / 2, st.y + st.h - 14);
    } else if (st.type === "discharge") {
      // Discharge desk + exit arrows
      ctx.fillStyle = "#facc15";
      ctx.beginPath(); ctx.roundRect(st.x + 36, st.y + 48, st.w - 72, 28, 6); ctx.fill();
      ctx.fillStyle = "#854d0e";
      ctx.font = "bold 13px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("EXIT  →", st.x + st.w / 2, st.y + st.h - 28);
    }
    ctx.restore();
  }

  function drawStaffSprite(s) {
    ctx.save();
    // Shadow
    ctx.fillStyle = "rgba(15, 23, 42, 0.18)";
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 15, 13, 5, 0, 0, Math.PI * 2); ctx.fill();

    // Shoulders / scrubs or coat
    ctx.fillStyle = s.color;
    ctx.strokeStyle = s.accent;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(s.x - 12, s.y - 4, 24, 16, 7); ctx.fill(); ctx.stroke();

    // Head
    ctx.fillStyle = "#fde68a";
    ctx.strokeStyle = "#92400e";
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(s.x, s.y - 10, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Role badge
    ctx.fillStyle = s.role === "doctor" ? "#0284c7" : "#ffffff";
    ctx.font = "bold 8px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(s.label, s.x, s.y + 4);
    ctx.restore();
  }

  function drawPatientSprite(p, isSelected, pulse) {
    const meta = LEVEL_META[p.level];
    const urgentRing = p.codeBlue || p.stability < 30;
    const gownColor = p.triaged ? meta.color : "#64748b";

    // Shadow
    ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 20, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Urgent pulse ring
    if (urgentRing) {
      ctx.strokeStyle = `rgba(220, 38, 38, ${0.4 + pulse * 0.6})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 26 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Selection ring
    if (isSelected) {
      ctx.strokeStyle = "#0ea5e9";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 25, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Shoulders / hospital gown
    ctx.fillStyle = gownColor;
    ctx.beginPath();
    ctx.roundRect(p.x - 16, p.y - 4, 32, 20, 9);
    ctx.fill();

    // Head
    ctx.fillStyle = "#fed7aa";
    ctx.strokeStyle = "#7c2d12";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 10, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Acuity tag on gown
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p.triaged ? `L${p.level}` : "?", p.x, p.y + 6);

    // Stability mini-bar below
    const bw = 38;
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(p.x - bw / 2, p.y + 22, bw, 5);
    ctx.fillStyle = p.stability > 55 ? "#22c55e" : p.stability > 30 ? "#eab308" : "#ef4444";
    ctx.fillRect(p.x - bw / 2, p.y + 22, bw * (p.stability / 100), 5);

    // Treatment progress ring
    if (p.stepProgress > 0) {
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.stepProgress);
      ctx.stroke();
    }
  }

  function render() {
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Subtle hospital floor grid
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    for (let x = 0; x < LOGICAL_W; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, LOGICAL_H); ctx.stroke();
    }
    for (let y = 0; y < LOGICAL_H; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(LOGICAL_W, y); ctx.stroke();
    }

    const selected = state ? state.patients.find(p => p.id === state.selectedId) : null;
    const needed = selected ? nextStepOf(selected) : null;

    // Draw stations
    for (const st of STATIONS) {
      const occ = state ? occupantsOf(st.id) : [];
      const isTarget = selected && st.type === needed && occ.length < st.capacity;

      ctx.fillStyle = st.bg;
      ctx.beginPath();
      ctx.roundRect(st.x, st.y, st.w, st.h, 12);
      ctx.fill();

      ctx.lineWidth = isTarget ? 4 : 2;
      ctx.strokeStyle = isTarget ? "#0ea5e9" : "#94a3b8";
      ctx.stroke();

      ctx.fillStyle = "#334155";
      ctx.font = "bold 12px Segoe UI, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(st.label, st.x + 12, st.y + 22);

      ctx.fillStyle = "#64748b";
      ctx.font = "11px Segoe UI, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`${occ.length}/${st.capacity}`, st.x + st.w - 12, st.y + 22);

      drawStationFurniture(st);
    }

    if (!state) return;

    // Draw staff sprites
    for (const s of state.staff) {
      drawStaffSprite(s);
    }

    // Draw patients
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160);
    for (const p of state.patients) {
      drawPatientSprite(p, p.id === state.selectedId, pulse);
    }

    // Floating toasts
    ctx.textAlign = "center";
    ctx.font = "bold 13px Segoe UI, sans-serif";
    for (const t of state.toasts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    if (state) update(dt);
    render();
    requestAnimationFrame(loop);
  }

  canvas.addEventListener("click", (e) => {
    if (!state || !state.running) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (LOGICAL_W / rect.width);
    const y = (e.clientY - rect.top) * (LOGICAL_H / rect.height);

    // 1. Check if user clicked a resource station to restock
    const clickedResource = STATIONS.find(
      s => s.type === "resource" && x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h
    );
    if (clickedResource) {
      if (state.resources.restocksLeft <= 0) {
        addToast("No restocks left!", clickedResource.x + clickedResource.w / 2, clickedResource.y + 40, "#dc2626");
        return;
      }
      if (state.level === 2) state.resources.restocksLeft -= 1;
      if (clickedResource.id === "pharmacy") {
        state.resources.meds = state.resources.maxMeds;
        const leftNote = state.level === 2 ? ` (${state.resources.restocksLeft} left)` : "";
        addToast(`Meds restocked!${leftNote}`, clickedResource.x + clickedResource.w / 2, clickedResource.y + 40, "#ea580c");
      } else if (clickedResource.id === "supply") {
        state.resources.supplies = state.resources.maxSupplies;
        const leftNote = state.level === 2 ? ` (${state.resources.restocksLeft} left)` : "";
        addToast(`Supplies restocked!${leftNote}`, clickedResource.x + clickedResource.w / 2, clickedResource.y + 40, "#0284c7");
      }
      updateHUD();
      return;
    }

    // 2. Check if user clicked a patient
    const clickedPatient = state.patients.find(p => Math.hypot(p.x - x, p.y - y) <= 23);
    if (clickedPatient) {
      state.selectedId = clickedPatient.id;
      updateHUD();
      return;
    }

    // 2. If a patient is selected, check if user clicked a station
    if (state.selectedId !== null) {
      const selected = state.patients.find(p => p.id === state.selectedId);
      const clickedStation = STATIONS.find(s => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
      if (selected && clickedStation) {
        assignPatientToStation(selected, clickedStation);
        updateHUD();
      }
    }
  });

  btnPower.addEventListener("click", () => {
    if (!state || !state.running) return;
    state.switches.powerOn = !state.switches.powerOn;
    btnPower.textContent = state.switches.powerOn ? "⚡ Power: ON" : "⚡ Power: OUTAGE";
    addToast(state.switches.powerOn ? "Power restored" : "Power outage (0.5× speed)", LOGICAL_W / 2, 50, state.switches.powerOn ? "#15803d" : "#dc2626");
  });

  btnIsolation.addEventListener("click", () => {
    if (!state || !state.running) return;
    state.switches.isolationOn = !state.switches.isolationOn;
    btnIsolation.textContent = state.switches.isolationOn ? "🛡 Isolation: ON" : "🛡 Isolation: OFF";
    addToast(state.switches.isolationOn ? "Isolation active" : "Isolation off", LOGICAL_W / 2, 50, "#0284c7");
  });

  btnSurge.addEventListener("click", () => {
    if (!state || !state.running) return;
    state.switches.surgeOn = !state.switches.surgeOn;
    btnSurge.textContent = state.switches.surgeOn ? "🚑 Surge: ON" : "🚑 Surge: OFF";
    addToast(state.switches.surgeOn ? "Code Surge: 1.5× score!" : "Surge ended", LOGICAL_W / 2, 50, "#ea580c");
  });

  btnPause.addEventListener("click", () => {
    if (!state || !state.running) return;
    state.paused = !state.paused;
    btnPause.textContent = state.paused ? "▶ Resume" : "⏸ Pause";
  });

  btnSpeed.addEventListener("click", () => {
    if (!state || !state.running) return;
    state.speed = state.speed === 1 ? 2 : 1;
    btnSpeed.textContent = `${state.speed}× Speed`;
  });

  btnRestart.addEventListener("click", () => {
    resetGame(state ? state.level : 1);
  });

  btnStart.addEventListener("click", () => resetGame(1));
  btnLevel2.addEventListener("click", () => resetGame(2));
  btnLevel3.addEventListener("click", () => resetGame(3));
  btnGuideHide.addEventListener("click", () => guideBar.classList.add("hidden"));

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space" && state && state.running) {
      e.preventDefault();
      state.paused = !state.paused;
      btnPause.textContent = state.paused ? "▶ Resume" : "⏸ Pause";
    }
  });

  render();
  requestAnimationFrame(loop);
})();

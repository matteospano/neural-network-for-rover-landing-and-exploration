(() => {
  const SAVE_KEY = "rover_evo_save_v3";
  const COOLDOWN_SEC = 15;
  const ROVER_COUNT = 5;
  const MAX_SLOTS = 8;
  const OUT_COUNT = 3;

  // All 8 single inputs for Act 1
  const INPUTS = {
    altitude: {
      label: "ALTITUDE",
      read: (r, g) => Math.min(1, Math.max(0, (g.y - (r.y + 12)) / 260)),
    },
    v_velocity: {
      label: "V-VELOCITY",
      read: (r) => Math.max(-1, Math.min(1, r.vy / 4.0)),
    },
    tilt_angle: {
      label: "TILT ANGLE",
      read: (r) => Math.max(-1, Math.min(1, r.angle / 1.1)),
    },
    gyro_rate: {
      label: "GYRO RATE",
      read: (r) => Math.max(-1, Math.min(1, r.angVel / 0.09)),
    },
    wind_speed: {
      label: "WIND SPEED",
      read: (_r, _g, wind) => Math.max(-1, Math.min(1, wind * 18)),
    },
    h_drift: {
      label: "H-DRIFT",
      read: (r) => Math.max(-1, Math.min(1, r.vx / 2.6)),
    },
    slope_angle: {
      label: "SLOPE ANGLE",
      read: (_r, g) => Math.max(-1, Math.min(1, g.slope / 0.7)),
    },
    ground_prox: {
      label: "GROUND PROX",
      read: (r, g) => {
        const alt = Math.max(0, g.y - (r.y + 12));
        return alt < 75 ? 1 - alt / 75 : 0;
      },
    },
  };

  // Expanded BRAIN column (up to 8 slots, 6 H1 nodes, 4 H2 nodes) + 3 Act 1 columns
  const COLUMNS = [
    {
      title: "BRAIN",
      items: [
        { id: "slot_3", name: "+1 Input Slot", desc: "3 input slots." },
        { id: "h1_3", name: "+1 Layer-1 Node", desc: "3 nodes in layer 1." },
        { id: "slot_4", name: "+1 Input Slot", desc: "4 input slots." },
        { id: "h1_4", name: "+1 Layer-1 Node", desc: "4 nodes in layer 1." },
        { id: "h2_2", name: "+2 Layer-2 Nodes", desc: "Adds hidden layer 2." },
        { id: "slot_6", name: "+2 Input Slots", desc: "6 input slots." },
        { id: "h1_6", name: "+2 Layer-1 Nodes", desc: "6 nodes in layer 1." },
        { id: "slot_8_h2_4", name: "8 Slots & +2 L2", desc: "All 8 slots & 4 L2 nodes." },
      ],
    },
    {
      title: "SENSORS",
      items: [
        { id: "sen_wind", name: "Wind & Drift", desc: "Unlocks WIND & H-DRIFT." },
        { id: "sen_slope", name: "Slope & Prox", desc: "Unlocks SLOPE & PROX." },
      ],
    },
    {
      title: "THRUSTERS",
      items: [
        { id: "rcs_jets", name: "RCS Jets", desc: "Left & right rotation." },
        { id: "leg_flex", name: "Flex Legs", desc: "Slope & impact cushion." },
        { id: "fine_thrust", name: "Fine Throttle", desc: "Gradual main thruster." },
      ],
    },
    {
      title: "REWARD",
      items: [
        { id: "soft_touch", name: "Soft Touch", desc: "Rewards low impact vy." },
        { id: "level_hull", name: "Level Hull", desc: "Rewards upright hull." },
        { id: "fuel_save", name: "Fuel Margin", desc: "Bonus for saved fuel." },
      ],
    },
  ];

  const defaultState = () => ({
    tokenReady: true,
    cooldown: 0,
    unlocked: [],
    act2Unlocked: false,
    act3Unlocked: false,
    slots: ["altitude", "tilt_angle"],
    gen: 1,
    best: 0,
    landings: 0,
    // w1: [h1][MAX_SLOTS], b1: [h1]
    // w2: [h2][h1], b2: [h2]  (if h2 === 0, direct h1 -> out)
    // w3: [out][h2 or h1], b3: [out]
    weights: null,
  });

  let state = loadState();
  let currentAct = "act1";
  let speed = 1;

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultState();
      return { ...defaultState(), ...JSON.parse(raw) };
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  }

  function getSlotCount() {
    let n = 2;
    if (state.unlocked.includes("slot_3")) n = 3;
    if (state.unlocked.includes("slot_4")) n = 4;
    if (state.unlocked.includes("slot_6")) n = 6;
    if (state.unlocked.includes("slot_8_h2_4")) n = 8;
    return n;
  }

  function getH1Count() {
    let n = 2;
    if (state.unlocked.includes("h1_3")) n = 3;
    if (state.unlocked.includes("h1_4")) n = 4;
    if (state.unlocked.includes("h1_6")) n = 6;
    return n;
  }

  function getH2Count() {
    let n = 0;
    if (state.unlocked.includes("h2_2")) n = 2;
    if (state.unlocked.includes("slot_8_h2_4")) n = 4;
    return n;
  }

  function getUnlockedInputIds() {
    // All 8 inputs are available to pick once unlocked, with base 4 always ready
    const ids = ["altitude", "v_velocity", "tilt_angle", "gyro_rate"];
    if (state.unlocked.includes("sen_wind")) ids.push("wind_speed", "h_drift");
    if (state.unlocked.includes("sen_slope")) ids.push("slope_angle", "ground_prox");
    return ids;
  }

  function syncSlots() {
    const count = getSlotCount();
    const avail = getUnlockedInputIds();
    while (state.slots.length < count) {
      const next = avail.find((id) => !state.slots.includes(id));
      state.slots.push(next || avail[0]);
    }
    if (state.slots.length > count) {
      state.slots = state.slots.slice(0, count);
    }
  }

  function ensureWeights() {
    const h1 = getH1Count();
    const h2 = getH2Count();
    const prevH2 = state.weights?.h2Count ?? 0;

    let w = state.weights || {
      h1Count: h1,
      h2Count: h2,
      w1: [],
      b1: [],
      w2: [],
      b2: [],
      w3: [],
      b3: [],
    };

    // Layer 1 weights: [h1][MAX_SLOTS]
    for (let i = 0; i < h1; i++) {
      if (!w.w1[i]) w.w1[i] = [];
      for (let s = 0; s < MAX_SLOTS; s++) {
        if (typeof w.w1[i][s] !== "number") {
          // Slight negative/neutral bias so initial net doesn't blindly max thrust
          w.w1[i][s] = (Math.random() - 0.5) * 0.4;
        }
      }
      w.w1[i].length = MAX_SLOTS;
      if (typeof w.b1[i] !== "number") w.b1[i] = -0.15;
    }
    w.w1.length = h1;
    w.b1.length = h1;

    // If layer 2 count changed, rebuild downstream connections cleanly while keeping L1
    if (prevH2 !== h2) {
      w.w2 = [];
      w.b2 = [];
      w.w3 = [];
      w.b3 = [];
    }

    if (h2 > 0) {
      for (let j = 0; j < h2; j++) {
        if (!w.w2[j]) w.w2[j] = [];
        for (let i = 0; i < h1; i++) {
          if (typeof w.w2[j][i] !== "number") w.w2[j][i] = (Math.random() - 0.5) * 0.4;
        }
        w.w2[j].length = h1;
        if (typeof w.b2[j] !== "number") w.b2[j] = -0.1;
      }
      w.w2.length = h2;
      w.b2.length = h2;

      for (let o = 0; o < OUT_COUNT; o++) {
        if (!w.w3[o]) w.w3[o] = [];
        for (let j = 0; j < h2; j++) {
          if (typeof w.w3[o][j] !== "number") {
            w.w3[o][j] = o === 0 ? -0.25 : (Math.random() - 0.5) * 0.3;
          }
        }
        w.w3[o].length = h2;
        if (typeof w.b3[o] !== "number") w.b3[o] = o === 0 ? -0.35 : -0.2;
      }
      w.w3.length = OUT_COUNT;
      w.b3.length = OUT_COUNT;
    } else {
      w.w2 = [];
      w.b2 = [];
      for (let o = 0; o < OUT_COUNT; o++) {
        if (!w.w3[o]) w.w3[o] = [];
        for (let i = 0; i < h1; i++) {
          if (typeof w.w3[o][i] !== "number") {
            w.w3[o][i] = o === 0 ? -0.25 : (Math.random() - 0.5) * 0.3;
          }
        }
        w.w3[o].length = h1;
        if (typeof w.b3[o] !== "number") w.b3[o] = o === 0 ? -0.35 : -0.2;
      }
      w.w3.length = OUT_COUNT;
      w.b3.length = OUT_COUNT;
    }

    w.h1Count = h1;
    w.h2Count = h2;
    state.weights = w;
    return w;
  }

  function resetSlotWeights(slotIdx) {
    const w = ensureWeights();
    for (let i = 0; i < w.w1.length; i++) {
      w.w1[i][slotIdx] = 0;
    }
  }

  function cloneWeights(src) {
    return {
      h1Count: src.h1Count,
      h2Count: src.h2Count,
      w1: src.w1.map((r) => [...r]),
      b1: [...src.b1],
      w2: src.w2.map((r) => [...r]),
      b2: [...src.b2],
      w3: src.w3.map((r) => [...r]),
      b3: [...src.b3],
    };
  }

  function mutateWeights(src, rate = 0.35, amp = 0.25) {
    const m = cloneWeights(src);
    const activeSlots = getSlotCount();
    for (const row of m.w1) {
      for (let s = 0; s < activeSlots; s++) {
        if (Math.random() < rate) row[s] += (Math.random() * 2 - 1) * amp;
      }
    }
    for (let i = 0; i < m.b1.length; i++) {
      if (Math.random() < rate) m.b1[i] += (Math.random() * 2 - 1) * amp;
    }
    for (const row of m.w2) {
      for (let i = 0; i < row.length; i++) {
        if (Math.random() < rate) row[i] += (Math.random() * 2 - 1) * amp;
      }
    }
    for (let j = 0; j < m.b2.length; j++) {
      if (Math.random() < rate) m.b2[j] += (Math.random() * 2 - 1) * amp;
    }
    for (const row of m.w3) {
      for (let k = 0; k < row.length; k++) {
        if (Math.random() < rate) row[k] += (Math.random() * 2 - 1) * amp;
      }
    }
    for (let o = 0; o < m.b3.length; o++) {
      if (Math.random() < rate) m.b3[o] += (Math.random() * 2 - 1) * amp;
    }
    return m;
  }

  function evalNet(w, slotInputs) {
    const padded = new Array(MAX_SLOTS).fill(0);
    for (let s = 0; s < slotInputs.length && s < MAX_SLOTS; s++) {
      padded[s] = slotInputs[s];
    }

    const h1 = w.w1.map((row, i) => {
      let acc = w.b1[i] || 0;
      for (let s = 0; s < MAX_SLOTS; s++) acc += padded[s] * (row[s] || 0);
      return Math.tanh(acc);
    });

    let prevLayer = h1;
    let h2 = [];
    if (w.h2Count > 0) {
      h2 = w.w2.map((row, j) => {
        let acc = w.b2[j] || 0;
        for (let i = 0; i < h1.length; i++) acc += h1[i] * (row[i] || 0);
        return Math.tanh(acc);
      });
      prevLayer = h2;
    }

    const outputs = w.w3.map((row, o) => {
      let acc = w.b3[o] || 0;
      for (let k = 0; k < prevLayer.length; k++) acc += prevLayer[k] * (row[k] || 0);
      return 1 / (1 + Math.exp(-acc));
    });

    return { inputs: slotInputs, h1, h2, outputs };
  }

  // --- SIMULATION ---
  const arenaCanvas = document.getElementById("arena-canvas");
  const arenaCtx = arenaCanvas.getContext("2d");
  const netCanvas = document.getElementById("net-canvas");
  const netCtx = netCanvas.getContext("2d");

  const AW = arenaCanvas.width;
  const AH = arenaCanvas.height;
  let terrain = [];
  let wind = 0.02;
  let windT = 0;
  let rovers = [];
  let bestTrace = null;

  function buildTerrain() {
    terrain = [];
    const segs = 46;
    const step = AW / segs;
    for (let i = 0; i <= segs; i++) {
      const x = i * step;
      const wave =
        Math.sin(i * 0.34) * 20 +
        Math.cos(i * 0.16) * 16 +
        Math.sin(i * 0.7) * 6;
      terrain.push({ x, y: Math.min(AH - 24, Math.max(AH - 120, AH - 66 + wave)) });
    }
  }

  function sampleTerrain(x) {
    const cx = Math.max(0, Math.min(AW - 0.01, x));
    const step = AW / (terrain.length - 1);
    const idx = Math.floor(cx / step);
    const p1 = terrain[idx];
    const p2 = terrain[Math.min(terrain.length - 1, idx + 1)];
    const t = (cx - p1.x) / (p2.x - p1.x || 1);
    return {
      y: p1.y + (p2.y - p1.y) * t,
      slope: Math.atan2(p2.y - p1.y, p2.x - p1.x),
    };
  }

  function spawnGen() {
    syncSlots();
    const base = ensureWeights();
    rovers = [];
    const sector = AW / ROVER_COUNT;

    for (let i = 0; i < ROVER_COUNT; i++) {
      const startX = sector * (i + 0.5);
      const startY = 54;
      rovers.push({
        id: i,
        startY,
        x: startX,
        y: startY,
        vx: (Math.random() - 0.5) * 0.2,
        vy: 0.25,
        angle: (Math.random() - 0.5) * 0.12,
        angVel: 0,
        fuel: 100,
        alive: true,
        landed: false,
        crashed: false,
        climbedAboveStart: false,
        footAngle: 0,
        fitness: 1,
        ticks: 0,
        thrust: { main: false, left: false, right: false },
        weights: i === 0 ? cloneWeights(base) : mutateWeights(base, 0.35, 0.25),
        trace: null,
        sparks: [],
      });
    }
  }

  function readInputs(r) {
    const g = sampleTerrain(r.x);
    return state.slots.map((id) => (INPUTS[id] ? INPUTS[id].read(r, g, wind) : 0));
  }

  function stepSim() {
    windT += 0.01;
    wind = Math.sin(windT) * 0.025 + Math.cos(windT * 0.45) * 0.012;

    const hasRcs = state.unlocked.includes("rcs_jets");
    const hasFlexLegs = state.unlocked.includes("leg_flex");
    const hasFineThrust = state.unlocked.includes("fine_thrust");
    const hasSoftTouch = state.unlocked.includes("soft_touch");
    const hasLevelHull = state.unlocked.includes("level_hull");
    const hasFuelSave = state.unlocked.includes("fuel_save");

    let aliveCount = 0;

    for (const r of rovers) {
      r.sparks = r.sparks.filter((s) => {
        s.x += s.vx;
        s.y += s.vy;
        s.life -= 1;
        return s.life > 0;
      });

      if (!r.alive) continue;
      aliveCount++;
      r.ticks++;

      const trace = evalNet(r.weights, readInputs(r));
      r.trace = trace;

      const mainAct = trace.outputs[0];
      const leftAct = trace.outputs[1];
      const rightAct = trace.outputs[2];

      const mainOn = mainAct > 0.54 && r.fuel > 0;
      const leftOn = hasRcs && leftAct > 0.56 && r.fuel > 0;
      const rightOn = hasRcs && rightAct > 0.56 && r.fuel > 0;

      r.thrust = { main: mainOn, left: leftOn, right: rightOn };

      r.vy += 0.04;
      r.vx += wind * 0.16;

      if (mainOn) {
        const force = hasFineThrust ? 0.045 + mainAct * 0.036 : 0.075;
        r.vy -= Math.cos(r.angle) * force;
        r.vx += Math.sin(r.angle) * force;
        r.fuel = Math.max(0, r.fuel - 0.18);
        if (Math.random() < 0.65) {
          r.sparks.push({
            x: r.x,
            y: r.y + 10,
            vx: (Math.random() - 0.5) * 1.4,
            vy: 2 + Math.random(),
            life: 10,
            color: "#cf783c",
          });
        }
      }

      if (leftOn) {
        r.angVel += 0.004;
        r.fuel = Math.max(0, r.fuel - 0.05);
      }
      if (rightOn) {
        r.angVel -= 0.004;
        r.fuel = Math.max(0, r.fuel - 0.05);
      }

      r.angVel *= 0.965;
      r.vx *= 0.992;
      r.x = Math.max(16, Math.min(AW - 16, r.x + r.vx));
      r.y += r.vy;
      r.angle += r.angVel;

      // Track if rover climbed above its initial altitude (smaller y = higher on canvas)
      if (r.y < r.startY - 6) {
        r.climbedAboveStart = true;
      }

      // Ceiling hit or timeout -> penalize heavily
      if (r.y <= 10 || r.ticks > 750) {
        r.alive = false;
        r.crashed = true;
        r.fitness = 1;
        continue;
      }

      const g = sampleTerrain(r.x);
      if (r.y + 12 >= g.y) {
        r.y = g.y - 12;
        r.alive = false;

        // Final altitude higher than initial altitude -> very low score
        if (r.y <= r.startY || r.climbedAboveStart) {
          r.crashed = true;
          r.fitness = 1;
          continue;
        }

        const maxVy = hasFlexLegs ? 1.9 : 1.5;
        const alignDiff = Math.abs(r.angle - g.slope);
        const maxAlign = hasFlexLegs ? 0.72 : 0.45;

        if (r.vy <= maxVy && alignDiff <= maxAlign) {
          r.landed = true;
          r.footAngle = g.slope;
          const touchBonus = hasSoftTouch ? (maxVy - r.vy) * 160 : (maxVy - r.vy) * 90;
          const fuelBonus = hasFuelSave ? r.fuel * 1.4 : r.fuel * 0.6;
          r.fitness = Math.round(500 + touchBonus + fuelBonus);
          onSafeLanding();
        } else {
          r.crashed = true;
          const descentProgress = Math.max(0, r.y - r.startY);
          r.fitness = Math.round(
            Math.max(2, descentProgress * 0.8 + Math.max(0, 140 - r.vy * 55 - alignDiff * 70))
          );
          for (let k = 0; k < 14; k++) {
            r.sparks.push({
              x: r.x,
              y: r.y,
              vx: (Math.random() - 0.5) * 4,
              vy: -Math.random() * 3.2,
              life: 20,
              color: "#b84a39",
            });
          }
        }
      } else {
        // Reward descending toward ground; penalize hovering/climbing
        const descended = r.y - r.startY;
        if (descended <= 0 || r.climbedAboveStart) {
          r.fitness = 1;
        } else {
          const levelBonus = hasLevelHull ? Math.max(0, 35 - Math.abs(r.angle) * 45) : 0;
          r.fitness = Math.round(descended * 0.65 + levelBonus);
        }
      }
    }

    const ranked = [...rovers].sort((a, b) => b.fitness - a.fitness);
    if (ranked[0]?.trace) bestTrace = ranked[0].trace;

    document.getElementById("m-alive").textContent = `${aliveCount}/${ROVER_COUNT}`;
    document.getElementById("m-wind").textContent = `${(wind * 100).toFixed(1)} m/s`;

    if (aliveCount === 0) {
      const top = ranked[0];
      if (top && top.fitness > 1) {
        if (top.fitness >= state.best) {
          state.best = top.fitness;
          state.weights = cloneWeights(top.weights);
        } else if (!state.weights) {
          state.weights = cloneWeights(top.weights);
        }
      }
      state.gen += 1;
      saveState();
      updateMetrics();
      spawnGen();
    }
  }

  function onSafeLanding() {
    state.landings += 1;
    if (!state.act2Unlocked) {
      state.act2Unlocked = true;
      const b = document.getElementById("unlock-banner");
      b.classList.remove("hidden");
      setTimeout(() => b.classList.add("hidden"), 4500);
    }
    saveState();
    updateMetrics();
    renderActTabs();
  }

  // --- RENDER ARENA ---
  function renderArena() {
    arenaCtx.clearRect(0, 0, AW, AH);

    arenaCtx.strokeStyle = "rgba(86, 77, 66, 0.22)";
    arenaCtx.lineWidth = 1;
    for (let y = 60; y < AH; y += 60) {
      arenaCtx.beginPath();
      arenaCtx.moveTo(0, y);
      arenaCtx.lineTo(AW, y);
      arenaCtx.stroke();
    }

    arenaCtx.beginPath();
    arenaCtx.moveTo(0, AH);
    for (const p of terrain) arenaCtx.lineTo(p.x, p.y);
    arenaCtx.lineTo(AW, AH);
    arenaCtx.closePath();
    arenaCtx.fillStyle = "#241e18";
    arenaCtx.fill();

    arenaCtx.beginPath();
    terrain.forEach((p, idx) => {
      if (idx === 0) arenaCtx.moveTo(p.x, p.y);
      else arenaCtx.lineTo(p.x, p.y);
    });
    arenaCtx.strokeStyle = "#cf783c";
    arenaCtx.lineWidth = 2;
    arenaCtx.stroke();

    for (const r of rovers) {
      for (const s of r.sparks) {
        arenaCtx.fillStyle = s.color;
        arenaCtx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
      }
      if (r.crashed) continue;

      arenaCtx.save();
      arenaCtx.translate(r.x, r.y);

      arenaCtx.save();
      arenaCtx.rotate(r.landed ? r.footAngle : r.angle);
      arenaCtx.strokeStyle = r.landed ? "#7c8e50" : "#9e9382";
      arenaCtx.lineWidth = 2;
      arenaCtx.beginPath();
      arenaCtx.moveTo(-6, 5);
      arenaCtx.lineTo(-11, 12);
      arenaCtx.moveTo(6, 5);
      arenaCtx.lineTo(11, 12);
      arenaCtx.stroke();
      arenaCtx.restore();

      arenaCtx.rotate(r.angle);
      arenaCtx.fillStyle = r.landed ? "#7c8e50" : r.id === 0 ? "#cf783c" : "#e7dec8";
      arenaCtx.fillRect(-8, -5, 16, 10);

      if (r.thrust.main && r.alive) {
        arenaCtx.fillStyle = "#cf783c";
        arenaCtx.beginPath();
        arenaCtx.moveTo(-4, 5);
        arenaCtx.lineTo(4, 5);
        arenaCtx.lineTo(0, 12 + Math.random() * 5);
        arenaCtx.closePath();
        arenaCtx.fill();
      }
      arenaCtx.restore();

      arenaCtx.font = "10px monospace";
      arenaCtx.textAlign = "center";
      arenaCtx.fillStyle = r.landed ? "#7c8e50" : "#9e9382";
      arenaCtx.fillText(r.landed ? "OK" : `R${r.id + 1}`, r.x, r.y - 13);
    }
  }

  // --- RENDER NEURAL NETWORK (SUPPORTS 1 OR 2 HIDDEN LAYERS) ---
  function renderNetwork() {
    const nw = netCanvas.width;
    const nh = netCanvas.height;
    netCtx.clearRect(0, 0, nw, nh);

    const w = ensureWeights();
    const inCount = state.slots.length;
    const h1Count = w.h1Count;
    const h2Count = w.h2Count;

    const xCols = h2Count > 0 ? [70, nw * 0.36, nw * 0.64, nw - 125] : [75, nw * 0.5, nw - 125];
    const yRows = (count) =>
      Array.from({ length: count }, (_, idx) => ((idx + 1) / (count + 1)) * nh);

    const inY = yRows(inCount);
    const h1Y = yRows(h1Count);
    const h2Y = h2Count > 0 ? yRows(h2Count) : [];
    const outY = yRows(OUT_COUNT);

    // Input -> H1
    for (let i = 0; i < h1Count; i++) {
      for (let s = 0; s < inCount; s++) {
        const val = w.w1[i]?.[s] ?? 0;
        netCtx.strokeStyle =
          val >= 0
            ? `rgba(207, 120, 60, ${Math.min(0.8, Math.abs(val) * 0.6)})`
            : `rgba(184, 74, 57, ${Math.min(0.8, Math.abs(val) * 0.6)})`;
        netCtx.lineWidth = Math.max(1, Math.min(2.8, Math.abs(val) * 2));
        netCtx.beginPath();
        netCtx.moveTo(xCols[0], inY[s]);
        netCtx.lineTo(xCols[1], h1Y[i]);
        netCtx.stroke();
      }
    }

    if (h2Count > 0) {
      // H1 -> H2
      for (let j = 0; j < h2Count; j++) {
        for (let i = 0; i < h1Count; i++) {
          const val = w.w2[j]?.[i] ?? 0;
          netCtx.strokeStyle =
            val >= 0
              ? `rgba(231, 222, 200, ${Math.min(0.65, Math.abs(val) * 0.55)})`
              : `rgba(184, 74, 57, ${Math.min(0.75, Math.abs(val) * 0.6)})`;
          netCtx.lineWidth = Math.max(1, Math.min(2.6, Math.abs(val) * 2));
          netCtx.beginPath();
          netCtx.moveTo(xCols[1], h1Y[i]);
          netCtx.lineTo(xCols[2], h2Y[j]);
          netCtx.stroke();
        }
      }
      // H2 -> Out
      for (let o = 0; o < OUT_COUNT; o++) {
        for (let j = 0; j < h2Count; j++) {
          const val = w.w3[o]?.[j] ?? 0;
          netCtx.strokeStyle =
            val >= 0
              ? `rgba(124, 142, 80, ${Math.min(0.85, Math.abs(val) * 0.65)})`
              : `rgba(184, 74, 57, ${Math.min(0.85, Math.abs(val) * 0.65)})`;
          netCtx.lineWidth = Math.max(1, Math.min(2.8, Math.abs(val) * 2));
          netCtx.beginPath();
          netCtx.moveTo(xCols[2], h2Y[j]);
          netCtx.lineTo(xCols[3], outY[o]);
          netCtx.stroke();
        }
      }
    } else {
      // H1 -> Out directly
      for (let o = 0; o < OUT_COUNT; o++) {
        for (let i = 0; i < h1Count; i++) {
          const val = w.w3[o]?.[i] ?? 0;
          netCtx.strokeStyle =
            val >= 0
              ? `rgba(124, 142, 80, ${Math.min(0.85, Math.abs(val) * 0.65)})`
              : `rgba(184, 74, 57, ${Math.min(0.85, Math.abs(val) * 0.65)})`;
          netCtx.lineWidth = Math.max(1, Math.min(2.8, Math.abs(val) * 2));
          netCtx.beginPath();
          netCtx.moveTo(xCols[1], h1Y[i]);
          netCtx.lineTo(xCols[2], outY[o]);
          netCtx.stroke();
        }
      }
    }

    const outColX = h2Count > 0 ? xCols[3] : xCols[2];

    netCtx.font = "10px monospace";
    inY.forEach((y, s) => {
      const v = bestTrace?.inputs?.[s] ?? 0;
      netCtx.fillStyle = "#1d1a16";
      netCtx.strokeStyle = "#cf783c";
      netCtx.lineWidth = 1.5;
      netCtx.beginPath();
      netCtx.arc(xCols[0], y, 6.5, 0, Math.PI * 2);
      netCtx.fill();
      netCtx.stroke();

      netCtx.fillStyle = "#9e9382";
      netCtx.textAlign = "left";
      netCtx.fillText(v.toFixed(2), xCols[0] + 10, y + 3);
    });

    h1Y.forEach((y, i) => {
      const act = bestTrace?.h1?.[i] ?? 0;
      netCtx.fillStyle = act > 0 ? "rgba(207, 120, 60, 0.35)" : "#1d1a16";
      netCtx.strokeStyle = "#e7dec8";
      netCtx.lineWidth = 1.5;
      netCtx.beginPath();
      netCtx.arc(xCols[1], y, 7, 0, Math.PI * 2);
      netCtx.fill();
      netCtx.stroke();
    });

    if (h2Count > 0) {
      h2Y.forEach((y, j) => {
        const act = bestTrace?.h2?.[j] ?? 0;
        netCtx.fillStyle = act > 0 ? "rgba(124, 142, 80, 0.35)" : "#1d1a16";
        netCtx.strokeStyle = "#e7dec8";
        netCtx.lineWidth = 1.5;
        netCtx.beginPath();
        netCtx.arc(xCols[2], y, 7, 0, Math.PI * 2);
        netCtx.fill();
        netCtx.stroke();
      });
    }

    const outLabels = ["MAIN", "LEFT", "RIGHT"];
    outY.forEach((y, o) => {
      const act = bestTrace?.outputs?.[o] ?? 0;
      const firing = act > 0.54;
      netCtx.fillStyle = firing ? "#cf783c" : "#1d1a16";
      netCtx.strokeStyle = firing ? "#cf783c" : "#696054";
      netCtx.lineWidth = 1.5;
      netCtx.beginPath();
      netCtx.arc(outColX, y, 7.5, 0, Math.PI * 2);
      netCtx.fill();
      netCtx.stroke();

      netCtx.fillStyle = firing ? "#e7dec8" : "#9e9382";
      netCtx.textAlign = "left";
      netCtx.fillText(`${outLabels[o]} (${(act * 100).toFixed(0)}%)`, outColX + 12, y + 3);
    });

    document.getElementById(
      "net-arch"
    ).textContent = `${inCount} IN · ${h1Count} H1 · ${h2Count} H2 · ${OUT_COUNT} OUT`;
  }

  // --- UI RENDERERS ---
  function renderRouting() {
    syncSlots();
    const activeCount = getSlotCount();
    const unlockedIds = getUnlockedInputIds();
    document.getElementById("slot-counter").textContent = `${activeCount} / ${MAX_SLOTS}`;

    const list = document.getElementById("routing-list");
    list.innerHTML = "";

    for (let s = 0; s < MAX_SLOTS; s++) {
      const sel = document.createElement("select");
      sel.className = "routing-select";

      if (s < activeCount) {
        const currentId = state.slots[s];
        const usedElsewhere = new Set(state.slots.filter((_id, idx) => idx !== s));

        unlockedIds.forEach((id) => {
          if (id !== currentId && usedElsewhere.has(id)) return;
          const opt = document.createElement("option");
          opt.value = id;
          opt.textContent = INPUTS[id].label;
          if (id === currentId) opt.selected = true;
          sel.appendChild(opt);
        });

        sel.addEventListener("change", () => {
          state.slots[s] = sel.value;
          resetSlotWeights(s);
          saveState();
          spawnGen();
        });
      } else {
        const opt = document.createElement("option");
        opt.textContent = "LOCKED SLOT";
        sel.appendChild(opt);
        sel.disabled = true;
      }

      list.appendChild(sel);
    }
  }

  function renderTree() {
    const grid = document.getElementById("tree-grid");
    grid.innerHTML = "";

    for (const col of COLUMNS) {
      const colEl = document.createElement("div");
      colEl.className = "tree-col";

      const titleEl = document.createElement("div");
      titleEl.className = "tree-col-title";
      titleEl.textContent = col.title;
      colEl.appendChild(titleEl);

      col.items.forEach((item, idx) => {
        const done = state.unlocked.includes(item.id);
        const prevDone = idx === 0 || state.unlocked.includes(col.items[idx - 1].id);
        const ready = !done && prevDone;

        const card = document.createElement("div");
        card.className = "upg-card";
        if (done) card.classList.add("done");
        else if (ready) {
          card.classList.add("ready");
          if (state.tokenReady) card.classList.add("can-buy");
        } else card.classList.add("locked");

        const status = done
          ? "ACTIVE"
          : ready
          ? state.tokenReady
            ? "UPGRADE"
            : `${Math.ceil(state.cooldown)}s`
          : `T${idx + 1}`;

        card.innerHTML = `
          <div class="upg-head">
            <span>#${idx + 1}</span>
            <span>${status}</span>
          </div>
          <div class="upg-name">${item.name}</div>
          <div class="upg-desc">${item.desc}</div>
        `;

        if (ready && state.tokenReady) {
          card.addEventListener("click", () => buyUpgrade(item.id));
        }
        colEl.appendChild(card);
      });

      grid.appendChild(colEl);
    }
  }

  function buyUpgrade(id) {
    if (!state.tokenReady || state.unlocked.includes(id)) return;
    state.unlocked.push(id);
    state.tokenReady = false;
    state.cooldown = COOLDOWN_SEC;

    ensureWeights();
    saveState();

    updateTokenUI();
    renderRouting();
    renderTree();
    spawnGen();
  }

  function updateTokenUI() {
    const btn = document.getElementById("token-btn");
    const lbl = document.getElementById("token-label");
    if (state.tokenReady) {
      btn.classList.add("ready");
      lbl.textContent = "UPGRADE";
    } else {
      btn.classList.remove("ready");
      lbl.textContent = `${Math.ceil(state.cooldown)}s`;
    }
  }

  function updateMetrics() {
    document.getElementById("m-gen").textContent = String(state.gen).padStart(3, "0");
    document.getElementById("m-best").textContent = state.best;
    document.getElementById("m-landings").textContent = state.landings;
  }

  function renderActTabs() {
    const t1 = document.getElementById("tab-act1");
    const t2 = document.getElementById("tab-act2");
    const t3 = document.getElementById("tab-act3");

    t2.disabled = !state.act2Unlocked;
    t2.classList.toggle("locked", !state.act2Unlocked);
    t2.classList.toggle("unlocked", state.act2Unlocked);

    t3.disabled = !state.act3Unlocked;
    t3.classList.toggle("locked", !state.act3Unlocked);
    t3.classList.toggle("unlocked", state.act3Unlocked);

    [t1, t2, t3].forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.act === currentAct);
    });

    const mainGrid = document.querySelector(".main-grid");
    const stage = document.getElementById("act-stage");

    if (currentAct === "act1") {
      mainGrid.classList.remove("hidden");
      stage.classList.add("hidden");
    } else {
      mainGrid.classList.add("hidden");
      stage.classList.remove("hidden");
      document.getElementById("stage-code").textContent =
        currentAct === "act2" ? "ACT 2" : "ACT 3";
      document.getElementById("stage-title").textContent =
        currentAct === "act2" ? "RESOURCE BASIN" : "EARTH RETURN";
    }
  }

  // --- EVENTS & LOOP ---
  document.querySelectorAll(".act-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      currentAct = btn.dataset.act;
      renderActTabs();
    });
  });

  document.getElementById("return-act1-btn").addEventListener("click", () => {
    currentAct = "act1";
    renderActTabs();
  });

  document.querySelectorAll(".speed-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".speed-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      speed = Number(btn.dataset.speed) || 1;
    });
  });

  document.getElementById("reset-btn").addEventListener("click", () => {
    localStorage.removeItem(SAVE_KEY);
    state = defaultState();
    currentAct = "act1";
    buildTerrain();
    updateTokenUI();
    updateMetrics();
    renderRouting();
    renderTree();
    renderActTabs();
    spawnGen();
  });

  let prevTime = performance.now();
  let lastSec = -1;

  function tick(now) {
    const dt = Math.min(0.1, (now - prevTime) / 1000);
    prevTime = now;

    if (!state.tokenReady) {
      state.cooldown -= dt;
      if (state.cooldown <= 0) {
        state.cooldown = 0;
        state.tokenReady = true;
        saveState();
        updateTokenUI();
        renderTree();
      } else {
        const sec = Math.ceil(state.cooldown);
        if (sec !== lastSec) {
          lastSec = sec;
          updateTokenUI();
          renderTree();
        }
      }
    }

    if (currentAct === "act1") {
      for (let i = 0; i < speed; i++) stepSim();
      renderArena();
      renderNetwork();
    }

    requestAnimationFrame(tick);
  }

  buildTerrain();
  updateTokenUI();
  updateMetrics();
  renderRouting();
  renderTree();
  renderActTabs();
  spawnGen();
  requestAnimationFrame(tick);
})();

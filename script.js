(() => {
  const SAVE_KEY = "rover_evo_save_v10";
  const COOLDOWN_SEC = 0.5;
  const MAX_SLOTS = 6;
  const OUT_COUNT = 3;
  const LANDINGS_FOR_ACT2 = 5;
  const CARGO_FOR_ACT3 = 10;
  const PERFECT_FOR_ACT3_COMPLETE = 5;
  const INITIAL_ACT3_CARGO = 10;

  const PERFECT_MAX_VY = 1.15;
  const PERFECT_MAX_ALIGN = 0.28;

  // --- SENSORS PER ACT ---
  const ACT1_SENSORS = {
    v_velocity: {
      label: "V-VELOCITY",
      read: (r) => Math.max(-1, Math.min(1, r.vy / 3.5)),
    },
    tilt_angle: {
      label: "TILT ANGLE",
      read: (r) => Math.max(-1, Math.min(1, r.angle / 1.0)),
    },
    gyro_rate: {
      label: "GYRO RATE",
      read: (r) => Math.max(-1, Math.min(1, r.angVel / 0.08)),
    },
    wind_speed: {
      label: "WIND SPEED",
      read: (_r, _env, wind) => Math.max(-1, Math.min(1, wind * 20)),
    },
    h_drift: {
      label: "H-DRIFT",
      read: (r) => Math.max(-1, Math.min(1, r.vx / 2.2)),
    },
    slope_angle: {
      label: "SLOPE ANGLE",
      read: (_r, env) => Math.max(-1, Math.min(1, env.slope / 0.65)),
    },
  };

  const ACT2_SENSORS = {
    pos_x: {
      label: "POS X",
      read: (r, env) => (r.x / env.width) * 2 - 1,
    },
    pit_prox: {
      label: "PIT PROX",
      read: (r, env) => env.nearestPitDist,
    },
    wall_prox: {
      label: "WALL PROX",
      read: (r, env) => env.nearestWallDist,
    },
    cargo_load: {
      label: "CARGO LOAD",
      read: (r) => Math.min(1, r.cargo / CARGO_FOR_ACT3),
    },
    tilt_angle: {
      label: "TILT ANGLE",
      read: (r) => Math.max(-1, Math.min(1, r.angle / 1.0)),
    },
    wheel_speed: {
      label: "WHEEL SPEED",
      read: (r) => Math.max(-1, Math.min(1, r.vx / 2.6)),
    },
  };

  const ACT3_SENSORS = {
    altitude: {
      label: "ALTITUDE",
      read: (r, env) => Math.min(1, Math.max(0, (env.surfaceY - (r.y + 12)) / 260)),
    },
    tilt_angle: {
      label: "TILT ANGLE",
      read: (r) => Math.max(-1, Math.min(1, r.angle / 1.0)),
    },
    gyro_rate: {
      label: "GYRO RATE",
      read: (r) => Math.max(-1, Math.min(1, r.angVel / 0.08)),
    },
    wind_speed: {
      label: "WIND SPEED",
      read: (_r, _env, wind) => Math.max(-1, Math.min(1, wind * 20)),
    },
    sea_current: {
      label: "SEA CURRENT",
      read: (_r, env) => Math.max(-1, Math.min(1, env.current * 18)),
    },
    slope_angle: {
      label: "SLOPE ANGLE",
      read: (_r, env) => Math.max(-1, Math.min(1, env.slope / 0.75)),
    },
  };

  // --- 4 COLUMNS x 6 UPGRADES PER ACT ---
  const ACT1_COLUMNS = [
    {
      title: "BRAIN",
      sequential: true,
      items: [
        { id: "br_1", name: "+2 Slots, +1 L1", desc: "2 input slots, 2 L1 nodes." },
        { id: "br_2", name: "3 Rovers", desc: "3 simultaneous rovers." },
        { id: "br_3", name: "+2 Slots, +3 L1", desc: "4 input slots, 5 L1 nodes." },
        { id: "br_4", name: "5 Rovers", desc: "5 simultaneous rovers." },
        { id: "br_5", name: "+4 L2 Nodes", desc: "Adds layer 2 (4 nodes)." },
        { id: "br_6", name: "6-4-4 Net", desc: "6 slots, 6-4-4 layers." },
      ],
    },
    {
      title: "SENSORS",
      sequential: false,
      items: [
        { id: "sen_vy", name: "V-Vel Sensor", desc: "Vertical speed input." },
        { id: "sen_tilt", name: "Tilt Sensor", desc: "Hull angle input." },
        { id: "sen_gyro", name: "Gyro Sensor", desc: "Angular rate input." },
        { id: "sen_wind", name: "Wind Sensor", desc: "Ambient wind input." },
        { id: "sen_drift", name: "Drift Sensor", desc: "Horizontal speed input." },
        { id: "sen_slope", name: "Slope Sensor", desc: "Ground incline input." },
      ],
    },
    {
      title: "THRUSTERS",
      sequential: true,
      items: [
        { id: "th_rcs_light", name: "Light RCS", desc: "Weak left/right jets." },
        { id: "th_rcs_full", name: "Full RCS", desc: "Strong left/right jets." },
        { id: "th_legs_light", name: "Light Legs", desc: "Mild impact cushion." },
        { id: "th_legs_full", name: "Heavy Legs", desc: "Wide slope & impact." },
        { id: "th_fine_light", name: "Light Trim", desc: "Slight throttle smoothing." },
        { id: "th_fine_full", name: "Precision Thrust", desc: "Full proportional thrust." },
      ],
    },
    {
      title: "REWARD",
      sequential: true,
      items: [
        { id: "rw_soft_light", name: "Soft Bonus (Light)", desc: "Small soft-landing bonus." },
        { id: "rw_soft_full", name: "Soft Bonus (Full)", desc: "High soft-landing bonus." },
        { id: "rw_level_light", name: "Level Bonus (Light)", desc: "Small upright bonus." },
        { id: "rw_level_full", name: "Level Bonus (Full)", desc: "High upright bonus." },
        { id: "rw_fuel_light", name: "Fuel Bonus (Light)", desc: "Small saved-fuel bonus." },
        { id: "rw_fuel_full", name: "Fuel Bonus (Full)", desc: "High saved-fuel bonus." },
      ],
    },
  ];

  const ACT2_COLUMNS = [
    {
      title: "BRAIN",
      sequential: true,
      items: [
        { id: "a2_br_1", name: "+2 Slots, +1 L1", desc: "2 input slots, 2 L1 nodes." },
        { id: "a2_br_2", name: "+2 Rovers", desc: "3 simultaneous rovers." },
        { id: "a2_br_3", name: "+2 Slots, +3 L1", desc: "4 input slots, 5 L1 nodes." },
        { id: "a2_br_4", name: "+2 Rovers", desc: "5 simultaneous rovers." },
        { id: "a2_br_5", name: "+4 L2, +4 L3", desc: "Adds L2 (4) & L3 (4)." },
        { id: "a2_br_6", name: "6-4-4-3 Net", desc: "6 slots + L4 (3 nodes)." },
      ],
    },
    {
      title: "SENSORS",
      sequential: false,
      items: [
        { id: "a2_sen_posx", name: "Pos-X Sensor", desc: "Horizontal basin position." },
        { id: "a2_sen_pit", name: "Pit Sensor", desc: "Distance to bottomless pit." },
        { id: "a2_sen_wall", name: "Wall Sensor", desc: "Distance to smooth hill." },
        { id: "a2_sen_cargo", name: "Cargo Sensor", desc: "Resources currently held." },
        { id: "a2_sen_tilt", name: "Tilt Sensor", desc: "Chassis pitch angle." },
        { id: "a2_sen_spd", name: "Speed Sensor", desc: "Horizontal wheel speed." },
      ],
    },
    {
      title: "THRUSTERS",
      sequential: true,
      items: [
        { id: "a2_th_drive", name: "Drive Wheels", desc: "Steady forward/back drive." },
        { id: "a2_th_hop", name: "Hop Thruster", desc: "Jump over pits & hills." },
        { id: "a2_th_susp", name: "Suspension", desc: "Smooths hills & pit lips." },
        { id: "a2_th_guard", name: "Pit Guard", desc: "Extra lift near pit edges." },
        { id: "a2_th_nav", name: "Border Reversal", desc: "Turns back near map edges." },
        { id: "a2_th_boost", name: "Overdrive", desc: "Higher speed & hop power." },
      ],
    },
    {
      title: "REWARD",
      sequential: true,
      items: [
        { id: "a2_rw_nopit", name: "No-Pit Base", desc: "Heavy penalty for pit falls." },
        { id: "a2_rw_step", name: "Gather Step", desc: "Base reward per resource." },
        { id: "a2_rw_wall", name: "Hill Cushion", desc: "Reduces hill-climb drag." },
        { id: "a2_rw_roam", name: "Traverse Gain", desc: "Rewards basin movement." },
        { id: "a2_rw_vein", name: "Rich Vein", desc: "Higher reward per resource." },
        { id: "a2_rw_haul", name: "Full Haul Bonus", desc: "Big bonus near 10/10 load." },
      ],
    },
  ];

  const ACT3_COLUMNS = [
    {
      title: "BRAIN",
      sequential: true,
      items: [
        { id: "a3_br_1", name: "+2 Slots, +1 L1", desc: "2 input slots, 2 L1 nodes." },
        { id: "a3_br_2", name: "3 Rovers", desc: "3 simultaneous rovers." },
        { id: "a3_br_3", name: "+2 Slots, +3 L1", desc: "4 input slots, 5 L1 nodes." },
        { id: "a3_br_4", name: "5 Rovers", desc: "5 simultaneous rovers." },
        { id: "a3_br_5", name: "+4 L2, +4 L3", desc: "Adds L2 (4) & L3 (4)." },
        { id: "a3_br_6", name: "6-4-4-3 Net", desc: "6 slots + L4 (3 nodes)." },
      ],
    },
    {
      title: "SENSORS",
      sequential: false,
      items: [
        { id: "a3_sen_alt", name: "Altitude Sensor", desc: "Height above ground/sea." },
        { id: "a3_sen_tilt", name: "Tilt Sensor", desc: "Hull pitch angle." },
        { id: "a3_sen_gyro", name: "Gyro Sensor", desc: "Angular rate." },
        { id: "a3_sen_wind", name: "Wind Sensor", desc: "Earth storm wind." },
        { id: "a3_sen_sea", name: "Current Sensor", desc: "Ocean drift & waves." },
        { id: "a3_sen_slope", name: "Slope Sensor", desc: "Surface incline." },
      ],
    },
    {
      title: "THRUSTERS",
      sequential: true,
      items: [
        { id: "a3_th_rcs", name: "RCS Thrusters", desc: "Left/right attitude jets." },
        { id: "a3_th_strut_lt", name: "Light Struts", desc: "Light landing shock gear." },
        { id: "a3_th_strut_hv", name: "Heavy Struts", desc: "Reinforced landing gear." },
        { id: "a3_th_float", name: "Float Hull", desc: "Prevents sinking in sea." },
        { id: "a3_th_bay_lt", name: "Light Cargo Bay", desc: "Reduces mid-air spill." },
        { id: "a3_th_bay_hv", name: "Locked Cargo Bay", desc: "Strong spill & impact lock." },
      ],
    },
    {
      title: "REWARD",
      sequential: true,
      items: [
        { id: "a3_rw_nosink", name: "No-Sink Base", desc: "Heavy penalty for sinking." },
        { id: "a3_rw_soft_lt", name: "Soft Touch (Light)", desc: "Mild gentle-impact bonus." },
        { id: "a3_rw_soft_hv", name: "Soft Touch (Full)", desc: "Strong gentle-impact bonus." },
        { id: "a3_rw_level", name: "Level Posture", desc: "Rewards stable hull tilt." },
        { id: "a3_rw_cargo_lt", name: "Cargo Yield (Light)", desc: "Bonus per cargo kept." },
        { id: "a3_rw_cargo_hv", name: "Perfect Cargo Yield", desc: "High payout for 10/10 kept." },
      ],
    },
  ];

  const ACT1_SENSOR_MAP = {
    sen_vy: "v_velocity",
    sen_tilt: "tilt_angle",
    sen_gyro: "gyro_rate",
    sen_wind: "wind_speed",
    sen_drift: "h_drift",
    sen_slope: "slope_angle",
  };

  const ACT2_SENSOR_MAP = {
    a2_sen_posx: "pos_x",
    a2_sen_pit: "pit_prox",
    a2_sen_wall: "wall_prox",
    a2_sen_cargo: "cargo_load",
    a2_sen_tilt: "tilt_angle",
    a2_sen_spd: "wheel_speed",
  };

  const ACT3_SENSOR_MAP = {
    a3_sen_alt: "altitude",
    a3_sen_tilt: "tilt_angle",
    a3_sen_gyro: "gyro_rate",
    a3_sen_wind: "wind_speed",
    a3_sen_sea: "sea_current",
    a3_sen_slope: "slope_angle",
  };

  const ENVIRONMENTS = ["DESERT RIDGE", "STEEP CRAGS", "CALM SEA", "ROUGH SEA"];

  const createActState = () => ({
    tokenReady: true,
    cooldown: 0,
    unlocked: [],
    slots: [null, null, null, null, null, null],
    gen: 1,
    best: 0,
    landings: 0,
    perfectLandings: 0,
    totalGathers: 0,
    roverRuns: 0,
    bestCargo: 0,
    milestoneShown: false,
    weights: null,
  });

  const createRootStore = () => ({
    act2Unlocked: false,
    act3Unlocked: true,
    acts: {
      act1: createActState(),
      act2: createActState(),
      act3: createActState(),
    },
  });

  let store = loadStore();
  let currentAct = "act1";
  let pausedByModal = false;
  let pendingNextAct = null;
  let speed = 1;

  function loadStore() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createRootStore();
      const parsed = JSON.parse(raw);
      return {
        act2Unlocked: Boolean(parsed.act2Unlocked),
        act3Unlocked: true,
        acts: {
          act1: { ...createActState(), ...(parsed.acts?.act1 || {}) },
          act2: { ...createActState(), ...(parsed.acts?.act2 || {}) },
          act3: { ...createActState(), ...(parsed.acts?.act3 || {}) },
        },
      };
    } catch {
      return createRootStore();
    }
  }

  function saveStore() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(store));
  }

  function actState(actKey = currentAct) {
    return store.acts[actKey];
  }

  function getActiveColumns(actKey = currentAct) {
    if (actKey === "act2") return ACT2_COLUMNS;
    if (actKey === "act3") return ACT3_COLUMNS;
    return ACT1_COLUMNS;
  }

  function getActiveSensorCatalog(actKey = currentAct) {
    if (actKey === "act2") return ACT2_SENSORS;
    if (actKey === "act3") return ACT3_SENSORS;
    return ACT1_SENSORS;
  }

  function getUnlockedSlotCount(a = actState()) {
    if (currentAct === "act2") {
      let n = 0;
      if (a.unlocked.includes("a2_br_1")) n = 2;
      if (a.unlocked.includes("a2_br_3")) n = 4;
      if (a.unlocked.includes("a2_br_6")) n = 6;
      return n;
    }
    if (currentAct === "act3") {
      let n = 0;
      if (a.unlocked.includes("a3_br_1")) n = 2;
      if (a.unlocked.includes("a3_br_3")) n = 4;
      if (a.unlocked.includes("a3_br_6")) n = 6;
      return n;
    }
    let n = 0;
    if (a.unlocked.includes("br_1")) n = 2;
    if (a.unlocked.includes("br_3")) n = 4;
    if (a.unlocked.includes("br_6")) n = 6;
    return n;
  }

  function getRoverCount(a = actState()) {
    if (currentAct === "act2") {
      let n = 1;
      if (a.unlocked.includes("a2_br_2")) n = 3;
      if (a.unlocked.includes("a2_br_4")) n = 5;
      return n;
    }
    if (currentAct === "act3") {
      let n = 1;
      if (a.unlocked.includes("a3_br_2")) n = 3;
      if (a.unlocked.includes("a3_br_4")) n = 5;
      return n;
    }
    let n = 1;
    if (a.unlocked.includes("br_2")) n = 3;
    if (a.unlocked.includes("br_4")) n = 5;
    return n;
  }

  function getLayerSizes(a = actState()) {
    if (currentAct === "act2") {
      let h1 = 1;
      if (a.unlocked.includes("a2_br_1")) h1 = 2;
      if (a.unlocked.includes("a2_br_3")) h1 = 5;
      if (a.unlocked.includes("a2_br_6")) h1 = 6;

      const hasDeep = a.unlocked.includes("a2_br_5") || a.unlocked.includes("a2_br_6");
      const h2 = hasDeep ? 4 : 0;
      const h3 = hasDeep ? 4 : 0;
      const h4 = a.unlocked.includes("a2_br_6") ? 3 : 0;
      return [h1, h2, h3, h4];
    }

    if (currentAct === "act3") {
      let h1 = 1;
      if (a.unlocked.includes("a3_br_1")) h1 = 2;
      if (a.unlocked.includes("a3_br_3")) h1 = 5;
      if (a.unlocked.includes("a3_br_6")) h1 = 6;

      const hasDeep = a.unlocked.includes("a3_br_5") || a.unlocked.includes("a3_br_6");
      const h2 = hasDeep ? 4 : 0;
      const h3 = hasDeep ? 4 : 0;
      const h4 = a.unlocked.includes("a3_br_6") ? 3 : 0;
      return [h1, h2, h3, h4];
    }

    let h1 = 1;
    if (a.unlocked.includes("br_1")) h1 = 2;
    if (a.unlocked.includes("br_3")) h1 = 5;
    if (a.unlocked.includes("br_6")) h1 = 6;

    const h2 = a.unlocked.includes("br_5") || a.unlocked.includes("br_6") ? 4 : 0;
    const h3 = a.unlocked.includes("br_6") ? 4 : 0;
    return [h1, h2, h3, 0];
  }

  function getUnlockedSensorIds(a = actState()) {
    const map =
      currentAct === "act2"
        ? ACT2_SENSOR_MAP
        : currentAct === "act3"
        ? ACT3_SENSOR_MAP
        : ACT1_SENSOR_MAP;
    return Object.entries(map)
      .filter(([upgId]) => a.unlocked.includes(upgId))
      .map(([, sId]) => sId);
  }

  function getAssignedSlotCount(a = actState()) {
    const uSlots = getUnlockedSlotCount(a);
    const catalog = getActiveSensorCatalog();
    let c = 0;
    for (let s = 0; s < uSlots; s++) {
      if (a.slots[s] && catalog[a.slots[s]]) c++;
    }
    return c;
  }

  function ensureWeights(a = actState()) {
    const sizes = getLayerSizes(a).filter((n) => n > 0);
    const prev = a.weights;

    const w = {
      sizes,
      w1: [],
      b1: [],
      wHidden: [],
      bHidden: [],
      wOut: [],
      bOut: [],
    };

    const h1 = sizes[0];
    for (let i = 0; i < h1; i++) {
      w.w1[i] = [];
      for (let s = 0; s < MAX_SLOTS; s++) {
        const old = prev?.w1?.[i]?.[s];
        w.w1[i][s] = typeof old === "number" ? old : (Math.random() - 0.5) * 0.8;
      }
      const oldB = prev?.b1?.[i];
      w.b1[i] = typeof oldB === "number" ? oldB : (Math.random() - 0.5) * 0.4;
    }

    for (let t = 0; t < sizes.length - 1; t++) {
      const fromN = sizes[t];
      const toN = sizes[t + 1];
      w.wHidden[t] = [];
      w.bHidden[t] = [];
      for (let j = 0; j < toN; j++) {
        w.wHidden[t][j] = [];
        for (let i = 0; i < fromN; i++) {
          const old = prev?.wHidden?.[t]?.[j]?.[i];
          w.wHidden[t][j][i] = typeof old === "number" ? old : (Math.random() - 0.5) * 0.8;
        }
        const oldB = prev?.bHidden?.[t]?.[j];
        w.bHidden[t][j] = typeof oldB === "number" ? oldB : 0;
      }
    }

    const lastN = sizes[sizes.length - 1];
    const prevLastN = prev?.sizes?.[prev.sizes.length - 1] ?? 0;
    const sameDepth = prev && prev.sizes.length === sizes.length;

    for (let o = 0; o < OUT_COUNT; o++) {
      w.wOut[o] = [];
      for (let idx = 0; idx < lastN; idx++) {
        const old = sameDepth && idx < prevLastN ? prev?.wOut?.[o]?.[idx] : undefined;
        w.wOut[o][idx] = typeof old === "number" ? old : (Math.random() - 0.5) * 0.8;
      }
      const oldBO = prev?.bOut?.[o];
      w.bOut[o] = typeof oldBO === "number" ? oldBO : 0;
    }

    a.weights = w;
    return w;
  }

  function resetSlotWeights(slotIdx) {
    const w = ensureWeights();
    for (let i = 0; i < w.w1.length; i++) {
      w.w1[i][slotIdx] = (Math.random() - 0.5) * 0.5;
    }
  }

  function cloneWeights(src) {
    return {
      sizes: [...src.sizes],
      w1: src.w1.map((r) => [...r]),
      b1: [...src.b1],
      wHidden: src.wHidden.map((mat) => mat.map((r) => [...r])),
      bHidden: src.bHidden.map((arr) => [...arr]),
      wOut: src.wOut.map((r) => [...r]),
      bOut: [...src.bOut],
    };
  }

  function mutateWeights(src, rate = 0.45, amp = 0.4) {
    const m = cloneWeights(src);
    const nudgeArr = (arr) => {
      for (let i = 0; i < arr.length; i++) {
        if (Math.random() < rate) arr[i] += (Math.random() * 2 - 1) * amp;
      }
    };
    const nudgeMat = (mat) => mat.forEach(nudgeArr);

    nudgeMat(m.w1);
    nudgeArr(m.b1);
    m.wHidden.forEach(nudgeMat);
    m.bHidden.forEach(nudgeArr);
    nudgeMat(m.wOut);
    nudgeArr(m.bOut);
    return m;
  }

  function evalNet(w, slotValues) {
    const layerActs = [];
    const l1 = w.w1.map((row, i) => {
      let acc = w.b1[i] || 0;
      for (let s = 0; s < MAX_SLOTS; s++) acc += (slotValues[s] || 0) * (row[s] || 0);
      return Math.tanh(acc);
    });
    layerActs.push(l1);

    for (let t = 0; t < w.wHidden.length; t++) {
      const prevAct = layerActs[t];
      const nextAct = w.wHidden[t].map((row, j) => {
        let acc = w.bHidden[t][j] || 0;
        for (let i = 0; i < prevAct.length; i++) acc += prevAct[i] * (row[i] || 0);
        return Math.tanh(acc);
      });
      layerActs.push(nextAct);
    }

    const lastAct = layerActs[layerActs.length - 1];
    const outputs = w.wOut.map((row, o) => {
      let acc = w.bOut[o] || 0;
      for (let idx = 0; idx < lastAct.length; idx++) acc += lastAct[idx] * (row[idx] || 0);
      return 1 / (1 + Math.exp(-acc));
    });

    return { slotValues, layerActs, outputs };
  }

  // --- MILESTONE MODAL ---
  function openMilestoneModal({ tag, title, body, nextAct = null, nextLabel = "CONTINUE" }) {
    pausedByModal = true;
    pendingNextAct = nextAct;

    document.getElementById("modal-tag").textContent = tag;
    document.getElementById("modal-title").textContent = title;
    document.getElementById("modal-body").textContent = body;

    const nextBtn = document.getElementById("modal-next-btn");
    if (nextAct) {
      nextBtn.textContent = nextLabel;
      nextBtn.classList.remove("hidden");
    } else {
      nextBtn.classList.add("hidden");
    }

    document.getElementById("milestone-modal").classList.remove("hidden");
  }

  function checkAct2CargoMilestone(a, cargoCount) {
    if (cargoCount >= CARGO_FOR_ACT3 && !a.milestoneShown) {
      a.milestoneShown = true;
      store.act3Unlocked = true;
      saveStore();
      renderActTabs();
      openMilestoneModal({
        tag: "ACT II // CARGO READY",
        title: "10 RESOURCES LOADED",
        body: "The rover has loaded 10 resources and is ready for reentry. You can launch Act 3 now or keep editing your Act 2 setup.",
        nextAct: "act3",
        nextLabel: "GO TO ACT 3",
      });
    }
  }

  // --- SIMULATION ---
  const arenaCanvas = document.getElementById("arena-canvas");
  const arenaCtx = arenaCanvas.getContext("2d");
  const netCanvas = document.getElementById("net-canvas");
  const netCtx = netCanvas.getContext("2d");

  const AW = arenaCanvas.width;
  const AH = arenaCanvas.height;
  let terrain = [];
  let bottomlessPits = [];
  let shallowResourcePit = null;
  let smoothHills = [];
  let resources = [];
  let wind = 0.02;
  let seaCurrent = 0;
  let windT = 0;
  let waveT = 0;
  let currentEnvName = "DESERT RIDGE";
  let rovers = [];
  let bestTrace = null;

  function pickEnvironmentForGen(gen) {
    if (currentAct === "act2") {
      currentEnvName = "RESOURCE BASIN";
      return;
    }
    if (currentAct !== "act3") {
      currentEnvName = "DESERT RIDGE";
      return;
    }
    currentEnvName = ENVIRONMENTS[(gen - 1) % ENVIRONMENTS.length];
  }

  function buildSurface() {
    terrain = [];
    bottomlessPits = [];
    shallowResourcePit = null;
    smoothHills = [];
    resources = [];

    const segs = 96;
    const step = AW / segs;

    if (currentAct === "act2") {
      // Small pit with smooth borders containing 3 resources inside
      shallowResourcePit = { x1: 215, x2: 295, depth: 26 };

      // Bottomless pits (falling into them drops into the abyss like sinking)
      bottomlessPits = [
        { x1: 385, x2: 422 },
        { x1: 685, x2: 724 },
      ];

      // Smooth low hills/mountains (cosine profile, gentle slopes)
      smoothHills = [
        { x1: 115, x2: 185, height: 24 },
        { x1: 480, x2: 565, height: 30 },
        { x1: 760, x2: 835, height: 22 },
      ];

      for (let i = 0; i <= segs; i++) {
        const x = i * step;
        const baseY = AH - 74 + Math.sin(i * 0.14) * 5;
        let y = baseY;

        // Smooth hill bump (cosine bell)
        for (const h of smoothHills) {
          if (x >= h.x1 && x <= h.x2) {
            const u = (x - h.x1) / (h.x2 - h.x1);
            y -= h.height * 0.5 * (1 - Math.cos(u * Math.PI * 2));
          }
        }

        // Smooth-bordered small resource pit
        if (x >= shallowResourcePit.x1 && x <= shallowResourcePit.x2) {
          const u = (x - shallowResourcePit.x1) / (shallowResourcePit.x2 - shallowResourcePit.x1);
          y += shallowResourcePit.depth * 0.5 * (1 - Math.cos(u * Math.PI * 2));
        }

        // Bottomless pit drop-off
        for (const p of bottomlessPits) {
          if (x >= p.x1 && x <= p.x2) {
            const u = (x - p.x1) / (p.x2 - p.x1);
            y = baseY + Math.sin(u * Math.PI) * 140;
          }
        }

        terrain.push({ x, y });
      }

      // 14 resources total: 3 inside the smooth pit + 11 along safe basin ground
      const spotXs = [
        65, 148,
        233, 255, 277, // 3 inside the smooth pit
        335, 452, 522, 595, 645, 745, 798, 848, 886,
      ];

      resources = spotXs.map((rx, idx) => {
        const s = sampleSurface(rx);
        return {
          id: idx,
          x: rx,
          y: s.surfaceY - 10,
          collected: false,
        };
      });
      return;
    }

    for (let i = 0; i <= segs; i++) {
      const x = i * step;
      let y = AH - 68;

      if (currentAct === "act1" || currentEnvName === "DESERT RIDGE") {
        const wave =
          Math.sin(i * 0.17) * 20 +
          Math.cos(i * 0.08) * 16 +
          Math.sin(i * 0.35) * 6;
        y = Math.min(AH - 24, Math.max(AH - 120, AH - 68 + wave));
      } else if (currentEnvName === "STEEP CRAGS") {
        const crag = Math.sin(i * 0.21) * 28 + Math.cos(i * 0.42) * 14;
        y = Math.min(AH - 26, Math.max(AH - 132, AH - 76 + crag));
      } else if (currentEnvName === "CALM SEA") {
        y = AH - 64 + Math.sin(i * 0.11 + waveT) * 3;
      } else if (currentEnvName === "ROUGH SEA") {
        y =
          AH -
          68 +
          Math.sin(i * 0.16 + waveT * 1.2) * 10 +
          Math.cos(i * 0.32 - waveT * 0.8) * 5;
      }

      terrain.push({ x, y });
    }
  }

  function sampleSurface(x) {
    const cx = Math.max(0, Math.min(AW - 0.01, x));
    const step = AW / (terrain.length - 1);
    const idx = Math.floor(cx / step);
    const p1 = terrain[idx];
    const p2 = terrain[Math.min(terrain.length - 1, idx + 1)];
    const t = (cx - p1.x) / (p2.x - p1.x || 1);
    const surfaceY = p1.y + (p2.y - p1.y) * t;
    const slope = Math.atan2(p2.y - p1.y, p2.x - p1.x);

    const isSea =
      currentAct === "act3" &&
      (currentEnvName === "CALM SEA" || currentEnvName === "ROUGH SEA");
    const current = isSea
      ? currentEnvName === "ROUGH SEA"
        ? Math.sin(waveT * 0.7) * 0.028 + 0.012
        : Math.sin(waveT * 0.4) * 0.01
      : 0;

    let nearestPitDist = 1;
    let inBottomlessPit = false;
    for (const p of bottomlessPits) {
      const center = (p.x1 + p.x2) * 0.5;
      if (cx >= p.x1 && cx <= p.x2) {
        inBottomlessPit = true;
        nearestPitDist = -1;
        break;
      }
      const d = Math.abs(cx - center) / 210;
      if (1 - d < nearestPitDist) nearestPitDist = Math.max(-1, Math.min(1, 1 - d));
    }

    let nearestWallDist = 1;
    for (const h of smoothHills) {
      const center = (h.x1 + h.x2) * 0.5;
      const d = Math.abs(cx - center) / 180;
      if (1 - d < nearestWallDist) nearestWallDist = Math.max(-1, Math.min(1, 1 - d));
    }

    return {
      width: AW,
      surfaceY,
      slope,
      isSea,
      current,
      inBottomlessPit,
      nearestPitDist,
      nearestWallDist,
    };
  }

  function spawnGen() {
    const a = actState();
    pickEnvironmentForGen(a.gen);
    buildSurface();

    const base = ensureWeights(a);
    const count = getRoverCount(a);
    rovers = [];

    const sector = AW / 5;
    const indices = count === 1 ? [2] : count === 3 ? [1, 2, 3] : [0, 1, 2, 3, 4];

    indices.forEach((secIdx, i) => {
      const startX = sector * (secIdx + 0.5);
      const startY = currentAct === "act2" ? sampleSurface(startX).surfaceY - 14 : 48;
      const initDir = i % 2 === 0 ? 1 : -1;
      rovers.push({
        id: i,
        startX,
        startY,
        maxDist: 0,
        dir: initDir,
        turnCooldown: 0,
        x: startX,
        y: startY,
        vx: currentAct === "act2" ? initDir * 0.85 : (Math.random() - 0.5) * 0.2,
        vy: currentAct === "act2" ? 0 : 0.25,
        angle: 0,
        angVel: 0,
        fuel: 100,
        cargo: currentAct === "act3" ? INITIAL_ACT3_CARGO : 0,
        spillCooldown: 0,
        alive: true,
        landed: false,
        perfect: false,
        sunk: false,
        pitFall: false,
        crashed: false,
        climbedAboveStart: false,
        footAngle: 0,
        fitness: 1,
        ticks: 0,
        thrust: { main: false, left: false, right: false },
        weights: i === 0 ? cloneWeights(base) : mutateWeights(base, 0.45, 0.4),
        trace: null,
        sparks: [],
      });
    });
  }

  function readSlotValues(r, a = actState()) {
    const env = sampleSurface(r.x);
    const uSlots = getUnlockedSlotCount(a);
    const catalog = getActiveSensorCatalog();
    const vals = new Array(MAX_SLOTS).fill(0);

    for (let s = 0; s < uSlots; s++) {
      const sId = a.slots[s];
      if (sId && catalog[sId]) {
        vals[s] = catalog[sId].read(r, env, wind);
      }
    }
    return vals;
  }

  function recordAct2Run(r, a) {
    a.totalGathers += r.cargo;
    a.roverRuns += 1;
    if (r.cargo > a.bestCargo) {
      a.bestCargo = r.cargo;
    }
    if (r.fitness > a.best) {
      a.best = r.fitness;
      a.weights = cloneWeights(r.weights);
    }
    checkAct2CargoMilestone(a, r.cargo);
  }

  function stepSim() {
    const a = actState();
    windT += 0.012;
    waveT += 0.04;

    if (currentAct === "act3" && (currentEnvName === "CALM SEA" || currentEnvName === "ROUGH SEA")) {
      buildSurface();
    }

    const windScale =
      currentAct === "act3" && currentEnvName === "ROUGH SEA" ? 1.45 : currentAct === "act3" ? 1.15 : 1;
    wind = (Math.sin(windT) * 0.025 + Math.cos(windT * 0.45) * 0.012) * windScale;

    const isSeaEnv =
      currentAct === "act3" &&
      (currentEnvName === "CALM SEA" || currentEnvName === "ROUGH SEA");
    seaCurrent = isSeaEnv
      ? currentEnvName === "ROUGH SEA"
        ? Math.sin(waveT * 0.7) * 0.028 + 0.012
        : Math.sin(waveT * 0.4) * 0.01
      : 0;

    let aliveCount = 0;

    for (const r of rovers) {
      r.sparks = r.sparks.filter((s) => {
        s.x += s.vx;
        s.y += s.vy;
        s.life -= 1;
        return s.life > 0;
      });

      if (r.spillCooldown > 0) r.spillCooldown--;
      if (r.turnCooldown > 0) r.turnCooldown--;

      // Sinking in Act 3 sea or falling into a bottomless pit in Act 2
      if (r.sunk && r.y < AH - 8) {
        r.y += 0.55;
        r.angle += 0.012;
      }
      if (r.pitFall && r.y < AH + 24) {
        r.y += 2.6;
        r.angle += 0.035 * r.dir;
      }

      if (!r.alive) continue;
      aliveCount++;
      r.ticks++;

      const trace = evalNet(r.weights, readSlotValues(r, a));
      r.trace = trace;

      if (currentAct === "act2") {
        stepAct2Rover(r, trace, a);
      } else {
        stepFlightRover(r, trace, a);
      }
    }

    const ranked = [...rovers].sort((x, y) => y.fitness - x.fitness);
    if (ranked[0]?.trace) bestTrace = ranked[0].trace;

    updateTelemetryBar();

    if (aliveCount === 0) {
      const top = ranked[0];
      if (top && top.fitness > 1) {
        if (top.fitness >= a.best) {
          a.best = top.fitness;
          a.weights = cloneWeights(top.weights);
        } else if (!a.weights) {
          a.weights = cloneWeights(top.weights);
        }
      }
      a.gen += 1;
      saveStore();
      updateTelemetryBar();
      spawnGen();
    }
  }

  function stepAct2Rover(r, trace, a) {
    const hasDrive = a.unlocked.includes("a2_th_drive");
    const hasHop = a.unlocked.includes("a2_th_hop");
    const hasSusp = a.unlocked.includes("a2_th_susp");
    const hasGuard = a.unlocked.includes("a2_th_guard");
    const hasNav = a.unlocked.includes("a2_th_nav");
    const hasBoost = a.unlocked.includes("a2_th_boost");

    const hasNoPit = a.unlocked.includes("a2_rw_nopit");
    const gatherReward = a.unlocked.includes("a2_rw_vein")
      ? 145
      : a.unlocked.includes("a2_rw_step")
      ? 90
      : 50;
    const hillCushion = a.unlocked.includes("a2_rw_wall") ? 0.85 : 0.55;
    const roamMult = a.unlocked.includes("a2_rw_roam") ? 0.36 : 0.16;
    const haulBonus = a.unlocked.includes("a2_rw_haul") ? r.cargo * r.cargo * 6 : 0;

    // Outputs: [0] = hop/thrust, [1] = steer/reverse bias, [2] = cruise/advance
    const hopOut = trace.outputs[0];
    const turnOut = trace.outputs[1];
    const moveOut = trace.outputs[2];

    const accel = (hasBoost ? 0.16 : hasDrive ? 0.11 : 0.07) * (hasSusp ? 1.12 : 1.0);
    const maxSpeed = hasBoost ? 2.5 : hasDrive ? 1.9 : 1.35;

    // Reverse direction if requested or when Border Reversal triggers near edges
    const nearLeft = r.x <= 42;
    const nearRight = r.x >= AW - 42;
    if (hasNav && r.turnCooldown === 0 && ((nearLeft && r.dir < 0) || (nearRight && r.dir > 0))) {
      r.dir *= -1;
      r.turnCooldown = 25;
      r.vx = r.dir * 0.9;
      if (hasHop && r.fuel > 0) r.vy = Math.min(r.vy, -2.4);
    } else if (r.turnCooldown === 0 && turnOut > 0.72) {
      r.dir *= -1;
      r.turnCooldown = 22;
    }

    const driveSign = moveOut > 0.35 || hasDrive ? r.dir : 0;
    r.vx += driveSign * accel;
    if (driveSign === 0) r.vx *= 0.9;

    r.vx = Math.max(-maxSpeed, Math.min(maxSpeed, r.vx));
    r.x = Math.max(20, Math.min(AW - 20, r.x + r.vx));

    const env = sampleSurface(r.x);
    const grounded = !env.inBottomlessPit && r.y + 12 >= env.surfaceY - 2;

    // Auto-hop assist over small hills/pit lips when Hop Thruster is active
    const nearPitEdge = env.nearestPitDist > 0.55 && grounded;
    const uphill = r.vx * env.slope < -0.06 && grounded;
    const wantsHop = hopOut > 0.54 || (hasGuard && nearPitEdge) || (hasHop && uphill);

    if (wantsHop && grounded && r.fuel > 0) {
      const hopForce = hasHop ? (hasBoost ? 4.5 : 3.65) : 1.6;
      r.vy = -hopForce;
      r.fuel = Math.max(0, r.fuel - 0.65);
      r.thrust.main = true;
    } else {
      r.thrust.main = false;
    }

    r.vy += 0.15;
    r.y += r.vy;

    const targetAngle = grounded
      ? env.slope * (hasSusp ? 0.45 : 0.85) * hillCushion
      : r.vx * 0.1;
    r.angle += (targetAngle - r.angle) * 0.25;

    // Collect resources on ground / inside the smooth pit
    const pickupRadius = 21;
    for (const res of resources) {
      if (res.collected) continue;
      if (Math.hypot(res.x - r.x, res.y - r.y) <= pickupRadius) {
        res.collected = true;
        r.cargo = Math.min(CARGO_FOR_ACT3, r.cargo + 1);
        checkAct2CargoMilestone(a, r.cargo);
      }
    }

    // Bottomless pit check: drops into the abyss and ends the run (like sunk in Act 3)
    if (env.inBottomlessPit && r.y + 12 >= env.surfaceY - 2) {
      r.alive = false;
      r.pitFall = true;
      const distScore = Math.abs(r.x - r.startX) * roamMult;
      r.fitness = hasNoPit ? 1 : Math.max(2, Math.round(r.cargo * gatherReward + distScore));
      spawnBurst(r.x, r.y, "#9e9382");
      recordAct2Run(r, a);
      saveStore();
      return;
    }

    if (!env.inBottomlessPit && r.y + 12 >= env.surfaceY) {
      r.y = env.surfaceY - 12;
      r.vy = 0;
    }

    r.maxDist = Math.max(r.maxDist, Math.abs(r.x - r.startX));
    r.fitness = Math.max(
      1,
      Math.round(r.cargo * gatherReward + r.maxDist * roamMult + haulBonus)
    );

    if (r.ticks >= 780 || r.cargo >= CARGO_FOR_ACT3) {
      r.alive = false;
      recordAct2Run(r, a);
      saveStore();
    }
  }

  function stepFlightRover(r, trace, a) {
    const mainAct = trace.outputs[0];
    const leftAct = trace.outputs[1];
    const rightAct = trace.outputs[2];

    const hasRcs =
      currentAct === "act3"
        ? a.unlocked.includes("a3_th_rcs")
        : a.unlocked.includes("th_rcs_light") || a.unlocked.includes("th_rcs_full");
    const rcsPower =
      currentAct === "act3"
        ? hasRcs
          ? 0.0045
          : 0
        : a.unlocked.includes("th_rcs_full")
        ? 0.0048
        : a.unlocked.includes("th_rcs_light")
        ? 0.0024
        : 0;

    const hasFine =
      currentAct === "act3"
        ? a.unlocked.includes("a3_th_bay_hv")
        : a.unlocked.includes("th_fine_light") || a.unlocked.includes("th_fine_full");

    const mainOn = mainAct > 0.5 && r.fuel > 0;
    const leftOn = hasRcs && leftAct > 0.55 && r.fuel > 0;
    const rightOn = hasRcs && rightAct > 0.55 && r.fuel > 0;

    r.thrust = { main: mainOn, left: leftOn, right: rightOn };

    r.vy += 0.036;
    r.vx += wind * 0.15;

    if (mainOn) {
      const force = hasFine ? 0.052 + mainAct * 0.044 : 0.088;
      r.vy -= Math.cos(r.angle) * force;
      r.vx += Math.sin(r.angle) * force;
      r.fuel = Math.max(0, r.fuel - 0.15);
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
      r.angVel += rcsPower;
      r.fuel = Math.max(0, r.fuel - 0.05);
    }
    if (rightOn) {
      r.angVel -= rcsPower;
      r.fuel = Math.max(0, r.fuel - 0.05);
    }

    const env = sampleSurface(r.x);
    if (env.isSea && r.y + 12 >= env.surfaceY) {
      r.vx += env.current * 0.25;
    }

    r.angVel *= 0.965;
    r.vx *= 0.992;
    r.x = Math.max(16, Math.min(AW - 16, r.x + r.vx));
    r.y += r.vy;
    r.angle += r.angVel;

    if (currentAct === "act3" && r.cargo > 0 && r.spillCooldown === 0) {
      const bayProtected = a.unlocked.includes("a3_th_bay_hv");
      const bayLight = a.unlocked.includes("a3_th_bay_lt");
      const tiltLimit = bayProtected ? 1.05 : bayLight ? 0.85 : 0.68;
      if (Math.abs(r.angle) > tiltLimit) {
        r.cargo = Math.max(0, r.cargo - 1);
        r.spillCooldown = 28;
      }
    }

    if (r.y < r.startY - 8) {
      r.climbedAboveStart = true;
    }

    if (r.y <= 8 || r.ticks > 850) {
      r.alive = false;
      r.crashed = true;
      r.fitness = 1;
      return;
    }

    if (r.y + 12 >= env.surfaceY) {
      r.y = env.surfaceY - 12;
      r.alive = false;

      if (r.y <= r.startY || r.climbedAboveStart) {
        r.crashed = true;
        r.fitness = 1;
        return;
      }

      if (currentAct === "act3") {
        resolveAct3Touchdown(r, env, a);
      } else {
        resolveAct1Touchdown(r, env, a);
      }
    } else {
      const descended = r.y - r.startY;
      if (descended <= 0 || r.climbedAboveStart) {
        r.fitness = 1;
      } else {
        const levelBonus =
          currentAct === "act1" &&
          (a.unlocked.includes("rw_level_light") || a.unlocked.includes("rw_level_full"))
            ? Math.max(0, (1 - Math.min(1, Math.abs(r.angle))) * 40)
            : 0;
        r.fitness = Math.round(descended * 0.65 + levelBonus);
      }
    }
  }

  function resolveAct1Touchdown(r, env, a) {
    const maxVy = a.unlocked.includes("th_legs_full")
      ? 2.15
      : a.unlocked.includes("th_legs_light")
      ? 1.85
      : 1.55;
    const maxAlign = a.unlocked.includes("th_legs_full")
      ? 0.8
      : a.unlocked.includes("th_legs_light")
      ? 0.62
      : 0.46;
    const alignDiff = Math.abs(r.angle - env.slope);
    const softMult = a.unlocked.includes("rw_soft_full")
      ? 180
      : a.unlocked.includes("rw_soft_light")
      ? 95
      : 45;
    const fuelMult = a.unlocked.includes("rw_fuel_full")
      ? 1.5
      : a.unlocked.includes("rw_fuel_light")
      ? 0.75
      : 0.25;

    if (r.vy <= maxVy && alignDiff <= maxAlign) {
      r.landed = true;
      r.footAngle = env.slope;
      r.fitness = Math.round(520 + (maxVy - r.vy) * softMult + r.fuel * fuelMult);
      if (r.fitness > a.best) {
        a.best = r.fitness;
        a.weights = cloneWeights(r.weights);
      }
      a.landings += 1;
      saveStore();
      updateTelemetryBar();
      renderActTabs();

      if (a.landings >= LANDINGS_FOR_ACT2 && !store.act2Unlocked && !a.milestoneShown) {
        a.milestoneShown = true;
        store.act2Unlocked = true;
        saveStore();
        updateTelemetryBar();
        renderActTabs();
        openMilestoneModal({
          tag: "TELEMETRY MILESTONE",
          title: "LANDING PROTOCOL COMPLETE",
          body: "congratulations the rover learned how to land properly. Now you can explore the surface and gather resources. You may come back to the landing simulation in any moment to refine your skills.",
          nextAct: "act2",
          nextLabel: "GO TO ACT 2",
        });
      }
    } else {
      r.crashed = true;
      const descentProgress = Math.max(0, r.y - r.startY);
      r.fitness = Math.round(
        Math.max(2, descentProgress * 0.9 + Math.max(0, 160 - r.vy * 55 - alignDiff * 70))
      );
      spawnBurst(r.x, r.y, "#cf783c");
    }
  }

  function resolveAct3Touchdown(r, env, a) {
    const hasFloat = a.unlocked.includes("a3_th_float");
    const hasHeavyStruts = a.unlocked.includes("a3_th_strut_hv");
    const hasLightStruts = a.unlocked.includes("a3_th_strut_lt");
    const hasBayHv = a.unlocked.includes("a3_th_bay_hv");
    const hasBayLt = a.unlocked.includes("a3_th_bay_lt");

    const hasNoSink = a.unlocked.includes("a3_rw_nosink");
    const softMult = a.unlocked.includes("a3_rw_soft_hv")
      ? 170
      : a.unlocked.includes("a3_rw_soft_lt")
      ? 85
      : 35;
    const levelBonus = a.unlocked.includes("a3_rw_level")
      ? Math.max(0, (1 - Math.abs(r.angle)) * 90)
      : 0;
    const cargoPerUnit = a.unlocked.includes("a3_rw_cargo_hv")
      ? 55
      : a.unlocked.includes("a3_rw_cargo_lt")
      ? 25
      : 10;

    if (r.vy > PERFECT_MAX_VY) {
      const impactLoss = hasBayHv ? 1 : hasBayLt ? 2 : 3;
      r.cargo = Math.max(0, r.cargo - impactLoss);
    }

    if (env.isSea && !hasFloat) {
      r.sunk = true;
      r.cargo = 0;
      r.fitness = hasNoSink ? 1 : 15;
      spawnBurst(r.x, r.y, "#9e9382");
      return;
    }

    const maxVy = hasHeavyStruts ? 2.25 : hasLightStruts ? 1.95 : 1.7;
    const maxAlign = env.isSea ? 0.68 : hasHeavyStruts ? 0.9 : hasLightStruts ? 0.72 : 0.56;
    const alignDiff = env.isSea ? Math.abs(r.angle) : Math.abs(r.angle - env.slope);

    if (r.vy <= maxVy && alignDiff <= maxAlign) {
      r.landed = true;
      r.footAngle = env.isSea ? 0 : env.slope;

      const isPerfect =
        r.cargo === INITIAL_ACT3_CARGO &&
        r.vy <= PERFECT_MAX_VY &&
        alignDiff <= PERFECT_MAX_ALIGN;
      r.perfect = isPerfect;

      a.landings += 1;
      if (isPerfect) a.perfectLandings += 1;

      const baseScore = isPerfect ? 860 : 520;
      const cargoScore = r.cargo * cargoPerUnit + (isPerfect ? 200 : 0);
      const touchScore = (maxVy - r.vy) * softMult;
      r.fitness = Math.round(baseScore + cargoScore + touchScore + levelBonus);

      if (r.fitness > a.best) {
        a.best = r.fitness;
        a.weights = cloneWeights(r.weights);
      }

      saveStore();
      updateTelemetryBar();

      if (a.perfectLandings >= PERFECT_FOR_ACT3_COMPLETE && !a.milestoneShown) {
        a.milestoneShown = true;
        saveStore();
        openMilestoneModal({
          tag: "EARTH RETURN COMPLETE",
          title: "MISSION ACCOMPLISHED",
          body: "Congratulations, you have safely returned the extracted resources and completed the rover simulations.",
          nextAct: null,
        });
      }
    } else {
      r.crashed = true;
      r.cargo = Math.max(0, r.cargo - 3);
      const descentProgress = Math.max(0, r.y - r.startY);
      const crashFloor = hasNoSink ? 1 : 10;
      r.fitness = Math.round(
        Math.max(crashFloor, descentProgress * 0.7 + Math.max(0, 110 - r.vy * 45))
      );
      spawnBurst(r.x, r.y, "#cf783c");
    }
  }

  function spawnBurst(x, y, color) {
    for (let k = 0; k < 14; k++) {
      rovers[0]?.sparks.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 4,
        vy: -Math.random() * 3.2,
        life: 20,
        color,
      });
    }
  }

  // --- 4-SLOT TELEMETRY BAR ---
  function updateTelemetryBar() {
    const a = actState();
    const alive = rovers.filter((r) => r.alive).length;
    const total = getRoverCount(a);

    document.getElementById("m-gen").textContent = String(a.gen).padStart(3, "0");
    document.getElementById("m-alive").textContent = `${alive}/${total}`;
    document.getElementById("m-best").textContent = a.best;

    const envPrimary = document.getElementById("m-env-primary");
    const envSecondary = document.getElementById("m-env-secondary");
    const goalPrimary = document.getElementById("m-goal-primary");
    const goalSecondary = document.getElementById("m-goal-secondary");

    if (currentAct === "act1") {
      envPrimary.innerHTML = `Wind <strong>${(wind * 100).toFixed(1)} m/s</strong>`;
      envSecondary.classList.add("hidden");

      const landingText = store.act2Unlocked
        ? `${a.landings}`
        : `${a.landings}/${LANDINGS_FOR_ACT2}`;
      goalPrimary.innerHTML = `Landings <strong>${landingText}</strong>`;
      goalSecondary.classList.add("hidden");
    } else if (currentAct === "act2") {
      const avg = a.roverRuns > 0 ? a.totalGathers / a.roverRuns : 0;
      envPrimary.innerHTML = `Avg gathers <strong>${avg.toFixed(1)} res</strong>`;
      envSecondary.classList.add("hidden");

      goalPrimary.innerHTML = `Resources <strong>${a.bestCargo}/${CARGO_FOR_ACT3}</strong>`;
      goalSecondary.classList.add("hidden");
    } else if (currentAct === "act3") {
      envPrimary.innerHTML = `Wind <strong>${(wind * 100).toFixed(1)} m/s</strong>`;
      envSecondary.classList.remove("hidden");
      envSecondary.innerHTML = `Current <strong>${(seaCurrent * 10).toFixed(2)} m/s</strong>`;

      goalPrimary.innerHTML = `Touchdowns <strong>${a.landings}</strong>`;
      goalSecondary.classList.remove("hidden");
      const perfText =
        a.perfectLandings >= PERFECT_FOR_ACT3_COMPLETE
          ? `${a.perfectLandings}`
          : `${a.perfectLandings}/${PERFECT_FOR_ACT3_COMPLETE}`;
      goalSecondary.innerHTML = `Perfect <strong>${perfText}</strong>`;
    }
  }

  // --- RENDERERS ---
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

    const isSea =
      currentAct === "act3" &&
      (currentEnvName === "CALM SEA" || currentEnvName === "ROUGH SEA");

    arenaCtx.beginPath();
    arenaCtx.moveTo(0, AH);
    for (const p of terrain) arenaCtx.lineTo(p.x, p.y);
    arenaCtx.lineTo(AW, AH);
    arenaCtx.closePath();
    arenaCtx.fillStyle = isSea ? "#1b2428" : "#241e18";
    arenaCtx.fill();

    arenaCtx.beginPath();
    terrain.forEach((p, idx) => {
      if (idx === 0) arenaCtx.moveTo(p.x, p.y);
      else arenaCtx.lineTo(p.x, p.y);
    });
    arenaCtx.strokeStyle = isSea ? "#7c8e50" : "#cf783c";
    arenaCtx.lineWidth = 2;
    arenaCtx.stroke();

    // Draw Act 2 resource nodes
    if (currentAct === "act2") {
      for (const res of resources) {
        if (res.collected) continue;
        arenaCtx.fillStyle = "#7c8e50";
        arenaCtx.beginPath();
        arenaCtx.arc(res.x, res.y, 4.5, 0, Math.PI * 2);
        arenaCtx.fill();
      }
    }

    arenaCtx.font = "10px monospace";
    arenaCtx.textAlign = "left";
    arenaCtx.fillStyle = "#9e9382";
    arenaCtx.fillText(currentEnvName, 12, 18);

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
      arenaCtx.strokeStyle = r.perfect ? "#7c8e50" : r.landed ? "#e7dec8" : "#9e9382";
      arenaCtx.lineWidth = 2;
      arenaCtx.beginPath();
      arenaCtx.moveTo(-6, 5);
      arenaCtx.lineTo(-11, 12);
      arenaCtx.moveTo(6, 5);
      arenaCtx.lineTo(11, 12);
      arenaCtx.stroke();
      arenaCtx.restore();

      arenaCtx.rotate(r.angle);
      arenaCtx.fillStyle = r.perfect
        ? "#7c8e50"
        : r.landed
        ? "#e7dec8"
        : r.sunk || r.pitFall
        ? "#696054"
        : r.id === 0
        ? "#cf783c"
        : "#e7dec8";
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
      if (currentAct === "act2") {
        arenaCtx.fillStyle = r.pitFall ? "#696054" : "#7c8e50";
        arenaCtx.fillText(r.pitFall ? "PIT" : `${r.cargo}/${CARGO_FOR_ACT3}`, r.x, r.y - 14);
      } else if (currentAct === "act3") {
        const tag = r.perfect
          ? `PERFECT ${r.cargo}/10`
          : r.landed
          ? `OK ${r.cargo}/10`
          : r.sunk
          ? "SUNK"
          : `${r.cargo}/10`;
        arenaCtx.fillStyle = r.perfect ? "#7c8e50" : r.sunk ? "#696054" : "#e7dec8";
        arenaCtx.fillText(tag, r.x, r.y - 14);
      } else {
        arenaCtx.fillStyle = r.landed ? "#7c8e50" : "#9e9382";
        arenaCtx.fillText(r.landed ? "OK" : `R${r.id + 1}`, r.x, r.y - 13);
      }
    }
  }

  function renderNetwork() {
    const a = actState();
    const nw = netCanvas.width;
    const nh = netCanvas.height;
    netCtx.clearRect(0, 0, nw, nh);

    const w = ensureWeights(a);
    const uSlots = getUnlockedSlotCount(a);
    const sizes = w.sizes;

    const totalCols = sizes.length + 2;
    const xCols = Array.from({ length: totalCols }, (_, idx) => {
      if (idx === 0) return 64;
      if (idx === totalCols - 1) return nw - 118;
      const span = nw - 182;
      return 64 + (span / (totalCols - 1)) * idx;
    });

    const yRows = (count) =>
      Array.from({ length: count }, (_, idx) => ((idx + 1) / (count + 1)) * nh);

    const inY = yRows(MAX_SLOTS);
    const hiddenY = sizes.map((cnt) => yRows(cnt));
    const outX = xCols[totalCols - 1];
    const outY = yRows(OUT_COUNT);

    for (let i = 0; i < sizes[0]; i++) {
      for (let s = 0; s < uSlots; s++) {
        if (!a.slots[s]) continue;
        const val = w.w1[i]?.[s] ?? 0;
        netCtx.strokeStyle =
          val >= 0
            ? `rgba(207, 120, 60, ${Math.min(0.8, Math.abs(val) * 0.6)})`
            : `rgba(158, 147, 130, ${Math.min(0.55, Math.abs(val) * 0.45)})`;
        netCtx.lineWidth = Math.max(1, Math.min(2.5, Math.abs(val) * 2));
        netCtx.beginPath();
        netCtx.moveTo(xCols[0], inY[s]);
        netCtx.lineTo(xCols[1], hiddenY[0][i]);
        netCtx.stroke();
      }
    }

    for (let t = 0; t < w.wHidden.length; t++) {
      const fromY = hiddenY[t];
      const toY = hiddenY[t + 1];
      for (let j = 0; j < toY.length; j++) {
        for (let i = 0; i < fromY.length; i++) {
          const val = w.wHidden[t][j]?.[i] ?? 0;
          netCtx.strokeStyle =
            val >= 0
              ? `rgba(231, 222, 200, ${Math.min(0.65, Math.abs(val) * 0.55)})`
              : `rgba(207, 120, 60, ${Math.min(0.65, Math.abs(val) * 0.55)})`;
          netCtx.lineWidth = Math.max(1, Math.min(2.4, Math.abs(val) * 2));
          netCtx.beginPath();
          netCtx.moveTo(xCols[t + 1], fromY[i]);
          netCtx.lineTo(xCols[t + 2], toY[j]);
          netCtx.stroke();
        }
      }
    }

    const lastColX = xCols[sizes.length];
    const lastY = hiddenY[hiddenY.length - 1];
    for (let o = 0; o < OUT_COUNT; o++) {
      for (let idx = 0; idx < lastY.length; idx++) {
        const val = w.wOut[o]?.[idx] ?? 0;
        netCtx.strokeStyle =
          val >= 0
            ? `rgba(124, 142, 80, ${Math.min(0.85, Math.abs(val) * 0.65)})`
            : `rgba(207, 120, 60, ${Math.min(0.65, Math.abs(val) * 0.55)})`;
        netCtx.lineWidth = Math.max(1, Math.min(2.5, Math.abs(val) * 2));
        netCtx.beginPath();
        netCtx.moveTo(lastColX, lastY[idx]);
        netCtx.lineTo(outX, outY[o]);
        netCtx.stroke();
      }
    }

    netCtx.font = "10px monospace";
    inY.forEach((y, s) => {
      const hasIn = s < uSlots && Boolean(a.slots[s]);
      const v = bestTrace?.slotValues?.[s] ?? 0;

      netCtx.fillStyle = "#1d1a16";
      netCtx.strokeStyle = hasIn ? "#cf783c" : "#564d42";
      netCtx.lineWidth = 1.5;
      netCtx.beginPath();
      netCtx.arc(xCols[0], y, 6, 0, Math.PI * 2);
      netCtx.fill();
      netCtx.stroke();

      if (hasIn) {
        netCtx.fillStyle = "#9e9382";
        netCtx.textAlign = "left";
        netCtx.fillText(v.toFixed(2), xCols[0] + 9, y + 3);
      }
    });

    hiddenY.forEach((yArr, t) => {
      const acts = bestTrace?.layerActs?.[t] || [];
      yArr.forEach((y, idx) => {
        const act = acts[idx] ?? 0;
        netCtx.fillStyle = act > 0 ? "rgba(207, 120, 60, 0.35)" : "#1d1a16";
        netCtx.strokeStyle = "#e7dec8";
        netCtx.lineWidth = 1.5;
        netCtx.beginPath();
        netCtx.arc(xCols[t + 1], y, 6.5, 0, Math.PI * 2);
        netCtx.fill();
        netCtx.stroke();
      });
    });

    const outLabels = currentAct === "act2" ? ["HOP", "TURN", "DRIVE"] : ["MAIN", "LEFT", "RIGHT"];
    outY.forEach((y, o) => {
      const act = bestTrace?.outputs?.[o] ?? 0;
      const firing = act > 0.5;
      netCtx.fillStyle = firing ? "#cf783c" : "#1d1a16";
      netCtx.strokeStyle = firing ? "#cf783c" : "#696054";
      netCtx.lineWidth = 1.5;
      netCtx.beginPath();
      netCtx.arc(outX, y, 7, 0, Math.PI * 2);
      netCtx.fill();
      netCtx.stroke();

      netCtx.fillStyle = firing ? "#e7dec8" : "#9e9382";
      netCtx.textAlign = "left";
      netCtx.fillText(`${outLabels[o]} (${(act * 100).toFixed(0)}%)`, outX + 11, y + 3);
    });

    const parts = [
      `${getAssignedSlotCount(a)} IN`,
      ...sizes.map((n, i) => `${n} H${i + 1}`),
      `${OUT_COUNT} OUT`,
    ];
    document.getElementById("net-arch").textContent = parts.join(" · ");
  }

  // --- UI RENDERERS ---
  function renderRouting() {
    const a = actState();
    const uSlots = getUnlockedSlotCount(a);
    const assigned = getAssignedSlotCount(a);
    const unlockedIds = getUnlockedSensorIds(a);
    const catalog = getActiveSensorCatalog();
    document.getElementById("slot-counter").textContent = `${assigned} / ${uSlots}`;

    const list = document.getElementById("routing-list");
    list.innerHTML = "";

    for (let s = 0; s < MAX_SLOTS; s++) {
      const sel = document.createElement("select");
      sel.className = "routing-select";

      if (s < uSlots) {
        const cur = a.slots[s] || "";
        const usedElsewhere = new Set(a.slots.filter((id, idx) => idx !== s && Boolean(id)));

        const emptyOpt = document.createElement("option");
        emptyOpt.value = "";
        emptyOpt.textContent = "— EMPTY —";
        if (!cur) emptyOpt.selected = true;
        sel.appendChild(emptyOpt);

        unlockedIds.forEach((id) => {
          if (!catalog[id]) return;
          if (id !== cur && usedElsewhere.has(id)) return;
          const opt = document.createElement("option");
          opt.value = id;
          opt.textContent = catalog[id].label;
          if (id === cur) opt.selected = true;
          sel.appendChild(opt);
        });

        if (!cur) sel.classList.add("empty-slot");

        sel.addEventListener("change", () => {
          a.slots[s] = sel.value || null;
          resetSlotWeights(s);
          saveStore();
          renderRouting();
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
    const a = actState();
    const cols = getActiveColumns();
    const grid = document.getElementById("tree-grid");
    grid.innerHTML = "";

    for (const col of cols) {
      const colEl = document.createElement("div");
      colEl.className = "tree-col";

      const titleEl = document.createElement("div");
      titleEl.className = "tree-col-title";
      titleEl.textContent = col.title;
      colEl.appendChild(titleEl);

      col.items.forEach((item, idx) => {
        const done = a.unlocked.includes(item.id);
        const prevDone = !col.sequential || idx === 0 || a.unlocked.includes(col.items[idx - 1].id);
        const ready = !done && prevDone;

        const card = document.createElement("div");
        card.className = "upg-card";
        if (done) card.classList.add("done");
        else if (ready) {
          card.classList.add("ready");
          if (a.tokenReady) card.classList.add("can-buy");
        } else card.classList.add("locked");

        const status = done
          ? "ACTIVE"
          : ready
          ? a.tokenReady
            ? "UPGRADE"
            : `${Math.ceil(a.cooldown * 10) / 10}s`
          : `#${idx + 1}`;

        card.innerHTML = `
          <div class="upg-head">
            <span>#${idx + 1}</span>
            <span>${status}</span>
          </div>
          <div class="upg-name">${item.name}</div>
          <div class="upg-desc">${item.desc}</div>
        `;

        if (ready && a.tokenReady) {
          card.addEventListener("click", () => buyUpgrade(item.id));
        }
        colEl.appendChild(card);
      });

      grid.appendChild(colEl);
    }
  }

  function buyUpgrade(id) {
    const a = actState();
    if (!a.tokenReady || a.unlocked.includes(id)) return;
    a.unlocked.push(id);
    a.tokenReady = false;
    a.cooldown = COOLDOWN_SEC;

    ensureWeights(a);
    saveStore();

    updateTokenUI();
    renderRouting();
    renderTree();
    spawnGen();
  }

  function updateTokenUI() {
    const a = actState();
    const btn = document.getElementById("token-btn");
    const lbl = document.getElementById("token-label");
    if (a.tokenReady) {
      btn.classList.add("ready");
      lbl.textContent = "UPGRADE";
    } else {
      btn.classList.remove("ready");
      lbl.textContent = `${Math.max(0.1, Math.ceil(a.cooldown * 10) / 10)}s`;
    }
  }

  function renderActTabs() {
    const t1 = document.getElementById("tab-act1");
    const t2 = document.getElementById("tab-act2");
    const t3 = document.getElementById("tab-act3");

    t2.disabled = !store.act2Unlocked;
    t2.classList.toggle("locked", !store.act2Unlocked);
    t2.classList.toggle("unlocked", store.act2Unlocked);

    t3.disabled = !store.act3Unlocked;
    t3.classList.toggle("locked", !store.act3Unlocked);
    t3.classList.toggle("unlocked", store.act3Unlocked);

    [t1, t2, t3].forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.act === currentAct);
    });

    document.getElementById("main-grid").classList.remove("hidden");
    document.getElementById("act-stage").classList.add("hidden");
  }

  function switchAct(nextAct) {
    if (nextAct === "act2" && !store.act2Unlocked) return;
    if (nextAct === "act3" && !store.act3Unlocked) return;
    currentAct = nextAct;
    pausedByModal = false;
    pendingNextAct = null;
    document.getElementById("milestone-modal").classList.add("hidden");

    const a = actState(nextAct);
    ensureWeights(a);
    bestTrace = null;
    updateTokenUI();
    updateTelemetryBar();
    renderRouting();
    renderTree();
    renderActTabs();
    spawnGen();
  }

  document.querySelectorAll(".act-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      switchAct(btn.dataset.act);
    });
  });

  document.getElementById("return-act1-btn").addEventListener("click", () => {
    switchAct("act1");
  });

  document.getElementById("modal-keep-btn").addEventListener("click", () => {
    pausedByModal = false;
    pendingNextAct = null;
    document.getElementById("milestone-modal").classList.add("hidden");
  });

  document.getElementById("modal-next-btn").addEventListener("click", () => {
    const target = pendingNextAct;
    pausedByModal = false;
    pendingNextAct = null;
    document.getElementById("milestone-modal").classList.add("hidden");
    if (target) switchAct(target);
  });

  document.querySelectorAll(".speed-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".speed-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      speed = Number(btn.dataset.speed) || 1;
    });
  });

  document.getElementById("reset-btn").addEventListener("click", () => {
    store.acts[currentAct] = createActState();
    saveStore();
    bestTrace = null;
    updateTokenUI();
    updateTelemetryBar();
    renderRouting();
    renderTree();
    renderActTabs();
    spawnGen();
  });

  let prevTime = performance.now();
  let lastTenths = -1;

  function tick(now) {
    const dt = Math.min(0.1, (now - prevTime) / 1000);
    prevTime = now;

    const a = actState();
    if (!a.tokenReady && !pausedByModal) {
      a.cooldown -= dt;
      if (a.cooldown <= 0) {
        a.cooldown = 0;
        a.tokenReady = true;
        saveStore();
        updateTokenUI();
        renderTree();
      } else {
        const tenths = Math.ceil(a.cooldown * 10);
        if (tenths !== lastTenths) {
          lastTenths = tenths;
          updateTokenUI();
          renderTree();
        }
      }
    }

    if (!pausedByModal) {
      for (let i = 0; i < speed; i++) stepSim();
      renderArena();
      renderNetwork();
    }

    requestAnimationFrame(tick);
  }

  buildSurface();
  updateTokenUI();
  updateTelemetryBar();
  renderRouting();
  renderTree();
  renderActTabs();
  spawnGen();
  requestAnimationFrame(tick);
})();

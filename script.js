(() => {
  const STORAGE_KEY = "neuro_lander_save_v1";
  const COOLDOWN_SECONDS = 15;
  const ROVER_COUNT = 5;

  // --- SENSOR DEFINITIONS ---
  const SENSORS = {
    alt_vy: {
      id: "alt_vy",
      label: "ALT & V-VEL",
      short: "ALT/VY",
      desc: "Ground clearance & vertical descent rate",
      unlockedByDefault: true,
    },
    tilt_gyro: {
      id: "tilt_gyro",
      label: "TILT & GYRO",
      short: "TILT",
      desc: "Hull pitch angle & angular velocity",
      unlockedByDefault: true,
    },
    wind_drift: {
      id: "wind_drift",
      label: "WIND & DRIFT",
      short: "WIND/VX",
      desc: "Horizontal drift & ambient wind speed",
      unlockedByDefault: false,
    },
    slope_scanner: {
      id: "slope_scanner",
      label: "SLOPE RADAR",
      short: "SLOPE",
      desc: "Terrain angle directly beneath landing legs",
      unlockedByDefault: false,
    },
    lidar_array: {
      id: "lidar_array",
      label: "ACT II: LIDAR",
      short: "LIDAR",
      desc: "360° obstacle & sinkhole distance array",
      unlockedByDefault: false,
    },
    loop_memory: {
      id: "loop_memory",
      label: "ACT II: PATH MEM",
      short: "MEM-XY",
      desc: "Detects repetitive circular paths in arena",
      unlockedByDefault: false,
    },
  };

  // --- 4 THEMATIC TECH COLUMNS (SEQUENTIAL PER COLUMN) ---
  const TECH_COLUMNS = [
    {
      id: "brain",
      title: "NEURAL CORE",
      nodes: [
        {
          id: "hidden_3",
          name: "+1 Hidden Node",
          desc: "Expands hidden layer to 3 neurons.",
          tier: 1,
        },
        {
          id: "slot_3",
          name: "+1 Sensor Slot",
          desc: "Equip 3 simultaneous input sensors.",
          tier: 2,
        },
        {
          id: "hidden_4",
          name: "+1 Hidden Node",
          desc: "Expands hidden layer to 4 neurons.",
          tier: 3,
        },
        {
          id: "slot_4",
          name: "+1 Sensor Slot",
          desc: "Equip 4 simultaneous input sensors.",
          tier: 4,
        },
      ],
    },
    {
      id: "sensors",
      title: "TELEMETRY",
      nodes: [
        {
          id: "unlock_wind",
          name: "Wind & Drift Sensor",
          desc: "Unlocks horizontal velocity & wind input.",
          tier: 1,
          unlocksSensor: "wind_drift",
        },
        {
          id: "unlock_slope",
          name: "Terrain Slope Radar",
          desc: "Reads ground angle under the rover.",
          tier: 2,
          unlocksSensor: "slope_scanner",
        },
        {
          id: "unlock_lidar",
          name: "360° Hazard Lidar",
          desc: "Act II: Detects sinkholes & ridges.",
          tier: 3,
          act2Preview: true,
          unlocksSensor: "lidar_array",
        },
      ],
    },
    {
      id: "thrusters",
      title: "PROPULSION",
      nodes: [
        {
          id: "attitude_rcs",
          name: "RCS Attitude Jets",
          desc: "Enables left/right rotational thrusters.",
          tier: 1,
        },
        {
          id: "adaptive_legs",
          name: "Articulated Legs",
          desc: "Adapts leg suspension to sloped terrain.",
          tier: 2,
        },
        {
          id: "precision_throttle",
          name: "Micro-Throttle",
          desc: "Smoother thrust modulation near ground.",
          tier: 3,
        },
      ],
    },
    {
      id: "act2_suite",
      title: "RECON & LOGIC",
      nodes: [
        {
          id: "soft_fitness",
          name: "Touchdown Shaping",
          desc: "Rewards gentle descent & upright posture.",
          tier: 1,
        },
        {
          id: "unlock_loop",
          name: "Anti-Loop Memory",
          desc: "Act II: Penalizes circling in dead zones.",
          tier: 2,
          act2Preview: true,
          unlocksSensor: "loop_memory",
        },
        {
          id: "cargo_mag",
          name: "Resource Harvester",
          desc: "Act II: Expands sample pickup radius.",
          tier: 3,
          act2Preview: true,
        },
      ],
    },
  ];

  // --- PERSISTENT STATE ---
  const defaultState = () => ({
    tokenAvailable: true,
    cooldownRemaining: 0,
    unlockedNodes: [],
    equippedSensors: ["alt_vy", "tilt_gyro"],
    generation: 1,
    bestFitness: 0,
    successfulLandings: 0,
    act2Unlocked: false,
    bestGenome: null,
  });

  let state = loadState();
  let activeTab = "act1";
  let simSpeed = 1;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return { ...defaultState(), ...parsed };
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  // --- ARCHITECTURE HELPERS ---
  function getMaxSensorSlots() {
    let slots = 2;
    if (state.unlockedNodes.includes("slot_3")) slots++;
    if (state.unlockedNodes.includes("slot_4")) slots++;
    return slots;
  }

  function getHiddenSize() {
    let h = 2;
    if (state.unlockedNodes.includes("hidden_3")) h++;
    if (state.unlockedNodes.includes("hidden_4")) h++;
    return h;
  }

  function getInputDim() {
    // Each sensor feeds 2 normalized values
    return state.equippedSensors.length * 2;
  }

  function isSensorUnlocked(sensorId) {
    if (SENSORS[sensorId]?.unlockedByDefault) return true;
    for (const col of TECH_COLUMNS) {
      for (const n of col.nodes) {
        if (n.unlocksSensor === sensorId && state.unlockedNodes.includes(n.id)) {
          return true;
        }
      }
    }
    return false;
  }

  // --- NEURAL NETWORK (DYNAMIC TOPOLOGY WITH WEIGHT PRESERVATION) ---
  function createGenome(inSize, hiddenSize, outSize = 3, base = null) {
    const w1 = [];
    const b1 = [];
    const w2 = [];
    const b2 = [];

    for (let h = 0; h < hiddenSize; h++) {
      const row = [];
      for (let i = 0; i < inSize; i++) {
        const inherited = base?.w1?.[h]?.[i];
        row.push(inherited !== undefined ? inherited : 0.5 + (Math.random() - 0.5) * 0.4);
      }
      w1.push(row);
      const inhB1 = base?.b1?.[h];
      b1.push(inhB1 !== undefined ? inhB1 : (Math.random() - 0.5) * 0.2);
    }

    for (let o = 0; o < outSize; o++) {
      const row = [];
      for (let h = 0; h < hiddenSize; h++) {
        const inherited = base?.w2?.[o]?.[h];
        row.push(inherited !== undefined ? inherited : 0.5 + (Math.random() - 0.5) * 0.4);
      }
      w2.push(row);
      const inhB2 = base?.b2?.[o];
      b2.push(inhB2 !== undefined ? inhB2 : (Math.random() - 0.5) * 0.2);
    }

    return { inSize, hiddenSize, outSize, w1, b1, w2, b2 };
  }

  function mutateGenome(genome, rate = 0.35, strength = 0.28) {
    const clone = createGenome(genome.inSize, genome.hiddenSize, genome.outSize, genome);
    for (let h = 0; h < clone.hiddenSize; h++) {
      for (let i = 0; i < clone.inSize; i++) {
        if (Math.random() < rate) {
          clone.w1[h][i] += (Math.random() * 2 - 1) * strength;
        }
      }
      if (Math.random() < rate) {
        clone.b1[h] += (Math.random() * 2 - 1) * strength;
      }
    }
    for (let o = 0; o < clone.outSize; o++) {
      for (let h = 0; h < clone.hiddenSize; h++) {
        if (Math.random() < rate) {
          clone.w2[o][h] += (Math.random() * 2 - 1) * strength;
        }
      }
      if (Math.random() < rate) {
        clone.b2[o] += (Math.random() * 2 - 1) * strength;
      }
    }
    return clone;
  }

  function forwardPass(genome, inputs) {
    const hidden = new Array(genome.hiddenSize).fill(0);
    for (let h = 0; h < genome.hiddenSize; h++) {
      let sum = genome.b1[h];
      for (let i = 0; i < genome.inSize; i++) {
        sum += (inputs[i] || 0) * genome.w1[h][i];
      }
      hidden[h] = Math.tanh(sum);
    }

    const outputs = new Array(genome.outSize).fill(0);
    for (let o = 0; o < genome.outSize; o++) {
      let sum = genome.b2[o];
      for (let h = 0; h < genome.hiddenSize; h++) {
        sum += hidden[h] * genome.w2[o][h];
      }
      outputs[o] = 1 / (1 + Math.exp(-sum)); // sigmoid [0..1]
    }
    return { inputs, hidden, outputs };
  }

  // --- CONTINUOUS EXOPLANET TERRAIN ---
  const simCanvas = document.getElementById("sim-canvas");
  const simCtx = simCanvas.getContext("2d");
  const netCanvas = document.getElementById("net-canvas");
  const netCtx = netCanvas.getContext("2d");

  const W = simCanvas.width;
  const H = simCanvas.height;
  let terrainPoints = [];
  let windCurrent = 0.04;
  let windPhase = 0;
  let dustParticles = [];

  function generateTerrain() {
    terrainPoints = [];
    const segments = 48;
    const step = W / segments;
    let y = H - 72;
    for (let i = 0; i <= segments; i++) {
      const x = i * step;
      // Gentle rolling exoplanet terrain (always landable with soft velocity)
      const wave =
        Math.sin(i * 0.35) * 22 +
        Math.cos(i * 0.17) * 18 +
        Math.sin(i * 0.72) * 7;
      terrainPoints.push({ x, y: Math.min(H - 28, Math.max(H - 135, y + wave)) });
    }
  }

  function getTerrainAt(x) {
    const clampedX = Math.max(0, Math.min(W - 0.01, x));
    const step = W / (terrainPoints.length - 1);
    const idx = Math.floor(clampedX / step);
    const p1 = terrainPoints[idx];
    const p2 = terrainPoints[Math.min(terrainPoints.length - 1, idx + 1)];
    const t = (clampedX - p1.x) / (p2.x - p1.x || 1);
    const y = p1.y + (p2.y - p1.y) * t;
    const slope = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    return { y, slope };
  }

  function initDust() {
    dustParticles = Array.from({ length: 36 }, () => ({
      x: Math.random() * W,
      y: 40 + Math.random() * (H - 80),
      size: 1 + Math.random() * 2,
      speed: 0.4 + Math.random() * 0.9,
    }));
  }

  // --- 5 SIMULTANEOUS ROVERS ---
  let rovers = [];
  let bestActivationSnapshot = null;

  function spawnGeneration() {
    const inSize = getInputDim();
    const hiddenSize = getHiddenSize();

    // Adapt stored best genome to any newly unlocked nodes/slots
    if (state.bestGenome) {
      state.bestGenome = createGenome(inSize, hiddenSize, 3, state.bestGenome);
    }

    rovers = [];
    const sectorWidth = W / ROVER_COUNT;

    for (let i = 0; i < ROVER_COUNT; i++) {
      let genome;
      if (i === 0 && state.bestGenome) {
        genome = createGenome(inSize, hiddenSize, 3, state.bestGenome); // Elitism
      } else if (state.bestGenome) {
        genome = mutateGenome(state.bestGenome, 0.4, 0.32);
      } else {
        genome = createGenome(inSize, hiddenSize, 3, null);
      }

      const spawnX = sectorWidth * (i + 0.5);
      rovers.push({
        id: i,
        x: spawnX,
        y: 52,
        vx: (Math.random() - 0.5) * 0.25,
        vy: 0.2,
        angle: (Math.random() - 0.5) * 0.14,
        angVel: 0,
        fuel: 100,
        alive: true,
        landed: false,
        crashed: false,
        legAdaptAngle: 0,
        fitness: 0,
        ticks: 0,
        thrusters: { main: false, left: false, right: false },
        genome,
        lastNet: null,
        sparks: [],
      });
    }
  }

  function buildSensorInputs(rover) {
    const ground = getTerrainAt(rover.x);
    const altitude = Math.max(0, ground.y - (rover.y + 12));
    const vec = [];

    for (const sId of state.equippedSensors) {
      if (sId === "alt_vy") {
        vec.push(Math.min(1, altitude / 280));
        vec.push(Math.max(-1, Math.min(1, rover.vy / 4.5)));
      } else if (sId === "tilt_gyro") {
        vec.push(Math.max(-1, Math.min(1, rover.angle / 1.2)));
        vec.push(Math.max(-1, Math.min(1, rover.angVel / 0.12)));
      } else if (sId === "wind_drift") {
        vec.push(Math.max(-1, Math.min(1, rover.vx / 3.0)));
        vec.push(Math.max(-1, Math.min(1, windCurrent * 8)));
      } else if (sId === "slope_scanner") {
        vec.push(Math.max(-1, Math.min(1, ground.slope / 0.8)));
        vec.push(altitude < 80 ? 1 : 0);
      } else {
        vec.push(0);
        vec.push(0);
      }
    }
    return vec;
  }

  function stepSimulation() {
    windPhase += 0.012;
    windCurrent = Math.sin(windPhase) * 0.032 + Math.cos(windPhase * 0.43) * 0.015;

    const hasRCS = state.unlockedNodes.includes("attitude_rcs");
    const hasArticulatedLegs = state.unlockedNodes.includes("adaptive_legs");
    const hasMicroThrottle = state.unlockedNodes.includes("precision_throttle");
    const hasSoftFitness = state.unlockedNodes.includes("soft_fitness");

    let activeCount = 0;

    for (const r of rovers) {
      // Update explosion/thrust particles even after landing
      r.sparks = r.sparks.filter((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 1;
        return p.life > 0;
      });

      if (!r.alive) continue;
      activeCount++;
      r.ticks++;

      const inputs = buildSensorInputs(r);
      const net = forwardPass(r.genome, inputs);
      r.lastNet = net;

      const mainOut = net.outputs[0];
      const leftOut = net.outputs[1];
      const rightOut = net.outputs[2];

      const mainThrust = mainOut > 0.52 && r.fuel > 0;
      const leftThrust = hasRCS && leftOut > 0.56 && r.fuel > 0;
      const rightThrust = hasRCS && rightOut > 0.56 && r.fuel > 0;

      r.thrusters = { main: mainThrust, left: leftThrust, right: rightThrust };

      // Gravity + subtle exoplanet wind
      const gravity = 0.038;
      r.vy += gravity;
      r.vx += windCurrent * 0.18;

      if (mainThrust) {
        const power = hasMicroThrottle ? 0.055 + mainOut * 0.042 : 0.088;
        r.vy -= Math.cos(r.angle) * power;
        r.vx += Math.sin(r.angle) * power;
        r.fuel = Math.max(0, r.fuel - 0.18);

        if (Math.random() < 0.7) {
          r.sparks.push({
            x: r.x - Math.sin(r.angle) * 11,
            y: r.y + Math.cos(r.angle) * 11,
            vx: -Math.sin(r.angle) * 2.2 + (Math.random() - 0.5) * 0.8,
            vy: Math.cos(r.angle) * 2.2 + Math.random() * 1.1,
            life: 12,
            color: "#f59e0b",
          });
        }
      }

      if (leftThrust) {
        r.angVel += 0.0042;
        r.fuel = Math.max(0, r.fuel - 0.06);
      }
      if (rightThrust) {
        r.angVel -= 0.0042;
        r.fuel = Math.max(0, r.fuel - 0.06);
      }

      // Passive gyro damping (gentle stabilization)
      r.angVel *= 0.965;
      r.vx *= 0.992;

      r.x += r.vx;
      r.y += r.vy;
      r.angle += r.angVel;

      // Wrap or clamp horizontally within screen
      if (r.x < 18) {
        r.x = 18;
        r.vx *= -0.3;
      } else if (r.x > W - 18) {
        r.x = W - 18;
        r.vx *= -0.3;
      }

      // Out of upper bounds or timeout
      if (r.y < 8 || r.ticks > 900) {
        r.alive = false;
        r.crashed = true;
        r.fitness = Math.max(1, r.fitness - 40);
        continue;
      }

      // Ground contact check
      const ground = getTerrainAt(r.x);
      if (r.y + 12 >= ground.y) {
        r.y = ground.y - 12;
        r.alive = false;

        // Sloped terrain is ALWAYS landable if vertical speed is soft & legs/hull match slope
        const maxSafeVy = hasArticulatedLegs ? 1.85 : 1.45;
        const slopeMismatch = Math.abs(r.angle - ground.slope);
        const maxMismatch = hasArticulatedLegs ? 0.65 : 0.42;

        const softEnough = r.vy <= maxSafeVy;
        const alignedEnough = slopeMismatch <= maxMismatch;

        if (softEnough && alignedEnough) {
          r.landed = true;
          r.legAdaptAngle = ground.slope;
          const speedBonus = (maxSafeVy - r.vy) * 140;
          const fuelBonus = r.fuel * 1.2;
          r.fitness = Math.round(500 + speedBonus + fuelBonus);
          handleSuccessfulLanding();
        } else {
          r.crashed = true;
          const closeness = Math.max(0, 260 - r.vy * 65 - slopeMismatch * 90);
          r.fitness = Math.round(closeness + (hasSoftFitness ? 35 : 0));
          for (let k = 0; k < 16; k++) {
            r.sparks.push({
              x: r.x,
              y: r.y,
              vx: (Math.random() - 0.5) * 4.5,
              vy: -Math.random() * 3.8,
              life: 24,
              color: "#ef4444",
            });
          }
        }
      } else {
        // Continuous shaping score while descending
        const distScore = Math.max(0, 180 - Math.abs(ground.y - r.y) * 0.45);
        const uprightBonus = hasSoftFitness ? Math.max(0, 45 - Math.abs(r.angle) * 50) : 0;
        r.fitness = Math.round(distScore + uprightBonus);
      }
    }

    // Track best active rover for live neural graph
    const sorted = [...rovers].sort((a, b) => b.fitness - a.fitness);
    if (sorted[0]?.lastNet) {
      bestActivationSnapshot = sorted[0].lastNet;
    }

    document.getElementById("hud-alive").textContent = `${activeCount} / ${ROVER_COUNT}`;
    document.getElementById("hud-wind").textContent = `${windCurrent >= 0 ? "+" : ""}${(
      windCurrent * 100
    ).toFixed(1)} m/s`;

    // End of generation -> evolve next 5 rovers
    if (activeCount === 0) {
      const winner = sorted[0];
      if (winner && winner.fitness >= state.bestFitness) {
        state.bestFitness = winner.fitness;
        state.bestGenome = winner.genome;
      } else if (winner && !state.bestGenome) {
        state.bestGenome = winner.genome;
      }
      state.generation += 1;
      saveState();
      updateHUD();
      spawnGeneration();
    }
  }

  function handleSuccessfulLanding() {
    state.successfulLandings += 1;
    if (!state.act2Unlocked) {
      state.act2Unlocked = true;
      const toast = document.getElementById("mission-toast");
      toast.classList.remove("hidden");
      setTimeout(() => toast.classList.add("hidden"), 4500);
    }
    saveState();
    updateHUD();
    renderTabs();
  }

  // --- RENDER ARENA ---
  function renderArena() {
    simCtx.clearRect(0, 0, W, H);

    // Subtle elevation grid lines
    simCtx.strokeStyle = "rgba(60, 78, 100, 0.18)";
    simCtx.lineWidth = 1;
    for (let y = 60; y < H; y += 60) {
      simCtx.beginPath();
      simCtx.moveTo(0, y);
      simCtx.lineTo(W, y);
      simCtx.stroke();
    }

    // Wind dust particles
    simCtx.fillStyle = "rgba(245, 158, 11, 0.35)";
    for (const p of dustParticles) {
      p.x += windCurrent * 28 * p.speed + 0.25;
      if (p.x > W) p.x = 0;
      if (p.x < 0) p.x = W;
      simCtx.fillRect(p.x, p.y, p.size * 2, p.size);
    }

    // Exoplanet terrain polygon
    simCtx.beginPath();
    simCtx.moveTo(0, H);
    for (const pt of terrainPoints) {
      simCtx.lineTo(pt.x, pt.y);
    }
    simCtx.lineTo(W, H);
    simCtx.closePath();

    const grad = simCtx.createLinearGradient(0, H - 140, 0, H);
    grad.addColorStop(0, "#2b2118");
    grad.addColorStop(1, "#13100d");
    simCtx.fillStyle = grad;
    simCtx.fill();

    // Crisp terrain ridge line
    simCtx.beginPath();
    terrainPoints.forEach((pt, idx) => {
      if (idx === 0) simCtx.moveTo(pt.x, pt.y);
      else simCtx.lineTo(pt.x, pt.y);
    });
    simCtx.strokeStyle = "#d97706";
    simCtx.lineWidth = 2;
    simCtx.stroke();

    // Draw 5 Rovers
    for (const r of rovers) {
      // Sparks
      for (const s of r.sparks) {
        simCtx.fillStyle = s.color;
        simCtx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
      }

      if (r.crashed) continue;

      simCtx.save();
      simCtx.translate(r.x, r.y);

      // Articulated landing legs (adapt to ground angle upon touchdown)
      const legAngle = r.landed ? r.legAdaptAngle : r.angle;
      simCtx.save();
      simCtx.rotate(legAngle);
      simCtx.strokeStyle = r.landed ? "#10b981" : "#94a3b8";
      simCtx.lineWidth = 2;
      simCtx.beginPath();
      simCtx.moveTo(-7, 5);
      simCtx.lineTo(-12, 12);
      simCtx.moveTo(7, 5);
      simCtx.lineTo(12, 12);
      simCtx.stroke();
      simCtx.restore();

      // Rover hull
      simCtx.rotate(r.angle);
      simCtx.fillStyle = r.landed ? "#10b981" : r.id === 0 ? "#22d3ee" : "#e2e8f0";
      simCtx.fillRect(-8, -6, 16, 11);

      // Sensor dome
      simCtx.fillStyle = "#0b0e12";
      simCtx.fillRect(-4, -3, 8, 4);

      // Thruster flame
      if (r.thrusters.main && r.alive) {
        simCtx.fillStyle = "#f59e0b";
        simCtx.beginPath();
        simCtx.moveTo(-4, 6);
        simCtx.lineTo(4, 6);
        simCtx.lineTo(0, 14 + Math.random() * 6);
        simCtx.closePath();
        simCtx.fill();
      }

      simCtx.restore();

      // Rover status badge above hull
      simCtx.font = "10px monospace";
      simCtx.textAlign = "center";
      simCtx.fillStyle = r.landed ? "#10b981" : "#8b9bb0";
      simCtx.fillText(r.landed ? "SAFE" : `R${r.id + 1}`, r.x, r.y - 15);
    }
  }

  // --- RENDER LIVE NEURAL NETWORK ---
  function renderNetwork() {
    const nw = netCanvas.width;
    const nh = netCanvas.height;
    netCtx.clearRect(0, 0, nw, nh);

    const genome = state.bestGenome || rovers[0]?.genome;
    if (!genome) return;

    const snap = bestActivationSnapshot;
    const inCount = genome.inSize;
    const hidCount = genome.hiddenSize;
    const outCount = genome.outSize;

    const colX = [170, nw * 0.5, nw - 170];
    const getPositions = (count) =>
      Array.from({ length: count }, (_, i) => ({
        y: (nh / (count + 1)) * (i + 1),
      }));

    const inNodes = getPositions(inCount);
    const hidNodes = getPositions(hidCount);
    const outNodes = getPositions(outCount);

    // Input -> Hidden weights
    for (let h = 0; h < hidCount; h++) {
      for (let i = 0; i < inCount; i++) {
        const w = genome.w1[h][i];
        netCtx.strokeStyle =
          w >= 0 ? `rgba(34, 211, 238, ${Math.min(0.85, Math.abs(w) * 0.65)})` : `rgba(239, 68, 68, ${Math.min(0.85, Math.abs(w) * 0.65)})`;
        netCtx.lineWidth = Math.max(1, Math.min(3.5, Math.abs(w) * 2.2));
        netCtx.beginPath();
        netCtx.moveTo(colX[0], inNodes[i].y);
        netCtx.lineTo(colX[1], hidNodes[h].y);
        netCtx.stroke();
      }
    }

    // Hidden -> Output weights
    for (let o = 0; o < outCount; o++) {
      for (let h = 0; h < hidCount; h++) {
        const w = genome.w2[o][h];
        netCtx.strokeStyle =
          w >= 0 ? `rgba(16, 185, 129, ${Math.min(0.9, Math.abs(w) * 0.7)})` : `rgba(239, 68, 68, ${Math.min(0.9, Math.abs(w) * 0.7)})`;
        netCtx.lineWidth = Math.max(1, Math.min(3.5, Math.abs(w) * 2.2));
        netCtx.beginPath();
        netCtx.moveTo(colX[1], hidNodes[h].y);
        netCtx.lineTo(colX[2], outNodes[o].y);
        netCtx.stroke();
      }
    }

    // Input labels & nodes
    const inputLabels = [];
    for (const sId of state.equippedSensors) {
      const short = SENSORS[sId]?.short || sId;
      inputLabels.push(`${short}.A`, `${short}.B`);
    }

    netCtx.font = "11px monospace";
    inNodes.forEach((pos, idx) => {
      const val = snap?.inputs?.[idx] ?? 0;
      netCtx.fillStyle = "#11161d";
      netCtx.strokeStyle = "#22d3ee";
      netCtx.lineWidth = 2;
      netCtx.beginPath();
      netCtx.arc(colX[0], pos.y, 9, 0, Math.PI * 2);
      netCtx.fill();
      netCtx.stroke();

      netCtx.fillStyle = "#8b9bb0";
      netCtx.textAlign = "right";
      netCtx.fillText(`${inputLabels[idx] || "IN"} (${val.toFixed(2)})`, colX[0] - 16, pos.y + 4);
    });

    // Hidden nodes
    hidNodes.forEach((pos, idx) => {
      const act = snap?.hidden?.[idx] ?? 0;
      netCtx.fillStyle = act > 0 ? "rgba(34, 211, 238, 0.35)" : "#11161d";
      netCtx.strokeStyle = "#e6edf5";
      netCtx.lineWidth = 2;
      netCtx.beginPath();
      netCtx.arc(colX[1], pos.y, 11, 0, Math.PI * 2);
      netCtx.fill();
      netCtx.stroke();
    });

    // Output nodes
    const outLabels = ["MAIN THRUST", "RCS LEFT", "RCS RIGHT"];
    outNodes.forEach((pos, idx) => {
      const act = snap?.outputs?.[idx] ?? 0;
      const firing = act > 0.52;
      netCtx.fillStyle = firing ? "#f59e0b" : "#11161d";
      netCtx.strokeStyle = firing ? "#f59e0b" : "#556477";
      netCtx.lineWidth = 2;
      netCtx.beginPath();
      netCtx.arc(colX[2], pos.y, 11, 0, Math.PI * 2);
      netCtx.fill();
      netCtx.stroke();

      netCtx.fillStyle = firing ? "#f59e0b" : "#8b9bb0";
      netCtx.textAlign = "left";
      netCtx.fillText(`${outLabels[idx]} [${(act * 100).toFixed(0)}%]`, colX[2] + 18, pos.y + 4);
    });

    document.getElementById(
      "net-summary"
    ).textContent = `${inCount} INPUTS → ${hidCount} HIDDEN → ${outCount} THRUSTERS`;
  }

  // --- UI RENDERING: TECH TREE, SENSOR BAY & TOKEN ---
  function renderTechTree() {
    const container = document.getElementById("tech-columns");
    container.innerHTML = "";

    for (const col of TECH_COLUMNS) {
      const colEl = document.createElement("div");
      colEl.className = "tech-col";

      const titleEl = document.createElement("div");
      titleEl.className = "col-title";
      titleEl.textContent = col.title;
      colEl.appendChild(titleEl);

      col.nodes.forEach((node, index) => {
        const isUnlocked = state.unlockedNodes.includes(node.id);
        const prevNode = index > 0 ? col.nodes[index - 1] : null;
        const prevUnlocked = !prevNode || state.unlockedNodes.includes(prevNode.id);
        const isAvailable = !isUnlocked && prevUnlocked;

        const card = document.createElement("div");
        card.className = "node-card";
        if (node.act2Preview) card.classList.add("act2-node");

        if (isUnlocked) {
          card.classList.add("unlocked");
        } else if (isAvailable) {
          card.classList.add("available");
          if (state.tokenAvailable) card.classList.add("can-afford");
        } else {
          card.classList.add("locked");
        }

        const statusText = isUnlocked
          ? "ACTIVE"
          : isAvailable
          ? state.tokenAvailable
            ? "UPGRADE"
            : `${Math.ceil(state.cooldownRemaining)}s`
          : `TIER ${node.tier}`;

        card.innerHTML = `
          <div class="node-tag">
            <span>T${node.tier}</span>
            <span>${statusText}</span>
          </div>
          <div class="node-name">${node.name}</div>
          <div class="node-desc">${node.desc}</div>
        `;

        if (isAvailable && state.tokenAvailable) {
          card.addEventListener("click", () => purchaseNode(node));
        }

        colEl.appendChild(card);
      });

      container.appendChild(colEl);
    }
  }

  function renderSensorBay() {
    const maxSlots = getMaxSensorSlots();
    document.getElementById("slot-count").textContent = `${state.equippedSensors.length}/${maxSlots}`;

    const slotsEl = document.getElementById("equipped-slots");
    slotsEl.innerHTML = "";

    for (let i = 0; i < maxSlots; i++) {
      const sId = state.equippedSensors[i];
      const chip = document.createElement("button");
      if (sId) {
        chip.className = "slot-chip";
        chip.textContent = `SLOT ${i + 1}: ${SENSORS[sId].label}`;
        chip.title = "Click to unequip sensor";
        chip.addEventListener("click", () => toggleSensor(sId));
      } else {
        chip.className = "slot-chip empty";
        chip.textContent = `SLOT ${i + 1}: EMPTY`;
      }
      slotsEl.appendChild(chip);
    }

    const poolEl = document.getElementById("sensor-pool");
    poolEl.innerHTML = "";

    Object.values(SENSORS).forEach((sensor) => {
      if (!isSensorUnlocked(sensor.id)) return;
      const isEquipped = state.equippedSensors.includes(sensor.id);
      const btn = document.createElement("button");
      btn.className = `pool-chip ${isEquipped ? "equipped" : ""}`;
      btn.textContent = `${isEquipped ? "✓ " : "+ "}${sensor.label}`;
      btn.title = sensor.desc;
      btn.addEventListener("click", () => toggleSensor(sensor.id));
      poolEl.appendChild(btn);
    });
  }

  function toggleSensor(sensorId) {
    const idx = state.equippedSensors.indexOf(sensorId);
    if (idx !== -1) {
      if (state.equippedSensors.length <= 1) return; // Keep at least 1 input active
      state.equippedSensors.splice(idx, 1);
    } else {
      const maxSlots = getMaxSensorSlots();
      if (state.equippedSensors.length >= maxSlots) {
        // Swap oldest sensor slot seamlessly
        state.equippedSensors.shift();
      }
      state.equippedSensors.push(sensorId);
    }
    saveState();
    renderSensorBay();
    spawnGeneration();
  }

  function purchaseNode(node) {
    if (!state.tokenAvailable || state.unlockedNodes.includes(node.id)) return;

    state.unlockedNodes.push(node.id);
    state.tokenAvailable = false;
    state.cooldownRemaining = COOLDOWN_SECONDS;

    // Auto-equip newly unlocked sensor if a free slot is open
    if (node.unlocksSensor && state.equippedSensors.length < getMaxSensorSlots()) {
      state.equippedSensors.push(node.unlocksSensor);
    }

    saveState();
    updateTokenUI();
    renderSensorBay();
    renderTechTree();
    spawnGeneration();
  }

  function updateTokenUI() {
    const pill = document.getElementById("token-status");
    const label = document.getElementById("token-label");

    if (state.tokenAvailable) {
      pill.classList.add("ready");
      label.textContent = "UPGRADE";
    } else {
      pill.classList.remove("ready");
      label.textContent = `${Math.ceil(state.cooldownRemaining)} sec`;
    }
  }

  function updateHUD() {
    document.getElementById("hud-gen").textContent = String(state.generation).padStart(3, "0");
    document.getElementById("hud-best").textContent = state.bestFitness;
    document.getElementById("hud-landings").textContent = state.successfulLandings;
  }

  function renderTabs() {
    const tab1 = document.getElementById("tab-act1");
    const tab2 = document.getElementById("tab-act2");
    const tab2Label = document.getElementById("tab-act2-label");
    const view1 = document.getElementById("view-act1");
    const view2 = document.getElementById("view-act2");

    if (state.act2Unlocked) {
      tab2.disabled = false;
      tab2.classList.remove("locked");
      tab2Label.textContent = "RESOURCE BASIN";
      if (activeTab === "act1") {
        tab2.classList.add("unlocked-pulse");
      } else {
        tab2.classList.remove("unlocked-pulse");
      }
    }

    tab1.classList.toggle("active", activeTab === "act1");
    tab2.classList.toggle("active", activeTab === "act2");
    view1.classList.toggle("hidden", activeTab !== "act1");
    view2.classList.toggle("hidden", activeTab !== "act2");
  }

  // --- EVENT LISTENERS ---
  document.getElementById("tab-act1").addEventListener("click", () => {
    activeTab = "act1";
    renderTabs();
  });

  document.getElementById("tab-act2").addEventListener("click", () => {
    if (!state.act2Unlocked) return;
    activeTab = "act2";
    renderTabs();
  });

  document.getElementById("back-to-act1").addEventListener("click", () => {
    activeTab = "act1";
    renderTabs();
  });

  document.querySelectorAll(".speed-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".speed-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      simSpeed = Number(btn.dataset.speed) || 1;
    });
  });

  document.getElementById("reset-save-btn").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    state = defaultState();
    activeTab = "act1";
    generateTerrain();
    updateTokenUI();
    updateHUD();
    renderSensorBay();
    renderTechTree();
    renderTabs();
    spawnGeneration();
  });

  // --- COOLDOWN TIMER (15s SINGLE BUFFER, NO OFFLINE ACCUMULATION) ---
  let lastFrameTime = performance.now();
  let lastRenderedSecond = -1;

  function tickCooldown(dtSeconds) {
    if (state.tokenAvailable) return;
    state.cooldownRemaining -= dtSeconds;
    if (state.cooldownRemaining <= 0) {
      state.cooldownRemaining = 0;
      state.tokenAvailable = true;
      saveState();
      updateTokenUI();
      renderTechTree();
      return;
    }

    const wholeSec = Math.ceil(state.cooldownRemaining);
    if (wholeSec !== lastRenderedSecond) {
      lastRenderedSecond = wholeSec;
      updateTokenUI();
      renderTechTree();
    }
  }

  // --- MAIN LOOP ---
  function loop(now) {
    const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    tickCooldown(dt);

    if (activeTab === "act1") {
      for (let s = 0; s < simSpeed; s++) {
        stepSimulation();
      }
      renderArena();
      renderNetwork();
    }

    requestAnimationFrame(loop);
  }

  // --- INIT ---
  generateTerrain();
  initDust();
  updateTokenUI();
  updateHUD();
  renderSensorBay();
  renderTechTree();
  renderTabs();
  spawnGeneration();
  requestAnimationFrame(loop);
})();

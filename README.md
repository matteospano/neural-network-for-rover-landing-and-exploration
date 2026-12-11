# Rover Evolution

### Neuro-evolutionary control for rover descent and basin exploration

Rover Evolution is an interactive simulation and neuro-evolution workbench built with **vanilla JavaScript** and **HTML5 Canvas**. Each mission act pairs a physics environment with a configurable feed-forward neural controller. Rovers learn through repeated trials: the best controller is retained, and its peers explore mutated variants.

The project brings together browser-based simulation, neural-network mechanics, evolutionary search, persistent state, and hands-on playtesting in one approachable system.

---

## At a glance

| | |
| --- | --- |
| **Platform** | Browser, HTML5 Canvas, vanilla JavaScript |
| **Controller** | Configurable feed-forward neural network |
| **Learning method** | Elitist neuro-evolution with stochastic weight mutation |
| **Mission structure** | Three independent acts with separate controllers and fitness records |
| **Persistence** | Best controller and score saved in `localStorage` |
| **Control interface** | Up to six routed sensor inputs and three output actuators |

## Contents

- [Mission objectives](#mission-objectives)
- [How the controller works](#how-the-controller-works)
- [Neuro-evolution loop](#neuro-evolution-loop)
- [Playtest results](#playtest-results)
- [What the results suggest](#what-the-results-suggest)
- [Engineering notes](#engineering-notes)

---

## Mission objectives

| Act | Environment and objective | Reported milestone |
| --- | --- | --- |
| **Phase 1 — Exoplanet Descent** | Control a descent and achieve safe, repeatable landings. | 5/5 landings; sustained run to 100 landings |
| **Phase 2 — Resource Basin** | Traverse the basin, avoid pits, and gather resources. | 10 resources is the target; a playtest averaged 7.2 gathers per rover |
| **Phase 3 — Earth Return** | Manage a more demanding return descent and achieve perfect landings. | 5/5 perfect landings |

Each act has its own controller, best-fitness record, and evolution progression.

## How the controller works

The controller accepts selected telemetry through up to six input slots. Each slot can be routed to a sensor; changing a slot's assignment reinitializes the corresponding input column in the first-layer weight matrix. This avoids carrying weights learned for a different sensor into the new connection. Topology upgrades, by contrast, preserve overlapping weights when the network shape changes.

Hidden layers use `tanh` activations, and the three output actuators use sigmoid activations to produce values in `[0, 1]`:

$$
\mathbf{h}^{(1)} = \tanh\!\left(\mathbf{W}^{(1)}\mathbf{x} + \mathbf{b}^{(1)}\right),
\qquad
\mathbf{h}^{(\ell)} = \tanh\!\left(\mathbf{W}^{(\ell)}\mathbf{h}^{(\ell-1)} + \mathbf{b}^{(\ell)}\right)
$$

$$
\mathbf{y} = \sigma\!\left(\mathbf{W}^{(\mathrm{out})}\mathbf{h}^{(L)} + \mathbf{b}^{(\mathrm{out})}\right),
\qquad
\sigma(z) = \frac{1}{1 + e^{-z}}
$$

Here, `x` is the routed sensor vector, `h` is the hidden representation, and `y` is the actuator output. A common playtest topology was `6–4–4` hidden units; sensor routing and network topology can also be varied during experimentation.

## Neuro-evolution loop

A generation contains `N ∈ {1, 3, 5}` rover trials. The first rover receives an unmodified clone of the act's elite controller. The remaining rovers receive mutated copies:

$$
\boldsymbol{\theta}^{(g)}_0 = \boldsymbol{\theta}^{\star},
\qquad
\boldsymbol{\theta}^{(g)}_i = \boldsymbol{\theta}^{\star} + \boldsymbol{\epsilon}_i \quad (i \geq 1)
$$

$$
\epsilon_{i,k} =
\begin{cases}
\mathcal{U}(-\alpha, \alpha), & \text{with probability } p_m \\
0, & \text{otherwise}
\end{cases}
$$

At the end of a generation, the strongest rover replaces the stored elite when its score equals or exceeds the current best. The updated elite and score are persisted before the generation counter advances.

**In short:** evaluate → keep the elite → mutate peers → repeat.

## Playtest results

These are recorded playtest runs, not controlled statistical benchmarks. Scores are phase-specific; compare them within the same phase rather than across different objectives.

### Phase 1 — Exoplanet Descent

#### Landing milestone: 5/5

| Generation | Rovers / generation | Sensor configuration | Hidden topology | Best score | Playtest note |
| ---: | ---: | --- | --- | ---: | --- |
| 75 | 5 | All available sensors (6) | `6–4–4` | 976 | Casual progression |
| 24 | 5 | All available sensors (6) | `6–4–4` | 902 | Speed run |
| 27 | 5 | Slope angle, velocity | `6–4–4` | 932 | Pruned inputs; no wind-control or gyro telemetry |
| 41 | 3 | Tilt angle, vertical velocity, gyro rate | Compact configuration (2) | 864 | Attitude damping was sufficient in this run |
| 58 | 5 | Drift, tilt angle, wind speed | `6–4–4` | 919 | Crosswind compensation without vertical-speed input |

#### Sustained reliability: 100 landings

| Generation | Rovers / generation | Sensor configuration | Hidden topology | Best score | Playtest note |
| ---: | ---: | --- | --- | ---: | --- |
| 98 | 5 | All available sensors (6) | `6–4–4` | 973 | Speed run |
| 131 | 5 | Slope angle, velocity | `6–4–4` | 977 | Pruned inputs; no wind-control or gyro telemetry |
| 114 | 5 | Tilt angle, drift, slope angle | `6–4–4` | 961 | Repeatability across surface inclinations |
| 162 | 3 | All available sensors (6) | `6–4–4` | 948 | Smaller population; slightly higher variance observed |

**Observation:** Both full telemetry and smaller sensor subsets produced strong runs. This suggests that, for these playtests, carefully chosen inputs could compete with the full sensor set.

### Phase 2 — Resource Basin

The target is **10/10 resources**. The table reports average gathers and best score from the recorded runs; the 10-resource target should not be read as an outcome for every run.

| Generation | Rovers / generation | Sensor configuration | Hidden topology | Average gathers | Best score | Playtest note |
| ---: | ---: | --- | --- | ---: | ---: | --- |
| 2 | 5 | All available sensors (6) | `6–4–4` | 5.0 | 2137 | Speed run |
| 7 | 5 | All available sensors (6) | `6–4–4` | 7.2 | 2206 | Average gathers exceeded 7 |
| 5 | 5 | X position, pit proximity, cargo load | `6–4–4` | 6.1 | 2084 | Small navigation input set |
| 9 | 3 | Pit proximity, wall proximity, wheel speed | Compact configuration (2) | 4.4 | 1890 | Pit losses occurred at higher speed |

**Observation:** In these runs, rovers learned to traverse and time hops over pits quickly. Straight-line traversal carried relatively little penalty compared with falling into a pit, so the resource objective may benefit from stronger incentives for deliberate route planning.

### Phase 3 — Earth Return

#### Perfect landings milestone: 5/5

| Generation | Rovers / generation | Sensor configuration | Hidden topology | Best score | Touchdowns | Playtest note |
| ---: | ---: | --- | --- | ---: | ---: | --- |
| 145 | 5 | All available sensors (6) | `6–4–4` | 2022 | 21 | Casual progression across sea and ridge states |
| 193 | 5 | Altitude, sea current, terrain slope | `6–4–4` | 2098 | 10 | Pruned state representation |
| 353 | 5 | All available sensors (6) | `6–4–4` | 1980 | 9 | Score plateau near 188 for more than 100 generations before a breakout |
| 228 | 5 | Altitude, tilt angle, wind speed, sea current | `6–4–4` | 2145 | 14 | Stabilization in rough sea conditions |

**Observation:** This phase was more demanding than Phase 1. The playtest notes identify cargo retention, descent speed, and matching surface slope as important constraints. Long plateaus also showed how early policies can become stuck optimizing partial descent rewards before a successful touchdown emerges.

## What the results suggest

- **Sensor pruning is a useful experiment.** Several high-scoring runs used fewer than all six available inputs.
- **Population size is a trade-off.** Smaller populations were tested successfully, with some runs showing more variance.
- **Fitness design shapes behavior.** Phase 2's relatively low cost for straight traversal made resource gathering easier to learn than route efficiency.
- **Elitism protects progress, but does not prevent plateaus.** Retaining the best controller preserves gains; mutation still needs to discover improvements beyond a local optimum.
- **Objectives affect score meaning.** Each phase has a different task and reward context, so raw scores are not directly comparable between phases.

## Engineering notes

The project is a compact example of turning an interactive simulation into an experimentation loop: expose controller inputs and topology, run populations against a physics task, retain the best candidate, and persist the result for later play. The playtest tables document both successful configurations and behavior worth investigating, rather than presenting a single score as a universal measure of performance.

---

*Built as an exploration of browser-based simulation, neural control, and evolutionary optimization.*

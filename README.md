# Rover Evolution: Neuro-Evolutionary Control for Rover Descent and Exploration

Rover Evolution is an interactive simulation and neuro-evolution workbench built with **vanilla JavaScript** and **HTML5 Canvas**. Each mission act combines a physics-based environment with a configurable feed-forward neural controller. Rovers improve through repeated trials: the best-performing controller is retained, while mutated variants explore alternative control strategies.

The project brings together browser-based simulation, neural-network implementation, evolutionary optimization, persistent state management, and experimental evaluation in a single interactive environment.

![Full simulation example](<Full symulation example.png>)

## At a glance

| | |
| --- | --- |
| **Platform** | Browser, HTML5 Canvas, vanilla JavaScript |
| **Controller** | Configurable feed-forward neural network |
| **Learning method** | Elitist neuro-evolution with stochastic weight mutation |
| **Mission structure** | Three independent acts, each with its own controller and fitness record |
| **Persistence** | Best controller and score saved in `localStorage` |
| **Input interface** | Up to six configurable sensor inputs |
| **Output interface** | Three control actuators |
| **Network topology** | Configurable hidden-layer structure |

## Contents

- [Mission objectives](#mission-objectives)
- [Neural network architecture](#neural-network-architecture)
- [Neuro-evolution process](#neuro-evolution-process)
- [Playtest results](#playtest-results)
- [Experimental observations](#experimental-observations)
- [Engineering notes](#engineering-notes)

---

## Mission objectives

The simulation is divided into three independent mission phases, each introducing different environmental conditions and control requirements.

| Act | Environment and objective | Reported milestone |
| --- | --- | --- |
| **Phase 1 — Exoplanet Descent** | Control the descent and achieve safe, repeatable landings. | 5/5 landings; sustained progression to 100 landings |
| **Phase 2 — Resource Basin** | Navigate uneven terrain, avoid pits, and collect resources. | 10 resources target; average of 7.2 gathers per rover in the best recorded run |
| **Phase 3 — Earth Return** | Perform a more demanding return descent while satisfying stricter landing conditions. | 5/5 perfect landings |

Each phase maintains an independent controller, best-fitness record, and evolutionary progression. This allows different control strategies to emerge according to the requirements of each environment.

## Neural network architecture

Each rover is controlled by a configurable feed-forward neural network receiving environmental telemetry through up to six input slots.

Sensor routing allows individual inputs to be enabled, disabled, or reassigned. When a slot is connected to a different sensor, the corresponding column in the first-layer weight matrix is reinitialized. This prevents weights learned for a previous sensor from introducing unwanted bias into the new connection.

The network supports variable hidden-layer configurations. Structural upgrades preserve overlapping weights between network configurations, allowing previously acquired knowledge to survive topology changes wherever the existing connections remain compatible.

Hidden neurons use hyperbolic tangent activation, while output neurons use sigmoid activation to produce actuator values in the range `[0, 1]`.

For an input vector \(\mathbf{x}\), the forward propagation process is:

$$
\mathbf{h}^{(1)} =
\tanh\left(\mathbf{W}^{(1)}\mathbf{x}+\mathbf{b}^{(1)}\right)
$$

$$
\mathbf{h}^{(\ell)} =
\tanh\left(\mathbf{W}^{(\ell)}\mathbf{h}^{(\ell-1)}+\mathbf{b}^{(\ell)}\right)
$$

The final hidden representation is mapped to the actuator outputs:

$$
\mathbf{y} =
\sigma\left(\mathbf{W}^{(\mathrm{out})}\mathbf{h}^{(L)}
+\mathbf{b}^{(\mathrm{out})}\right),
\qquad
\sigma(z)=\frac{1}{1+e^{-z}}
$$

Here, \(\mathbf{x}\) represents the selected sensor values, \(\mathbf{h}\) the hidden representations, and \(\mathbf{y}\) the resulting actuator commands.

A frequently tested configuration uses a `6–4–4` hidden topology, with six, four, and four neurons across the hidden layers. Sensor selection and network structure can be varied independently to investigate the effect of input complexity and model capacity on rover behavior.

## Neuro-evolution process

Learning is implemented through an elitist evolutionary strategy rather than gradient-based backpropagation.

Each generation evaluates a population of \(N \in \{1,3,5\}\) rovers. The first rover receives an unmodified clone of the best controller discovered so far. The remaining candidates inherit the same parameters with stochastic perturbations.

For generation \(g\):

$$
\boldsymbol{\theta}^{(g)}_0=\boldsymbol{\theta}^{\star},
\qquad
\boldsymbol{\theta}^{(g)}_i=
\boldsymbol{\theta}^{\star}+\boldsymbol{\epsilon}_i
\quad (i\geq 1)
$$

Each mutation independently perturbs individual weights with probability \(p_m\):

$$
\epsilon_{i,k}=
\begin{cases}
\mathcal{U}(-\alpha,\alpha), & \text{with probability }p_m\\
0, & \text{otherwise}
\end{cases}
$$

where \(\alpha\) controls the mutation range and \(p_m\) determines the mutation probability.

At the end of a generation, the strongest candidate is compared against the stored elite. If its fitness equals or exceeds the current best score, its weights replace the previous elite.

The updated controller and fitness record are persisted in `localStorage` before the generation counter advances.

**Evolutionary cycle:**

`Evaluate → Select elite → Clone → Mutate → Repeat`

This approach preserves previously discovered solutions while continuously exploring alternative parameter configurations.

## Playtest results

The following tables document recorded playtest sessions. Generation counts represent the point at which the specified milestone was achieved. These are experimental observations rather than controlled statistical benchmarks; scores are phase-specific and should be compared only within the same objective.

### Phase 1 — Exoplanet Descent

![Act 1 - Desert ridge](<Act 1 - Desert ridge.png>)
#### Landing milestone: 5/5

| Generation | Rovers / generation | Sensor configuration | Hidden topology | Best score | Playtest note |
| ---: | ---: | --- | --- | ---: | --- |
| 75 | 5 | All available sensors (6) | `6–4–4` | 976 | Casual progression |
| 24 | 5 | All available sensors (6) | `6–4–4` | 902 | Speed run |
| 27 | 5 | Slope angle, velocity | `6–4–4` | 932 | Pruned inputs; no wind-control or gyro telemetry |
| 249 | 3 | Tilt angle, V-velocity, Gyro rate | `2` | 864 | Minimal hidden capacity; attitude damping sufficient on mild gusts |
| 128 | 5 | Drift, Tilt angle, Wind speed	| `6–4` |	919 |	Crosswind compensation without vertical speed channel |

#### Sustained reliability: 100 landings

| Generation | Rovers / generation | Sensor configuration | Hidden topology | Best score | Playtest note |
| ---: | ---: | --- | --- | ---: | --- |
| 98 | 5 | All available sensors (6) | `6–4–4` | 973 | Speed run |
| 131 | 5 | Slope angle, velocity | `6–4–4` | 977 | Pruned inputs; no wind-control or gyro telemetry |
| 114 | 5 | Tilt angle, Drift, Slope angle | `6–4–4` | 961 | High repeatability across varying surface inclinations |
| 162 | 3 | All available sensors (6) | `6–4` |	948	| Smaller population reaches aim with slightly higher variance |

**Observation:** Both full telemetry and reduced sensor configurations produced strong results. In these experiments, a carefully selected subset of inputs was sufficient to achieve performance comparable to the complete sensor configuration.

### Phase 2 — Resource Basin

The objective is to collect 10 resources while navigating the terrain and avoiding pits.

![Act 2 - Resource basin](<Act 2 - Resource basin.png>)

| Generation | Rovers / generation | Sensor configuration | Hidden topology | Average gathers | Best score | Playtest note |
| ---: | ---: | --- | --- | ---: | ---: | --- |
| 2 | 5 | All available sensors (6) | `6–4–4` | 5.0 | 2137 | Speed run |
| 7 | 5 | All available sensors (6) | `6–4–4` | 7.2 | 2206 | Average gathers exceeded 7 |
| 5 | 5 |	Pos-X, Pit prox, Cargo load	| `6–4–4` |	6.1 |	2084 |	Minimal navigation inputs; effective trench avoidance|
| 15 | 3 |	Pit prox, Wall prox, Wheel speed	| `2` |	4.4 |	1890 | Compact network; occasional pit losses on higher speed|

**Observation:** The rovers learned to traverse the environment and time jumps over pits relatively quickly. Straight-line traversal carried little penalty compared with falling into a pit, making resource collection easier to optimize than route efficiency.

This suggests that the fitness function could benefit from additional incentives for deliberate navigation and efficient resource collection.

### Phase 3 — Earth Return

![Act 3 - Rough sea](<Act 3 - Rough sea.png>)

#### Perfect landing milestone: 5/5

| Generation | Rovers / generation | Sensor configuration | Hidden topology | Best score | Touchdowns | Playtest note |
| ---: | ---: | --- | --- | ---: | ---: | --- |
| 145 | 5 | All available sensors (6) | `6–4–4` | 2022 | 21 | Casual progression across sea and ridge states |
| 193 | 5 | Altitude, sea current, terrain slope | `6–4–4` | 2098 | 10 | Pruned sensor configuration |
| 353 | 5 | All available sensors (6) | `6–4–4` | 1980 | 9 | Score plateau near 188 for more than 100 generations before improvement |
| 228	| 5 |	Altitude, Tilt angle, Wind speed, Sea current	| `6–4–4` |	2145	| 14	| Full four-layer topology; strong stabilization in rough sea conditions|

**Observation:** Phase 3 proved more demanding than the initial descent task. Cargo retention, descent velocity, and terrain alignment introduced additional constraints to the landing process.

One particularly interesting run experienced an extended fitness plateau before eventually discovering a better solution. This illustrates a limitation of mutation-based optimization: elite retention preserves progress, but does not guarantee continuous improvement or prevent convergence around suboptimal strategies.

## Experimental observations

The recorded sessions highlight several aspects of the evolutionary approach:

- **Sensor selection matters.** Reduced input configurations achieved competitive scores, suggesting that additional telemetry does not necessarily translate into better control.
- **Population size affects exploration.** Populations of different sizes are supported, allowing the trade-off between computational effort and candidate diversity to be investigated.
- **Fitness design shapes behavior.** Phase 2 demonstrated how relatively inexpensive failure penalties can encourage shortcuts rather than efficient navigation.
- **Elitism preserves progress.** Retaining the best controller prevents previously discovered solutions from being lost during subsequent generations.
- **Mutation can produce plateaus.** Long periods without improvement highlight the stochastic nature of the search and the possibility of becoming temporarily trapped around a local optimum.
- **Objectives require separate evaluation.** Raw fitness scores are not directly comparable between phases because each environment rewards different behaviors.

## Engineering notes

Rover Evolution is designed as an interactive experimentation environment rather than a fixed simulation with a predefined solution.

The separation between mission environments, sensor routing, neural-network topology, and evolutionary state makes it possible to investigate different controller configurations without rebuilding the underlying simulation.

The implementation also addresses continuity between experiments through persistent elite controllers and fitness records. This allows evolutionary sessions to resume from previously discovered solutions instead of restarting the optimization process from scratch.

The playtest results document both successful configurations and behavioral limitations, providing a basis for further investigation into sensor selection, network capacity, mutation strategies, and fitness-function design.

---

*An exploration of browser-based physics simulation, neural control, and evolutionary optimization.*

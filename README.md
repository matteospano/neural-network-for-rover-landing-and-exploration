# Rover Evolution: Neuro-Evolutionary Control for Rover Descent and Basin Exploration

An interactive simulation and neuro-evolution workbench built in vanilla HTML5 Canvas and JavaScript. Each mission act pairs a physics environment with a configurable feed-forward neural controller that evolves across generations via elitist weight retention and stochastic mutation.

playtest results:
phase 1 Landings 5/5

Gen 075, Rovers per gen: 5,Sensors: all, Hidden layers: 6 | 4 | 4, Best score: 976, note: casual player
Gen 024, Rovers per gen: 5,Sensors: all, Hidden layers: 6 | 4 | 4, Best score: 902, note: speed run
Gen 027, Rovers per gen: 5,Sensors: slope angle and velocity, Hidden layers: 6 | 4 | 4, Best score: 932, note: pruning, no wind control or gyro

phase 1 Landings 100

Gen 098, Rovers per gen: 5,Sensors: all, Hidden layers: 6 | 4 | 4, Best score: 973, note: speed run
Gen 131, Rovers per gen: 5,Sensors: slope angle and velocity, Hidden layers: 6 | 4 | 4, Best score: 977, note: pruning, no wind control or gyro

Considerations: well balanced phase, good margin for good solutions with few inputs (pruning).

phase 2 Resource gathered 10/10
Gen 002, Rovers per gen: 5,Sensors: all, Hidden layers: 6 | 4 | 4, Avg gathers: 5.0 res, Best score: 2137, note: speed run

Considerations: phase too easy, the rovers get quite no penalization for running straight. they learn quite fast how and when to jump.

phase 2 Resource gathered 10/10 Avg gathers>7

Gen 007, Rovers per gen: 5,Sensors: all, Hidden layers: 6 | 4 | 4, Avg gathers: 7.2 res, Best score: 2206, note: speed run

phase 3 Perfect landings 5/5

Gen 145, Rovers per gen: 5, Sensors: all, Hidden layers: 6 | 4 | 4, Best score: 2022, Touchdowns: 21, note: casual player
Gen 193, Rovers per gen: 5, Sensors: altitude, sea current and terrain slope, Hidden layers: 6 | 4 | 4, Best score: 2098, Touchdowns: 10, note: pruning
Gen 353, Rovers per gen: 5, Sensors: all, Hidden layers: 6 | 4 | 4, Best score: 1980, Touchdowns: 9, note: bad weights best score stayed 188 for more than 100 generations

Considerations: harder than phase 1 but still quite well balanced.

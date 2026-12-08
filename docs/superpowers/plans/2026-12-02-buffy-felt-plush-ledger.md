# Buffy felt-plush — build ledger

## Performance

Probe: `npm run art:sheet -- --perf --seconds 10 --scale <n>`, hardware acceleration off. Each row is the median of 3 runs. The bar compares medianMs, p95Ms and CPU per frame (cpuPercent ÷ fps); raw cpuPercent counts only when both runs hold ≥ 55 fps.

| When | Scale | Cache | fps | medianMs | p95Ms | cpuPercent | CPU per frame | rendererMemoryMB |
|---|---|---|---|---|---|---|---|---|
| Baseline | 1 | off | 60.2 | 9.4 | 10 | 4.47 | 0.0743 | 152.15 |
| Baseline | 1.75 | off | 37.7 | 26.1 | 27.4 | 6.78 | 0.1798 | 156.3 |
| Baseline (single run) | 3.5 | off | 9.3 | 108.2 | 112.6 | 6.46 | 0.6946 | 191.15 |
| Old art, cached | 1 | on | 60.2 | 2.7 | 3.1 | 2 | 0.0332 | 106.13 |
| Old art, cached | 1.75 | on | 60.1 | 6.9 | 7.6 | 3.72 | 0.0619 | 131.28 |
| Old art, cached (single run) | 3.5 | on | 36.5 | 25.8 | 27.2 | 6.99 | 0.1915 | 215.2 |
| Felt base (Task 6), cached | 1 | on | 60 | 3.3 | 3.8 | 2.26 | 0.0377 | 128.47 |
| Felt base (Task 6), cached | 1.75 | on | 59.7 | 8.6 | 9.2 | 4.25 | 0.0712 | 177.4 |
| Felt base, cached | 1 | on | 60 | 3 | 3.5 | 2.11 | 0.0352 | 130.61 |
| Felt base, cached | 1.75 | on | 59.6 | 7.6 | 8.5 | 3.99 | 0.0669 | 178.63 |
| Felt base, cached | 3.5 | on | 29.8 | 30.9 | 33.1 | 6.88 | 0.2309 | 266.95 |
| Final (Task 14), cached | 1 | on | 60 | 3.1 | 3.5 | 2.12 | 0.0353 | 132.5 |
| Final (Task 14), cached | 1.75 | on | 59.6 | 7.7 | 8.5 | 4.05 | 0.068 | 179.42 |
| Final (Task 14), cached (single run) | 3.5 | on | 29.5 | 31.2 | 33.4 | 6.87 | 0.2329 | 269.84 |
| After the final review's fixes, cached | 1 | on | 60 | 3 | 3.5 | 2.1 | 0.035 | 126.63 |
| After the final review's fixes, cached | 1.75 | on | 59.7 | 7.7 | 8.6 | 4.05 | 0.0678 | 175.59 |

Scale 3.5 is about a 2× display at window scale 1.75. It is recorded for the high-DPI picture only; the bar gates scales 1 and 1.75.

Checkpoint 1 (Task 8): "Felt base, cached" is inside the bar at both gated scales.
- Scale 1: medianMs 3 ≤ 10.34, p95Ms 3.5 ≤ 11, CPU per frame 0.0352 ≤ 0.0817, and cpuPercent 2.11 ≤ 4.92 (both runs hold 60 fps, so raw CPU counts).
- Scale 1.75: medianMs 7.6 ≤ 28.71, p95Ms 8.5 ≤ 30.14, CPU per frame 0.0669 ≤ 0.1978. Raw cpuPercent doesn't count, since the baseline holds only 37.7 fps.
- Scale 3.5, not gated: 30.9 ms a frame against 25.8 for old art cached and 108.2 for the baseline. Renderer memory is 267 MB against 215 and 191.

Final (Task 14): "Final (Task 14), cached" is inside the bar at both gated scales.
- Scale 1: medianMs 3.1 ≤ 10.34, p95Ms 3.5 ≤ 11, CPU per frame 0.0353 ≤ 0.0817, and cpuPercent 2.12 ≤ 4.92 (all three runs hold 60 fps, so raw CPU counts).
- Scale 1.75: medianMs 7.7 ≤ 28.71, p95Ms 8.5 ≤ 30.14, CPU per frame 0.068 ≤ 0.1978. Raw cpuPercent doesn't count, since the baseline holds only 37.7 fps.
- Scale 3.5, not gated (one run): 31.2 ms a frame against 30.9 at checkpoint 1, 25.8 for old art cached and 108.2 for the baseline. Renderer memory is 270 MB against 267, 215 and 191.
- The probe measures her idle only. The cost of switching poses is unmeasured (Task 8's review).

After the final review's fixes: "After the final review's fixes, cached" is inside the bar at both gated scales.
- Scale 1: medianMs 3 ≤ 10.34, p95Ms 3.5 ≤ 11, CPU per frame 0.035 ≤ 0.0817, and cpuPercent 2.1 ≤ 4.92 (all three runs hold 60 fps, so raw CPU counts).
- Scale 1.75: medianMs 7.7 ≤ 28.71, p95Ms 8.6 ≤ 30.14, CPU per frame 0.0678 ≤ 0.1978. Raw cpuPercent doesn't count, since the baseline holds only 37.7 fps.

Transitions (the final review's I3). The probe covers what the steady probe doesn't: an offscreen Electron window on the software path (60 fps, device scale factor 1, her hobbies, extra gestures and sleep off) loads the real overlay page with its own preload, and is driven over IPC as main.cjs drives it. It sends preferences and state snapshots (so poses go through the real pose smoother), the visibility event, and mode changes that resize the window and then send `mode` (applyMode). It times every frame the renderer asks for, with a 1-px readback, and waits 35 s before each case, so the layers the case needs have aged out. Each cell is the worst frame / the worst gap between frames, in ms, from the event until she settles, at FIX_BASE (`2a77065`) and after the fixes.

| Event | Scale 1, FIX_BASE | Scale 1, after | Scale 1.75, FIX_BASE | Scale 1.75, after |
|---|---|---|---|---|
| Case 1: a pose unused for 35 s (happy), through the smoother | 13.4 / 18.4 | 3.6 / 18.2 | 38.8 / 39.1 | 9.8 / 51.1 |
| Case 1: typing starts after 35 s | 15 / 18.5 | 4.4 / 18.2 | 41.4 / 41.8 | 10.1 / 42.8 |
| Case 1: typing ends after 35 s of typing | 13.4 / 18.2 | 4.1 / 18.2 | 35.8 / 36.8 | 10.9 / 18.3 |
| Case 2: shown after 35 s hidden (she waves hello) | 28.5 / 29.1 | 4.8 / 18.1 | 100.6 / 101.5 | 12.8 / 18.4 |
| Case 3: back to full after 35 s compact | 28.6 / 30.3 | 4 / 18.1 | 101.1 / 103.5 | 10.6 / 18.2 |
| Case 3: back to compact after 35 s full | 16.6 / 18.4 | 1.4 / 18.4 | 40.6 / 42.3 | 3.7 / 18.1 |
| First switch to compact, a size not drawn before | 16.3 / 18.3 | 17.4 / 19 | 40.1 / 149.9 | 42.8 / 44.2 |
| Startup, its first 2.5 s | 46.8 / 73.3 | 44.9 / 47.5 | 107.2 / 111.3 | 108 / 112.1 |

- After the fixes, frames draw only cached layers in every case but the last two, a new size and startup, which may still rebuild.
- At scale 1, every worst gap after the fixes but startup's is 19 ms or less, about one frame's interval: no frame is missed.
- At 1.75, a layer built in an idle slot still holds the main thread for 21.6–33.5 ms, because its SVG is rastered when the task that draws it ends. The next frame waits that long. Two more runs at 1.75 gave case 1's worst gap as 29.2 and 29.4 ms, and typing's start as 40.3 and 41.6. Each of those gaps holds exactly one layer built in an idle slot. Case 1's gap starts 11–16 ms after the event, over 200 ms before the smoother shows the pose at 250 ms, and typing's starts 350–368 ms after it, while she types. Neither gap is a frame building a layer: in those runs no frame in either case took more than 11.1 ms.

Raw runs (baseline rows use `--no-cache`; the "Old art, cached" rows use the default cache). Baseline was taken on today's art after adding `rendererMemoryMB` to the probe, which is a probe change only.

Baseline, scale 1:
```
{"scale":1,"cache":false,"gpu":false,"fps":60.2,"medianMs":9.4,"p95Ms":10,"cpuPercent":4.47,"rendererCpuPercent":3.75,"gpuCpuPercent":0.25,"rendererMemoryMB":152.15}
{"scale":1,"cache":false,"gpu":false,"fps":60.2,"medianMs":9.7,"p95Ms":10.4,"cpuPercent":4.58,"rendererCpuPercent":3.85,"gpuCpuPercent":0.26,"rendererMemoryMB":152.16}
{"scale":1,"cache":false,"gpu":false,"fps":60.2,"medianMs":9.3,"p95Ms":10,"cpuPercent":4.46,"rendererCpuPercent":3.73,"gpuCpuPercent":0.26,"rendererMemoryMB":152.24}
```

Baseline, scale 1.75:
```
{"scale":1.75,"cache":false,"gpu":false,"fps":37.7,"medianMs":26.1,"p95Ms":27.4,"cpuPercent":6.78,"rendererCpuPercent":6.23,"gpuCpuPercent":0.25,"rendererMemoryMB":156.3}
{"scale":1.75,"cache":false,"gpu":false,"fps":37.5,"medianMs":26.1,"p95Ms":27.8,"cpuPercent":6.81,"rendererCpuPercent":6.25,"gpuCpuPercent":0.26,"rendererMemoryMB":158.97}
{"scale":1.75,"cache":false,"gpu":false,"fps":37.8,"medianMs":26,"p95Ms":27.4,"cpuPercent":6.8,"rendererCpuPercent":6.24,"gpuCpuPercent":0.25,"rendererMemoryMB":155.16}
```

Old art, cached, scale 1:
```
{"scale":1,"cache":true,"gpu":false,"fps":60.2,"medianMs":2.7,"p95Ms":3.1,"cpuPercent":2,"rendererCpuPercent":1.27,"gpuCpuPercent":0.26,"rendererMemoryMB":106.13}
{"scale":1,"cache":true,"gpu":false,"fps":60.2,"medianMs":2.7,"p95Ms":3,"cpuPercent":1.99,"rendererCpuPercent":1.26,"gpuCpuPercent":0.26,"rendererMemoryMB":106.25}
{"scale":1,"cache":true,"gpu":false,"fps":60.2,"medianMs":2.7,"p95Ms":3.1,"cpuPercent":1.99,"rendererCpuPercent":1.26,"gpuCpuPercent":0.26,"rendererMemoryMB":106.28}
```

Old art, cached, scale 1.75:
```
{"scale":1.75,"cache":true,"gpu":false,"fps":60.1,"medianMs":7,"p95Ms":7.7,"cpuPercent":3.72,"rendererCpuPercent":2.89,"gpuCpuPercent":0.38,"rendererMemoryMB":126.14}
{"scale":1.75,"cache":true,"gpu":false,"fps":60.1,"medianMs":6.9,"p95Ms":7.6,"cpuPercent":3.72,"rendererCpuPercent":2.88,"gpuCpuPercent":0.38,"rendererMemoryMB":131.28}
{"scale":1.75,"cache":true,"gpu":false,"fps":60,"medianMs":6.9,"p95Ms":7.5,"cpuPercent":3.69,"rendererCpuPercent":2.87,"gpuCpuPercent":0.38,"rendererMemoryMB":125.3}
```

Baseline, scale 3.5 (Task 3, a single run):
```
{"scale":3.5,"cache":false,"gpu":false,"fps":9.3,"medianMs":108.2,"p95Ms":112.6,"cpuPercent":6.46,"rendererCpuPercent":6.21,"gpuCpuPercent":0.14,"rendererMemoryMB":191.15}
```

Old art, cached, scale 3.5 (Task 3, a single run):
```
{"scale":3.5,"cache":true,"gpu":false,"fps":36.5,"medianMs":25.8,"p95Ms":27.2,"cpuPercent":6.99,"rendererCpuPercent":6.24,"gpuCpuPercent":0.45,"rendererMemoryMB":215.2}
```

Felt base (Task 6), cached, scales 1 and 1.75. These are the median runs, as Task 6 reported them. The other runs' medianMs were 3.3 and 3.4 at scale 1, and 8.4 and 8.6 at 1.75.
```
{"scale":1,"cache":true,"gpu":false,"fps":60,"medianMs":3.3,"p95Ms":3.8,"cpuPercent":2.26,"rendererCpuPercent":1.53,"gpuCpuPercent":0.26,"rendererMemoryMB":128.47}
{"scale":1.75,"cache":true,"gpu":false,"fps":59.7,"medianMs":8.6,"p95Ms":9.2,"cpuPercent":4.25,"rendererCpuPercent":3.53,"gpuCpuPercent":0.38,"rendererMemoryMB":177.4}
```

Felt base, cached, scale 1 (Task 8, checkpoint 1):
```
{"scale":1,"cache":true,"gpu":false,"fps":60.1,"medianMs":3,"p95Ms":3.4,"cpuPercent":2.09,"rendererCpuPercent":1.4,"gpuCpuPercent":0.24,"rendererMemoryMB":130.61}
{"scale":1,"cache":true,"gpu":false,"fps":60,"medianMs":3,"p95Ms":3.5,"cpuPercent":2.11,"rendererCpuPercent":1.41,"gpuCpuPercent":0.25,"rendererMemoryMB":130.61}
{"scale":1,"cache":true,"gpu":false,"fps":60,"medianMs":3.1,"p95Ms":3.5,"cpuPercent":2.12,"rendererCpuPercent":1.41,"gpuCpuPercent":0.25,"rendererMemoryMB":130.2}
```

Felt base, cached, scale 1.75 (Task 8, checkpoint 1):
```
{"scale":1.75,"cache":true,"gpu":false,"fps":59.6,"medianMs":7.6,"p95Ms":8.4,"cpuPercent":4.02,"rendererCpuPercent":3.18,"gpuCpuPercent":0.37,"rendererMemoryMB":175.99}
{"scale":1.75,"cache":true,"gpu":false,"fps":59.7,"medianMs":7.7,"p95Ms":8.3,"cpuPercent":4,"rendererCpuPercent":3.18,"gpuCpuPercent":0.37,"rendererMemoryMB":181.78}
{"scale":1.75,"cache":true,"gpu":false,"fps":59.6,"medianMs":7.6,"p95Ms":8.5,"cpuPercent":3.99,"rendererCpuPercent":3.18,"gpuCpuPercent":0.37,"rendererMemoryMB":178.63}
```

Felt base, cached, scale 3.5 (Task 8, checkpoint 1). The probe warns below 50 fps, but these runs are CPU-bound rather than throttled: a frame takes about 31 ms.
```
{"scale":3.5,"cache":true,"gpu":false,"fps":29.9,"medianMs":30.9,"p95Ms":32.7,"cpuPercent":6.86,"rendererCpuPercent":6.24,"gpuCpuPercent":0.37,"rendererMemoryMB":266.59}
{"scale":3.5,"cache":true,"gpu":false,"fps":29.8,"medianMs":30.9,"p95Ms":33.1,"cpuPercent":6.88,"rendererCpuPercent":6.25,"gpuCpuPercent":0.38,"rendererMemoryMB":266.95}
{"scale":3.5,"cache":true,"gpu":false,"fps":29.5,"medianMs":31.1,"p95Ms":34.7,"cpuPercent":6.9,"rendererCpuPercent":6.26,"gpuCpuPercent":0.37,"rendererMemoryMB":269.62}
```

Final (Task 14), cached, scale 1:
```
{"scale":1,"cache":true,"gpu":false,"fps":60,"medianMs":3.1,"p95Ms":3.5,"cpuPercent":2.12,"rendererCpuPercent":1.42,"gpuCpuPercent":0.25,"rendererMemoryMB":132.81}
{"scale":1,"cache":true,"gpu":false,"fps":60,"medianMs":3,"p95Ms":3.5,"cpuPercent":2.12,"rendererCpuPercent":1.41,"gpuCpuPercent":0.25,"rendererMemoryMB":132.5}
{"scale":1,"cache":true,"gpu":false,"fps":60,"medianMs":3.1,"p95Ms":3.5,"cpuPercent":2.11,"rendererCpuPercent":1.42,"gpuCpuPercent":0.25,"rendererMemoryMB":132.46}
```

Final (Task 14), cached, scale 1.75:
```
{"scale":1.75,"cache":true,"gpu":false,"fps":59.6,"medianMs":7.7,"p95Ms":8.5,"cpuPercent":4.05,"rendererCpuPercent":3.21,"gpuCpuPercent":0.38,"rendererMemoryMB":178.89}
{"scale":1.75,"cache":true,"gpu":false,"fps":59.6,"medianMs":7.8,"p95Ms":8.6,"cpuPercent":4.05,"rendererCpuPercent":3.22,"gpuCpuPercent":0.38,"rendererMemoryMB":179.42}
{"scale":1.75,"cache":true,"gpu":false,"fps":59.6,"medianMs":7.7,"p95Ms":8.5,"cpuPercent":4.03,"rendererCpuPercent":3.2,"gpuCpuPercent":0.37,"rendererMemoryMB":179.55}
```

Final (Task 14), cached, scale 3.5 (a single run; CPU-bound at about 31 ms a frame, not throttled):
```
{"scale":3.5,"cache":true,"gpu":false,"fps":29.5,"medianMs":31.2,"p95Ms":33.4,"cpuPercent":6.87,"rendererCpuPercent":6.26,"gpuCpuPercent":0.36,"rendererMemoryMB":269.84}
```

After the final review's fixes, cached, scale 1:
```
{"scale":1,"cache":true,"gpu":false,"fps":60,"medianMs":3,"p95Ms":3.5,"cpuPercent":2.1,"rendererCpuPercent":1.38,"gpuCpuPercent":0.25,"rendererMemoryMB":126.63}
{"scale":1,"cache":true,"gpu":false,"fps":60,"medianMs":3.1,"p95Ms":3.5,"cpuPercent":2.1,"rendererCpuPercent":1.38,"gpuCpuPercent":0.25,"rendererMemoryMB":129.38}
{"scale":1,"cache":true,"gpu":false,"fps":60,"medianMs":3,"p95Ms":3.5,"cpuPercent":2.08,"rendererCpuPercent":1.38,"gpuCpuPercent":0.25,"rendererMemoryMB":126.53}
```

After the final review's fixes, cached, scale 1.75:
```
{"scale":1.75,"cache":true,"gpu":false,"fps":59.7,"medianMs":7.7,"p95Ms":8.6,"cpuPercent":4.05,"rendererCpuPercent":3.19,"gpuCpuPercent":0.38,"rendererMemoryMB":175.8}
{"scale":1.75,"cache":true,"gpu":false,"fps":59.7,"medianMs":7.7,"p95Ms":8.9,"cpuPercent":4.1,"rendererCpuPercent":3.23,"gpuCpuPercent":0.39,"rendererMemoryMB":175.59}
{"scale":1.75,"cache":true,"gpu":false,"fps":59.6,"medianMs":7.6,"p95Ms":8.4,"cpuPercent":3.99,"rendererCpuPercent":3.15,"gpuCpuPercent":0.37,"rendererMemoryMB":172.95}
```

## Sign-offs

### Checkpoint 1: signed off 2026-12-02

- Shown: the raised arms at 2×, a real overlay screenshot, and the themes, effects, faces, poses and sizes sheets, with the performance rows above.
- Raised arms (wave, celebrate): keep them as drawn.
- Themes on the blue princess dress: each theme gives the dress its own colour (sky light blue, mint green, butter yellow, rose pink, lavender purple, midnight deep navy). Plum keeps the blue as drawn, and other outfits keep today's tints.
- Wave: add felt-style motion lines beside her waving mitten, and move the wave heart off her pink rim so it shows.
- Touch-ups: make the thinking and needs-you faces read differently from idle, brighten the working face's >_ prompt, and keep confetti off her screen.
- Accessories (decided the same day): Buffy's bows, beret, party hat, sun hat, glasses and wands are not redrawn. They are hidden for her, and she keeps the tiara.

### Checkpoint 2: signed off 2026-12-06

- Shown: every pose at 1× and 2×, the five prop poses at 3×, typing animated as the app swaps its two poses, and the effects sheet.
- Raised arms (happy, celebrate, wave, tapping, flustered): keep them as drawn. Their faces and effects tell them apart.
- Gardening: she waters the sprout. The pot stands on the ground under the watering can's spout, so the drops land on the sprout, and her other mitten rests at her side.
- The other poses are signed off as drawn.

### Checkpoint 3: signed off 2026-12-07

- Shown: all 19 outfits at 2×, every outfit under each of the 7 themes, the blue princess and the four newest gowns on a dark background at 1×, and the gowns in the settings preview enlarged 6×.
- Themes: every outfit except the blue princess keeps its colours as drawn under every theme, so cranberry stays cranberry and Night garden's stars stay gold. Themes still recolour the blue princess and set their accent and glow colours. This replaces checkpoint 1's "other outfits keep today's tints".
- The everyday outfits keep their new details: honey-yellow rain boots to match the coat, the overalls' rounded legs, and no Mary Janes or socks with the cherry sundress and tulip skirt.
- Contrast: every outfit stays as drawn, including the pink princess and pearl party in the small settings preview and starlight on dark backgrounds.
- Every outfit is signed off as drawn.

### Final sign-off (Task 14): signed off 2026-12-07

- Shown:
  - the app icon at 512 and at 16, 24, 32 and 48 px;
  - the site portrait;
  - the overlay, compose and settings screenshots;
  - the "Final (Task 14)" performance rows above, against the baseline and its 10% bar.
- The icon keeps the old rounded pink tile and shows her head with both headphones whole, the tiara and the pixel face. Her eyes read at 24 and 32 px; at 16 px they are two dots on the dark screen.
- The portraits have no ground shadow, since the site adds its own shadow and bob to the hero.
- The settings screenshot is now 1062×733, captured at 1× pixel density. The overlay screenshot shows her idle with her name pill instead of the old "That tickles!" moment.
- README.md isn't edited on this branch. The user has its alt-text changes, for lines 9, 136, 164 and 222, to make in their own copy.
- The icon, the site images and the performance are signed off.

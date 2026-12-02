# Buffy felt-plush — build ledger

## Performance

Probe: `npm run art:sheet -- --perf --seconds 10 --scale <n>`, hardware acceleration off. Each row is the median of 3 runs. The bar compares medianMs, p95Ms and CPU per frame (cpuPercent ÷ fps); raw cpuPercent counts only when both runs hold ≥ 55 fps.

| When | Scale | Cache | fps | medianMs | p95Ms | cpuPercent | CPU per frame | rendererMemoryMB |
|---|---|---|---|---|---|---|---|---|
| Baseline | 1 | off | 60.2 | 9.4 | 10 | 4.47 | 0.0743 | 152.15 |
| Baseline | 1.75 | off | 37.7 | 26.1 | 27.4 | 6.78 | 0.1798 | 156.3 |
| Old art, cached | 1 | on | 60.2 | 2.7 | 3.1 | 2 | 0.0332 | 106.13 |
| Old art, cached | 1.75 | on | 60.1 | 6.9 | 7.6 | 3.72 | 0.0619 | 131.28 |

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

## Sign-offs

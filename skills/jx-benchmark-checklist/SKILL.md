---
name: jx-benchmark-checklist
description: Vet any claimed latency speedup, throughput number, or model/eval accuracy gain against seven empirical questions before trusting or reporting it. Use for /jx-benchmark-checklist.
disable-model-invocation: true
---

# jx-benchmark-checklist

Answer all seven questions with evidence from real runs before reporting or acting on a number:

1. **Limiter**: What physically limits this number (CPU, PG disk fsync, lock contention, GPU VRAM, network RTT), and why is it not 2x better?
2. **Production parity**: Did both baseline and candidate run with identical production tuning (release builds, persistence on, same DB/cache state, same prompt/token budget)?
3. **Physical sanity**: Does the result violate any physical ceiling (bandwidth, core count, disk IOPS)?
4. **Correctness**: Did outputs remain 100% semantically identical and error-free on both sides (zero silent failures or dropped records)?
5. **Reproducibility**: Do alternating runs (`A, B, A, B...`) reproduce the win with reported median, P95, and full min–max range?
6. **End-to-end impact**: Does the improvement matter on the actual path the operator waits on, not just an isolated micro-benchmark?
7. **Timed region integrity**: Did the real work happen inside the timed window (no pre-warmed cheat, lazy deferral, or dataset leakage)?

Emit one strict verdict: `faster`, `slower`, `no_measurable_difference`, or `inconclusive` (mandatory whenever limiter or parity is missing).

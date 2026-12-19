---
name: principle-explain-the-number
description: Before trusting or reporting any latency, throughput, or eval metric, identify its limiter and rule out measurement artifacts.
disable-model-invocation: true
---

# Explain the Number

Never cite a speedup, throughput, or model accuracy gain at face value. Run `/jx-benchmark-checklist` to verify: what physically limits the number, whether both sides ran with production tuning, whether outputs stayed 100% correct, whether alternating runs reproduce the median/range, and whether the work actually ran inside the timed region.

# onesystem model A/B/C

Compares the three onesystem decision models — **laya**, **julia**, **rizzo** — by asking
them identical questions and scoring the answers.

## Run it

```bash
onesystem start                      # all three must be enabled in the config
bun run src/main.ts --corpus corpus/broad.json --repeat 2
```

Flags: `--corpus <path>` (default `corpus/default.json`), `--models laya julia rizzo`,
`--repeat N` (ask each case N times, to verify determinism).

Outputs land in `out/`: a timestamped `.json` report and a `.md` summary.

## The page

```bash
bun run src/page.ts out/*.json --metrics data/metrics.json --findings data/findings.json > out/comparison.html
```

One self-contained HTML file — no scripts, fonts or network. It shows the measurements,
the per-domain and per-type breakdowns, the confidence analysis, every disagreement
expanded with the question and the reasoning behind the ground truth, and a written
strengths/weaknesses assessment.

`data/metrics.json` holds the two things a run cannot measure about itself: cold-start
latency (needs a restarted daemon) and VRAM (needs a live card). `data/findings.json` is
hand-written judgement, deliberately kept out of the generator so it is never mistaken for
something measured.

## Corpora

| file | cases | what it is |
|---|---|---|
| `default.json` | 20 | Software-engineering decisions (`choice` only) |
| `wide.json` | 44 | Wider engineering: refactors, deploys, schemas, oncall, security |
| `broad.json` | 36 | New: support triage, bug diagnosis, Linux/Omarchy desktop, judgement |

Corpora are hashed into every report, so a changed corpus shows up in the output instead of
silently comparing different things. `broad.json` carries a `why` on every case defending its
ground truth, which the page surfaces so a disagreement can be checked rather than trusted.

## What it will not tell you

It does not rank, and it does not average across runs. It prints counts, per-corpus rows, an
oracle ceiling, and every disagreement, and leaves the reading to you. All three models are
deterministic — they return a distribution and the harness reads the argmax, with no sampling
and no seed — so `--repeat` confirms rather than establishes that, and a single run's
differences are real rather than noise.

Note that `state` is typed differently per model (laya and rizzo reject a string, julia
rejects an object) and the *answers* diverge too: `noul` has no explicit polarity field, and
confidence is named three different ways. The input side is held identical; the output side
needs a per-model reader. See the module comment in `src/ab.ts` for the full list — that
incompatibility is itself one of the findings.

## Recommendation (2026-12-30 re-measure)

The 2026-09-29 baseline is kept in `out/ab-2026-09-29T*.json`. The new trials ran on the same
100 cases with `--repeat 2` against a separate daemon. `vega` is laya 0.5.1's default engine
(`laya.Agent()`, the VegaAgent over the 0.8B reader) on ROCm. The rizzo variants use llama.cpp
b11081 on Vulkan or CPU. Every engine was deterministic: 100/100 repeat pairs were identical.
Accuracy is pooled across all three corpora; latency is the median warm case, and cold is the
first case after a fresh daemon start. The high-confidence band is confidence >= 0.70;
wrong answers above 0.90 are counted separately.

| engine | device | pooled accuracy | default / wide / broad | high-confidence band (>= 0.70) | wrong above 0.90 | warm | cold | VRAM | install + weights |
|---|---|---|---|---:|---:|---:|---:|---:|---:|
| `vega` (laya 0.5.1) | RX 9070 XT, ROCm 6.4 | 49/100 (49.0%) | 12/20 · 18/44 · 19/36 | 23/37 | 2 | 69 ms | 29372 ms | 2.28 GB | 17.4 GB |
| `rizzo-q8-vulkan` | RX 9070 XT, Vulkan | 85/100 (85.0%) | 17/20 · 38/44 · 30/36 | 52/52 | 0 | 378 ms | 18157 ms | 6.40 GB | 4.52 GB |
| `rizzo-q4_k_m` | RX 9070 XT, Vulkan | 84/100 (84.0%) | 16/20 · 38/44 · 30/36 | 56/58 | 0 | 334 ms | 7510 ms | 4.54 GB | 2.75 GB |
| `rizzo-cpu` | Ryzen 7 5800X, CPU | 86/100 (86.0%) | 17/20 · 38/44 · 31/36 | 51/51 | 0 | 7046 ms | 10279 ms | 0 GB | 4.52 GB |

**Recommended default: `rizzo-q4_k_m` on Vulkan.** It trails `rizzo-q8-vulkan` by one case
out of 100 (84/100 against 85/100), and those two agree on 95 of 100 answers. In exchange it
uses 1.86 GB less VRAM (4.54 GB against 6.40 GB), needs 1.77 GB less disk (2.75 GB against
4.52 GB), and starts cold in 7.5 s against 18.2 s. Keep `rizzo-q8-vulkan` if the single
default-corpus case matters more than the memory headroom.

**Why not the others.** `rizzo-cpu` scores 86/100 and holds zero VRAM, but its 7,046 ms warm
median makes it a batch or fallback engine, not an inline decision engine. `vega` is the
fastest at 69 ms warm and the lightest in VRAM at 2.28 GB, but it scores 49/100, costs
17.4 GB to install and 29.4 s to cold start, and its confidence does not separate right from
wrong well enough to gate: mean confidence is 0.66 when right and 0.62 when wrong, only
23/37 answers in the >= 0.70 high band are right, and 2 answers above 0.90 are wrong. The
rizzo variants are the only engines here
whose confidence is usable for gating: their mean confidence is 0.73–0.74 when right against
0.31–0.37 when wrong, with zero wrong answers above 0.90.

Tradeoffs in short: choose `rizzo-q4_k_m` for the default balance of accuracy, VRAM, disk and
latency; choose `rizzo-q8-vulkan` only for the last case of accuracy; choose `rizzo-cpu` only
when the GPU must stay free and seconds per call are acceptable; choose `vega` only for
low-latency, low-VRAM text decisions where its 49% accuracy and unusable high band are
acceptable.

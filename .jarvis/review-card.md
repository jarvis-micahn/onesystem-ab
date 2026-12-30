# Pre-review card T-1898

## Base

- base sha: local `main` is `4e55c3b3ff7e56c9e0a744fb6f9f417fb160c3aa` (docs: add engine trials proposal spec and plan). The branch was cut from `c8ae7590829d42c29ea24bc9f2f5e731fd7fee8a` (= `origin/main`); branch HEAD is `f65480a163ccfd5da5c2dc7c83bfbb47ccee9172` (red check).
- merge-tree: `git merge-tree --write-tree main HEAD` => `6442fa459ec7c9b9b220e117ed62b2b22958f318`, exit 0, clean, no conflict. `main` adds only `docs/proposals/engine-trials-.../*`; no path collides with this change.
- red commit: `f65480a` froze `test/trials.test.ts` and `mise.toml`; test-change events: none; the green work did not edit them.

## Tree

- status: green change pending in the working tree on top of `f65480a`; the parent submit commits it. `git status --short` lists only `.gitignore`, `README.md`, `data/metrics.json`, `src/ab.ts`, `src/main.ts`, the six new `out/ab-2026-12-30T*.json|md` reports, and this card. No unrelated edits; baseline reports and frozen files are untouched.
- commits ahead: `git rev-list --count main..HEAD` => `1` (`f65480a` red commit). `git rev-list --left-right --count main...HEAD` => `1 1` because local `main` has the unrelated proposal-docs commit `4e55c3b`; `origin/main..HEAD` => `1`. After the parent commits the green pending files, the branch has two commits not on `main` (red `f65480a` + green), and the merge-tree above stays clean.
- gate on the green tree (same tree the parent commits and merges; merge-tree is clean): `jarvis task check T-1898` => `mise run check · exit 0`; `bun test v1.5.0` `4 pass`, `0 fail`, `1748 expect() calls`, `Ran 4 tests across 1 file.` (log `/home/micah/.local/state/jarvis/checks/T-1898-a1.log`). `mise run check` runs the same `bun test`.

## Criteria

Ticket criteria are from issue #1 and the T-1898 brief. Optional Should/Could items (laya 0.5 classic encoder comparison, sysone, Qwen fine-tune) were omitted; the acceptance contract requires vega (laya 0.5.1) and the three rizzo variants.

| Criterion | Evidence (file:line) | Command and output |
|---|---|---|
| Enable laya 0.5.1 (vega) as an onesystem backend on this machine, on ROCm, and record the device | `README.md:63-64`, `data/metrics.json:17-18`; isolated runtime `/home/micah/.local/share/onesystem/runtimes/laya-0.5.1`; trial daemon config `/var/tmp/trials-1898/config/onesystem.jsonc` (port 7345, own state dir) | `/home/micah/.local/share/onesystem/runtimes/laya-0.5.1/.venv/bin/python -c "import laya,torch; print('laya',laya.__version__,'torch',torch.__version__)"` => `laya 0.5.1 torch 2.9.0+rocm6.4`; `grep -n '"device"' data/metrics.json` => `AMD Radeon RX 9070 XT (ROCm 6.4, torch 2.9.0+rocm6.4)`; `grep -n '^RELEASE = ' .../rizzo/src/rizzo_flow/llama_release.py` => `RELEASE = "b11081"` |
| Run all three corpora unchanged with `--repeat 2` | `out/ab-2026-12-30T16-22-31.json` (default), `out/ab-2026-12-30T16-31-54.json` (wide), `out/ab-2026-12-30T16-45-59.json` (broad); `README.md:62-63`; `test/trials.test.ts:48-100` | `python3` claims command below => `reports: [('ab-2026-12-30T16-22-31.json', 'default', 2), ('ab-2026-12-30T16-31-54.json', 'wide', 2), ('ab-2026-12-30T16-45-59.json', 'broad', 2)]`, `corpus sizes: [('default', 20), ('wide', 44), ('broad', 36)] total 100`; `jarvis task check T-1898` => `4 pass, 0 fail` |
| Include vega, rizzo-q8-vulkan, rizzo-q4_k_m and rizzo-cpu on the same corpus, with zero errors and matching corpus hashes | `data/metrics.json:16-47`, `README.md:70-75`; reports above; `test/trials.test.ts:55-94` | `jarvis task check T-1898` => `4 pass, 0 fail`; claims command below shows `disagreements`/errors 0 and `det 100/100`; `grep -n '"model"' data/metrics.json` => `vega`, `rizzo-q8-vulkan`, `rizzo-q4_k_m`, `rizzo-cpu` |
| Record accuracy (pooled and per corpus), high-confidence band (>= 0.70), wrong answers above 0.90, warm and cold latency, VRAM, determinism, and install/disk cost | `README.md:62-96`, `data/metrics.json:14-48`; `src/page.ts:373` defines the band at `>=0.7` | Claims verification command below => pooled/per-corpus accuracy, `high>=.70`, `wrong>.90`, `warmMedian`, `coldFirst`, `det`, `meanConfR/W`; metrics command below => `coldMs`, `warmMs`, `vramBytes`, `diskBytes`; `jarvis task check T-1898` => `4 pass, 0 fail` |
| Keep the 2026-09-29 reports as the baseline and write new `out/` reports | `out/ab-2026-09-29T00-23-31.{json,md}`, `out/ab-2026-09-29T00-23-51.{json,md}`, `out/ab-2026-09-29T00-28-09.{json,md}`; new reports above; `.gitignore:6-17`; `test/trials.test.ts:43-46` | `ls out/ab-2026-09-29T* \| wc -l` => `6`; `ls out/ab-2026-12-30T* \| wc -l` => `6`; `jarvis task check T-1898` => `4 pass, 0 fail` |
| `data/metrics.json` has a `trials` array with per-engine `{model, device, coldMs, warmMs, vramBytes, diskBytes}` | `data/metrics.json:15-48`; `test/trials.test.ts:102-122` | `python3 -c 'import json; m=json.load(open("data/metrics.json")); [print(t["model"], t["coldMs"], t["warmMs"], t["vramBytes"], t["diskBytes"]) for t in m["trials"]]'` => `vega 29372 69 2279948288 17438327657`, `rizzo-q8-vulkan 18157 378 6398423040 4524224582`, `rizzo-q4_k_m 7510 334 4539416576 2749427782`, `rizzo-cpu 10279 7046 0 4524224582`; `jarvis task check T-1898` => `4 pass, 0 fail` |
| `README.md` has a comparison table, a recommended default, and tradeoffs for accuracy, latency, memory/VRAM and confidence | `README.md:60-97`; `test/trials.test.ts:124-143` | `sed -n '60,97p' README.md` shows `## Recommendation`, the table, `**Recommended default: rizzo-q4_k_m on Vulkan**`, and the tradeoff paragraphs; `jarvis task check T-1898` => `4 pass, 0 fail` |
| Harness accepts named engine lists together with `--repeat 2`, and sends the object `state` shape to vega/rizzo variants | `src/main.ts:26-34`, `src/ab.ts:173-193` | `grep -n 'modelsAfterFlag\|stateShape\|vega' src/main.ts src/ab.ts` => `src/main.ts:26`, `src/main.ts:28`, `src/ab.ts:175`, `src/ab.ts:180`, `src/ab.ts:190`; reports above were produced with `bun run src/main.ts --corpus corpus/<c>.json --models vega rizzo-q8-vulkan rizzo-q4_k_m rizzo-cpu --repeat 2` |
| Vault page update (ticket says it can follow) | not in this repo; comparison is in `README.md:60-97` | `git status --short` shows no vault files; deferred to the vault update |

## Claims

Verification commands and outputs:

```bash
cd /var/tmp/opencode/jarvis-loop-T-1898-a1
python3 - <<'PY'
import json, glob, statistics
rs = [json.load(open(f)) for f in sorted(glob.glob('out/ab-2026-12-30*.json'))]
print('reports:', [(f.split('/')[-1], json.load(open(f))['corpus'], json.load(open(f))['repeat']) for f in sorted(glob.glob('out/ab-2026-12-30*.json'))])
print('corpus sizes:', [(c, len(json.load(open(f'corpus/{c}.json'))['questions'])) for c in ['default','wide','broad']], 'total', sum(len(json.load(open(f'corpus/{c}.json'))['questions']) for c in ['default','wide','broad']))
for n in ['vega','rizzo-q8-vulkan','rizzo-q4_k_m','rizzo-cpu']:
    cs = [c for r in rs for m in r['models'] if m['model']==n for c in m['cases']]
    per = [(r['corpus'], next(m for m in r['models'] if m['model']==n)['correct'], next(m for m in r['models'] if m['model']==n)['total']) for r in rs]
    hi = [c for c in cs if isinstance(c.get('confidence'),(int,float)) and c['confidence']>=0.70]
    w90 = [c for c in cs if not c['correct'] and isinstance(c.get('confidence'),(int,float)) and c['confidence']>0.90]
    warm = [c['ms'] for r in rs for m in r['models'] if m['model']==n for c in m['cases'][1:]]
    cold = next(r for r in rs if r['corpus']=='default')['models'][[m['model'] for m in next(r for r in rs if r['corpus']=='default')['models']].index(n)]['cases'][0]['ms']
    right = [c['confidence'] for c in cs if c['correct'] and isinstance(c.get('confidence'),(int,float))]
    wrong = [c['confidence'] for c in cs if not c['correct'] and isinstance(c.get('confidence'),(int,float))]
    stable = sum(next(s for s in r['stability'] if s['model']==n)['identical'] for r in rs)
    stabtot = sum(next(s for s in r['stability'] if s['model']==n)['total'] for r in rs)
    print(n, 'pooled', sum(c['correct'] for c in cs), '/100', 'per', per, 'high>=.70', f"{sum(c['correct'] for c in hi)}/{len(hi)}", 'wrong>.90', len(w90), 'warmMedian', round(statistics.median(warm)), 'coldFirst', cold, 'det', f'{stable}/{stabtot}', 'meanConfR/W', round(statistics.mean(right),2), round(statistics.mean(wrong),2))
ag = sum(1 for r in rs for x,y in zip({m['model']:m for m in r['models']}['rizzo-q8-vulkan']['cases'], {m['model']:m for m in r['models']}['rizzo-q4_k_m']['cases']) if x['answer']==y['answer'])
print('q8/q4 answer agreement', ag, '/100')
PY
```

Output:

```
reports: [('ab-2026-12-30T16-22-31.json', 'default', 2), ('ab-2026-12-30T16-31-54.json', 'wide', 2), ('ab-2026-12-30T16-45-59.json', 'broad', 2)]
corpus sizes: [('default', 20), ('wide', 44), ('broad', 36)] total 100
vega pooled 49 /100 per [('default', 12, 20), ('wide', 18, 44), ('broad', 19, 36)] high>=.70 23/37 wrong>.90 2 warmMedian 69 coldFirst 29372 det 100/100 meanConfR/W 0.66 0.62
rizzo-q8-vulkan pooled 85 /100 per [('default', 17, 20), ('wide', 38, 44), ('broad', 30, 36)] high>=.70 52/52 wrong>.90 0 warmMedian 378 coldFirst 18157 det 100/100 meanConfR/W 0.73 0.33
rizzo-q4_k_m pooled 84 /100 per [('default', 16, 20), ('wide', 38, 44), ('broad', 30, 36)] high>=.70 56/58 wrong>.90 0 warmMedian 334 coldFirst 7510 det 100/100 meanConfR/W 0.74 0.37
rizzo-cpu pooled 86 /100 per [('default', 17, 20), ('wide', 38, 44), ('broad', 31, 36)] high>=.70 51/51 wrong>.90 0 warmMedian 7046 coldFirst 10279 det 100/100 meanConfR/W 0.73 0.31
q8/q4 answer agreement 95 /100
```

| Claim (location) | Recorded value | Command / evidence |
|---|---|---|
| Corpus totals (`README.md:62,38-40`) | 20 + 44 + 36 = 100 cases | `python3` claims command above => `corpus sizes ... total 100` |
| Trial reports and repeat (`README.md:62-65`) | three new reports, all `repeat 2`, all 100 cases each engine, zero errors, corpus hashes match | claims command above => `reports: ...`; `jarvis task check T-1898` => `4 pass, 0 fail` (checks `repeat`, `corpusSha`, `errors`) |
| Baseline preserved (`README.md:62`) | six 2026-09-29 files | `ls out/ab-2026-09-29T*` => `ab-2026-09-29T00-23-31.json|md`, `...00-23-51.json|md`, `...00-28-09.json|md` |
| Engine versions/devices (`README.md:63-64,72-75`; `data/metrics.json:18,26,34,42`) | laya 0.5.1, 0.8B vega reader, torch 2.9.0+rocm6.4; llama.cpp b11081; RX 9070 XT ROCm/Vulkan; Ryzen 7 5800X CPU | `laya venv python -c "import laya,torch; print(laya.__version__, torch.__version__)"` => `0.5.1 2.9.0+rocm6.4`; `grep -n '0.8B' .../laya/vega.py` => line 5/34/338; `grep -n '^RELEASE = ' .../llama_release.py` => `RELEASE = "b11081"`; `grep -n '"device"' data/metrics.json` shows the three device strings |
| Pooled accuracy (`README.md:72-75,96`) | vega 49/100 (49.0%), rizzo-q8-vulkan 85/100 (85.0%), rizzo-q4_k_m 84/100 (84.0%), rizzo-cpu 86/100 (86.0%) | claims command above => `pooled` lines |
| Per-corpus accuracy (`README.md:72-75`) | vega 12/20, 18/44, 19/36; q8 17/20, 38/44, 30/36; q4 16/20, 38/44, 30/36; cpu 17/20, 38/44, 31/36 | claims command above => `per [...]` |
| High-confidence band, >= 0.70 (`README.md:67,70,72-75,88`) | vega 23/37, q8 52/52, q4 56/58, cpu 51/51 | claims command above => `high>=.70`; threshold matches `src/page.ts:373` |
| Wrong answers above 0.90 (`README.md:68,70,72-75,88,91`) | vega 2, q8 0, q4 0, cpu 0 | claims command above => `wrong>.90` |
| Warm latency (`README.md:69-75,80,83-86`) | median 69 ms, 378 ms, 334 ms, 7046 ms | claims command above => `warmMedian`; `data/metrics.json` `warmMs` |
| Cold latency (`README.md:69-75,80,86`) | first case 29372 ms, 18157 ms, 7510 ms, 10279 ms (= 29.4 s, 18.2 s, 7.5 s, 10.3 s) | claims command above => `coldFirst`; `data/metrics.json` `coldMs` |
| Determinism (`README.md:65`) | 100/100 identical repeat pairs for every engine | claims command above => `det 100/100`; report `stability` rows |
| VRAM, GB decimal (`README.md:72-75,79,85`; `data/metrics.json:21,29,37,45`) | vega 2,279,948,288 B = 2.28 GB; q8 6,398,423,040 B = 6.40 GB; q4 4,539,416,576 B = 4.54 GB; cpu 0 GB | `python3 -c 'import json; m=json.load(open("data/metrics.json")); [print(t["model"], t["vramBytes"], round(t["vramBytes"]/1e9,2)) for t in m["trials"]]'`; values measured with `ONESYSTEM_CONFIG_DIR=/var/tmp/trials-1898/config ONESYSTEM_STATE_DIR=/var/tmp/trials-1898/state onesystem status` while all backends warm => `byBackend` `vega 2279948288`, `rizzo-q8-vulkan 6398423040`, `rizzo-q4_k_m 4539416576`, `rizzo-cpu 12288` (reported as 0 VRAM) |
| Install/disk cost (`README.md:72-75,79`; `data/metrics.json:22,30,38,46`) | vega 17,438,327,657 B = 17.44 GB (17.4 GB); q8/cpu 4,524,224,582 B = 4.52 GB; q4 2,749,427,782 B = 2.75 GB | `du -sb --exclude=models /home/micah/.local/share/onesystem/runtimes/rizzo` => `149203366`; `stat -c %s ...q8_0.gguf` => `4375021216`; `stat -c %s ...q4_k_m.gguf` => `2600224416`; `du -sb .../laya-0.5.1/.venv` => `15612606974`; `du -sbL /mnt/LLM/hf/hub/models--Qwen--Qwen3.5-0.8B/snapshots/*` => `1759828853`; `du -sbL /mnt/LLM/hf/hub/models--nandakishorm--vega-U/snapshots/*` => `65891830`; sums are `149203366 + weight` for rizzo and `15612606974 + 1759828853 + 65891830 = 17438327657` for vega |
| Recommended default deltas (`README.md:77-80`) | q8 vs q4: one case (1/100); 95/100 answer agreement; 1.86 GB less VRAM; 1.77 GB less disk; cold 7.5 s vs 18.2 s | claims command => pooled 85 vs 84 and `q8/q4 answer agreement 95 /100`; `python3 -c '...'` => `6398423040-4539416576 = 1859006464` B = 1.86 GB, `4524224582-2749427782 = 1774796800` B = 1.77 GB; cold `7510 ms` vs `18157 ms` |
| Confidence means (`README.md:87-91`) | vega right 0.66 / wrong 0.62; q8 0.73 / 0.33; q4 0.74 / 0.37; cpu 0.73 / 0.31 | claims command above => `meanConfR/W` |
| Old baseline fields in `data/metrics.json:4-13` | laya/julia/rizzo `coldMs` and `vram` are the existing 2026-09-29 values, not remeasured | `git diff HEAD -- data/metrics.json` shows only `measuredAt`, `trialsNote` and the added `trials` changed; baseline fields remain unchanged |
| 2026-09-29 baseline report numbers in old `README.md`/page | unchanged baseline, not new claims | `git diff HEAD -- README.md` shows the recommendation section was appended; old text is unchanged |

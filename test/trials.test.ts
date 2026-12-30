import { test, expect } from "bun:test"
import { createHash } from "node:crypto"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

const ROOT = join(import.meta.dir, "..")
const OUT = join(ROOT, "out")
const CORPUS_SIZES: Record<string, number> = { default: 20, wide: 44, broad: 36 }

const ENGINE_MATCHERS: Record<string, (name: string) => boolean> = {
  vega: (name) => /vega/i.test(name) || (/laya/i.test(name) && /0\.5/i.test(name)),
  "rizzo-q8-vulkan": (name) => /rizzo/i.test(name) && !/q4|cpu|1\.7|17b/i.test(name),
  "rizzo-q4_k_m": (name) => /rizzo/i.test(name) && /q4/i.test(name),
  "rizzo-cpu": (name) => /rizzo/i.test(name) && /cpu/i.test(name),
}

const BASELINE_FILES = [
  "ab-2026-09-29T00-23-31.json",
  "ab-2026-09-29T00-23-31.md",
  "ab-2026-09-29T00-23-51.json",
  "ab-2026-09-29T00-23-51.md",
  "ab-2026-09-29T00-28-09.json",
  "ab-2026-09-29T00-28-09.md",
]

function readJson(path: string): any {
  return JSON.parse(readFileSync(path, "utf8"))
}

function corpusSha(name: string): string {
  const raw = readFileSync(join(ROOT, "corpus", `${name}.json`))
  return createHash("sha256").update(raw).digest("hex").slice(0, 12)
}

function newReports(): { path: string; report: any }[] {
  if (!existsSync(OUT)) return []
  return readdirSync(OUT)
    .filter((f) => f.startsWith("ab-") && f.endsWith(".json") && !f.startsWith("ab-2026-09-29"))
    .sort()
    .map((f) => ({ path: join(OUT, f), report: readJson(join(OUT, f)) }))
}

test("the 2026-09-29 baseline reports stay in place", () => {
  const missing = BASELINE_FILES.filter((f) => !existsSync(join(OUT, f)))
  expect(missing).toEqual([])
})

test("new trial reports cover all 100 cases across the required engines with --repeat 2", () => {
  const reports = newReports()
  expect(reports.length, "out/ needs new ab-*.json trial reports from these trials").toBeGreaterThan(0)

  const coverage: Record<string, Set<string>> = {}
  for (const engine of Object.keys(ENGINE_MATCHERS)) coverage[engine] = new Set()

  for (const { path, report } of reports) {
    expect(report.repeat, `${path}: repeat must be 2`).toBe(2)
    expect(Object.keys(CORPUS_SIZES), `${path}: unknown corpus ${report.corpus}`).toContain(report.corpus)
    expect(report.corpusSha, `${path}: corpus hash differs from corpus/${report.corpus}.json`).toBe(
      corpusSha(report.corpus),
    )
    expect(new Date(report.startedAt).getTime(), `${path}: report is not from the new trials`).toBeGreaterThan(
      Date.parse("2026-12-01T00:00:00Z"),
    )

    const questions = readJson(join(ROOT, "corpus", `${report.corpus}.json`)).questions as any[]
    expect(report.models.length, `${path}: no model results`).toBeGreaterThan(0)

    for (const m of report.models) {
      const label = `${path} ${m.model}`
      expect(m.cases.length, `${label}: cases length`).toBe(questions.length)
      expect(m.total, `${label}: total`).toBe(questions.length)
      expect(m.errors, `${label}: errors`).toBe(0)

      const byId = new Map(m.cases.map((c: any) => [c.id, c]))
      for (const q of questions) {
        const c: any = byId.get(q.id)
        expect(c, `${label}: missing case ${q.id}`).toBeTruthy()
        expect(String(c.expected), `${label} ${q.id}: expected`).toBe(String(q.answer))
        expect(Boolean(c.error), `${label} ${q.id}: error ${c.error}`).toBe(false)
        expect(c.correct, `${label} ${q.id}: correct flag disagrees with answer`).toBe(c.answer === c.expected)
      }
      expect(
        m.cases.some((c: any) => typeof c.confidence === "number"),
        `${label}: no confidence values to measure the high band`,
      ).toBe(true)

      const stab = (report.stability ?? []).find((s: any) => s.model === m.model)
      expect(stab, `${label}: missing determinism row`).toBeTruthy()
      expect(stab.identical, `${label}: answers changed on repeat`).toBe(stab.total)

      for (const [engine, matches] of Object.entries(ENGINE_MATCHERS)) {
        if (matches(m.model)) coverage[engine]!.add(report.corpus)
      }
    }
  }

  for (const [engine, corpora] of Object.entries(coverage)) {
    expect([...corpora].sort(), `missing ${engine} results for corpus`).toEqual(Object.keys(CORPUS_SIZES).sort())
  }
})

test("data/metrics.json records device, latency, memory and disk cost for each trial engine", () => {
  const metrics = readJson(join(ROOT, "data", "metrics.json"))
  const trials: any[] = Array.isArray(metrics.trials) ? metrics.trials : []
  expect(trials.length, "data/metrics.json needs a trials array").toBeGreaterThan(0)

  for (const [engine, matches] of Object.entries(ENGINE_MATCHERS)) {
    const rows = trials.filter((t) => matches(String(t.model ?? t.name ?? "")))
    expect(rows.length, `data/metrics.json has no trial row for ${engine}`).toBeGreaterThan(0)
    const row = rows[0]
    expect(typeof row.device, `${engine}: device`).toBe("string")
    expect(row.device.length, `${engine}: device is empty`).toBeGreaterThan(0)
    expect(typeof row.coldMs, `${engine}: coldMs`).toBe("number")
    expect(row.coldMs, `${engine}: coldMs must be positive`).toBeGreaterThan(0)
    expect(typeof row.warmMs, `${engine}: warmMs`).toBe("number")
    expect(row.warmMs, `${engine}: warmMs must be non-negative`).toBeGreaterThanOrEqual(0)
    expect(typeof row.vramBytes, `${engine}: vramBytes`).toBe("number")
    expect(row.vramBytes, `${engine}: vramBytes must be non-negative`).toBeGreaterThanOrEqual(0)
    expect(typeof row.diskBytes, `${engine}: diskBytes`).toBe("number")
    expect(row.diskBytes, `${engine}: diskBytes must be positive`).toBeGreaterThan(0)
  }
})

test("README.md reports a comparison table and recommends a default with tradeoffs", () => {
  const readme = readFileSync(join(ROOT, "README.md"), "utf8")
  const heading = /^#{2,3}\s+.*recommend.*$/im.exec(readme)
  expect(heading, "README.md needs a recommendation section").toBeTruthy()

  const start = heading!.index
  const rest = readme.slice(start)
  const next = /\n#{2,3}\s+/.exec(rest.slice(heading![0].length))
  const section = next ? rest.slice(0, heading![0].length + next.index) : rest

  expect(section.length, "recommendation section is too short").toBeGreaterThan(200)
  expect(section, "recommendation must name a default").toMatch(/default/i)
  expect(section, "comparison table missing").toMatch(/\|[^\n]+\|\s*\n\s*\|[-: |]+\|/)
  expect(section, "comparison must include vega").toMatch(/vega/i)
  expect(section, "comparison must include a rizzo variant").toMatch(/rizzo/i)
  expect(section, "must cite measured accuracy").toMatch(/\d+\s*\/\s*\d+|\d+(?:\.\d+)?%/)
  expect(section, "must cite latency").toMatch(/\d+\s*ms/i)
  expect(section, "must discuss memory/VRAM").toMatch(/vram|memory|gib|gb/i)
  expect(section, "must discuss confidence").toMatch(/confidence|high band|0\.90/i)
})

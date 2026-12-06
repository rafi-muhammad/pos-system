#!/usr/bin/env node
/**
 * Design lint: guards the cashier visual system against generic "AI slop".
 * Run with `npm run lint:design`.
 *
 * Rules kept intentionally narrow so the check stays trustworthy:
 * only patterns this project has explicitly banned are rejected.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = new URL('../src/', import.meta.url).pathname.replace(
  /^\/([A-Z]:)/,
  '$1',
)
const EXTENSIONS = new Set(['.tsx', '.ts', '.css'])
const EMOJI_TEXT =
  /(?:>[^<{]*?[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}])|^\s*[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\s*$/u

const rules = [
  {
    id: 'oversized-radius',
    pattern: /\brounded-(?:2xl|3xl)\b/g,
    message: 'Pakai rounded-control (4px) atau rounded-panel (8px).',
  },
  {
    id: 'decorative-shadow',
    pattern: /\bshadow-(?:card|float|drawer|sm|md|lg|xl)\b/g,
    message: 'Bayangan hanya untuk overlay, pakai shadow-overlay.',
  },
  {
    id: 'gradient',
    pattern:
      /\bbg-gradient-to-\w+|\b(?:from|via|to)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|primary|ink|paper|surface|line|muted)-\d{2,3}\b/g,
    message: 'Hapus gradien. Pakai warna solid dari token.',
  },
  {
    id: 'blur',
    pattern: /\bbackdrop-blur(?:-\w+)?\b/g,
    message: 'Jangan pakai blur kaca.',
  },
  {
    id: 'decorative-motion',
    pattern: /\banimate-(?:pulse|bounce|bounce-slow|ping|spin-slow)\b/g,
    message: 'Gerak hanya untuk overlay atau aksi, bukan hiasan.',
  },
  {
    id: 'tiny-label',
    pattern: /\btext-\[(?:10|11)px\]\b/g,
    message: 'Label minimum text-xs (12px).',
  },
  {
    id: 'uppercase-label',
    pattern: /\buppercase\b|\btracking-\[/g,
    message: 'Jangan pakai label kapital berjarak lebar.',
  },
  {
    id: 'violet',
    pattern:
      /\b(?:text|bg|border|ring|from|to|via)-(?:violet|purple|indigo|fuchsia)-\d{2,3}\b/g,
    message: 'Violet dan turunannya dilarang.',
  },
  {
    id: 'slop-copy',
    pattern: /\bPoint of Sale\b|\bSelamat datang\b|\bSelamat datang\b/g,
    message: 'Ganti copy pemasaran generik dengan bahasa kasir.',
  },
  {
    id: 'punctuation-residue',
    pattern: /·|—|–/g,
    message: 'Hapus titik tengah atau em/en dash dari copy.',
  },
  {
    id: 'emoji-in-ui',
    pattern: EMOJI_TEXT,
    message: 'Emoji hanya boleh sebagai cadangan foto produk, bukan hiasan UI.',
    skipFiles:
      /ProductThumb|CategoryThumb|ProductFormModal|CategoryManagerModal/,
  },
]

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const stat = statSync(full)
    if (stat.isDirectory()) walk(full, files)
    else if (EXTENSIONS.has(full.slice(full.lastIndexOf('.')))) files.push(full)
  }
  return files
}

const problems = []

for (const file of walk(ROOT)) {
  const relativePath = relative(ROOT, file).replaceAll('\\', '/')
  const lines = readFileSync(file, 'utf8').split(/\r?\n/)

  lines.forEach((line, index) => {
    const trimmed = line.trim()
    const isComment =
      trimmed.startsWith('//') ||
      trimmed.startsWith('*') ||
      trimmed.startsWith('/*')

    for (const rule of rules) {
      if (
        rule.id === 'punctuation-residue' &&
        (relativePath.endsWith('.css') || isComment)
      ) {
        continue
      }
      if (rule.skipFiles?.test(relativePath)) continue
      rule.pattern.lastIndex = 0
      const match = rule.pattern.exec(line)
      if (!match) continue
      problems.push({
        file: relativePath,
        line: index + 1,
        rule: rule.id,
        message: rule.message,
        snippet: match[0],
      })
    }
  })
}

if (problems.length === 0) {
  console.log('Design lint bersih.')
  process.exit(0)
}

const byFile = new Map()
for (const problem of problems) {
  const list = byFile.get(problem.file) ?? []
  list.push(problem)
  byFile.set(problem.file, list)
}

for (const [file, list] of byFile) {
  console.error(`\n${file}`)
  for (const problem of list) {
    console.error(
      `  ${problem.line}:${problem.rule}  ${problem.message}  (${problem.snippet})`,
    )
  }
}

console.error(`\n${problems.length} masalah desain ditemukan.`)
process.exit(1)

/**
 * Tolerant parsing of the extraction model's JSON output.
 * Accepts the current object contract {"new":[...],"reinforce":["#id"]} and the
 * legacy plain-array format (treated as all-new). Pure module: no dsh runtime
 * imports, unit-testable in isolation.
 * @module dsh-memory/parse
 */

import type { MemoryCandidate } from './store.ts'

const KINDS = ['decision', 'convention', 'preference', 'fact'] as const

export interface ExtractionOutput {
  new: MemoryCandidate[]
  reinforce: string[]
  supersede: string[]
}

export interface ExtractionParseResult {
  output: ExtractionOutput
  /** True when the response contained a valid JSON object/array payload. */
  parsed: boolean
}

const EMPTY_OUTPUT: ExtractionOutput = { new: [], reinforce: [], supersede: [] }
const CONTRACT_KEYS = ['new', 'reinforce', 'supersede'] as const

export function parseExtraction(text: string): ExtractionOutput {
  return parseExtractionResult(text).output
}

export function parseExtractionResult(text: string): ExtractionParseResult {
  for (const block of fencedBlocks(text)) {
    const hit = parseCandidateJson(block)
    if (hit) return hit
  }
  const hit = parseCandidateJson(text)
  if (hit) return hit
  return { output: { ...EMPTY_OUTPUT }, parsed: false }
}

const MAX_TEXT_CHARS = 400

function parseCandidateJson(text: string): ExtractionParseResult | undefined {
  let legacyMatch: ExtractionOutput | undefined
  let sawAnyObject = false
  for (let start = 0; start < text.length; start++) {
    const open = text[start]
    if (open !== '{' && open !== '[') continue
    const end = findMatchingBracket(text, start)
    if (end === -1) continue
    let parsed: unknown
    try {
      parsed = JSON.parse(text.slice(start, end + 1))
    } catch {
      continue
    }
    start = end
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      sawAnyObject = true
      const record = parsed as Record<string, unknown>
      const keys = Object.keys(record)
      if (keys.length === 0 || CONTRACT_KEYS.some(key => key in record)) {
        return {
          output: {
            new: candidatesOf(record.new),
            reinforce: idsOf(record.reinforce),
            supersede: idsOf(record.supersede),
          },
          parsed: true,
        }
      }
    } else if (Array.isArray(parsed) && legacyMatch === undefined) {
      legacyMatch = { new: candidatesOf(parsed), reinforce: [], supersede: [] }
    }
  }
  if (legacyMatch !== undefined) return { output: legacyMatch, parsed: true }
  if (sawAnyObject) return { output: { ...EMPTY_OUTPUT }, parsed: true }
  return undefined
}

function fencedBlocks(text: string): string[] {
  const blocks: string[] = []
  for (const match of text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)) {
    if (match[1]?.trim()) blocks.push(match[1])
  }
  return blocks
}

function findMatchingBracket(text: string, start: number): number {
  const stack: string[] = []
  let inString = false
  let escaped = false
  for (let i = start; i < text.length; i++) {
    const ch = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') {
      inString = true
    } else if (ch === '{') {
      stack.push('}')
    } else if (ch === '[') {
      stack.push(']')
    } else if (ch === '}' || ch === ']') {
      if (stack.length === 0 || stack[stack.length - 1] !== ch) return -1
      stack.pop()
      if (stack.length === 0) return i
    }
  }
  return -1
}

function candidatesOf(raw: unknown): MemoryCandidate[] {
  if (!Array.isArray(raw)) return []
  const out: MemoryCandidate[] = []
  for (const item of raw) {
    const kind = (item as any)?.kind
    const text = typeof (item as any)?.text === 'string'
      ? (item as any).text.replace(/\s+/g, ' ').trim()
      : ''
    if (text.length >= 4 && (KINDS as readonly string[]).includes(kind)) {
      out.push({ kind, text: text.slice(0, MAX_TEXT_CHARS) })
    }
  }
  return out
}

function idsOf(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((v): v is string => typeof v === 'string')
    .map(v => v.trim().replace(/^#/, ''))
    .filter(v => v.length >= 4)
}

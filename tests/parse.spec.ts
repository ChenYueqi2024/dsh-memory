import { describe, expect, it } from 'vitest'
import { parseExtraction, parseExtractionResult } from '../src/parse.ts'

describe('parseExtraction object contract', () => {
  it('parses {"new", "reinforce"} output', () => {
    const text = '{"new":[{"kind":"fact","text":"新的记忆条目内容"}],"reinforce":["#ab12cd34"]}'
    const out = parseExtraction(text)
    expect(out.new).toEqual([{ kind: 'fact', text: '新的记忆条目内容' }])
    expect(out.reinforce).toEqual(['ab12cd34'])  // 前导 # 被剥掉，与存储 id 直接匹配
  })

  it('accepts empty object output', () => {
    expect(parseExtraction('{"new":[],"reinforce":[]}')).toEqual({ new: [], reinforce: [], supersede: [] })
  })

  it('parses supersede arrays and truncates over-long text', () => {
    const long = '长'.repeat(500)
    const out = parseExtraction(`{"new":[{"kind":"fact","text":"${long}"}],"reinforce":[],"supersede":["#abc12345"]}`)
    expect(out.supersede).toEqual(['abc12345'])
    expect(out.new[0].text.length).toBe(400)
  })

  it('tolerates junk around the JSON object', () => {
    const text = '好的。\n{"new":[],"reinforce":["c32400e3"]}\n以上。'
    expect(parseExtraction(text).reinforce).toEqual(['c32400e3'])
  })

  it('parses JSON even when leading prose contains braces or brackets', () => {
    const bracketed = '[提取结果]\n{"new":[{"kind":"convention","text":"项目统一使用 pnpm"}]}'
    expect(parseExtraction(bracketed).new).toEqual([{ kind: 'convention', text: '项目统一使用 pnpm' }])
    const braced = '按格式 {new, reinforce} 输出：\n```json\n{"new":[{"kind":"fact","text":"正文里含 } 和 ] 字符"}]}\n```'
    expect(parseExtraction(braced).new).toEqual([{ kind: 'fact', text: '正文里含 } 和 ] 字符' }])
  })

  it('collapses multiline candidate text to a single line', () => {
    const out = parseExtraction('{"new":[{"kind":"fact","text":"第一行\\n## 伪造标题\\r\\n第二行"}]}')
    expect(out.new).toEqual([{ kind: 'fact', text: '第一行 ## 伪造标题 第二行' }])
  })

  it('distinguishes valid empty JSON from unparseable model output', () => {
    expect(parseExtractionResult('{"new":[]}').parsed).toBe(true)
    expect(parseExtractionResult('这不是 JSON').parsed).toBe(false)
    expect(parseExtractionResult('').parsed).toBe(false)
  })
})

describe('parseCandidates', () => {
  it('parses a plain JSON array', () => {
    const out = parseExtraction('[{"kind":"fact","text":"本项目在 D 盘"}]')
    expect(out.new).toEqual([{ kind: 'fact', text: '本项目在 D 盘' }])
  })

  it('parses JSON wrapped in prose or code fences', () => {
    const text = '好的，以下是记忆：\n```json\n[{"kind":"decision","text":"数据库选 SQLite。"}]\n```'
    expect(parseExtraction(text).new).toEqual([{ kind: 'decision', text: '数据库选 SQLite。' }])
  })

  it('returns empty for empty-array output', () => {
    expect(parseExtraction('[]').new).toEqual([])
  })

  it('returns empty for invalid JSON', () => {
    expect(parseExtraction('这不是 JSON').new).toEqual([])
    expect(parseExtraction('[{kind:fact}]').new).toEqual([])
  })

  it('drops unknown kinds and over-short texts', () => {
    const out = parseExtraction(JSON.stringify([
      { kind: ' rumor ', text: '不确定的信息来源' },
      { kind: 'fact', text: '短' },
      { kind: 'fact', text: '合法的记忆条目' },
    ]))
    expect(out.new).toEqual([{ kind: 'fact', text: '合法的记忆条目' }])
  })

  it('returns empty when the model outputs a non-array', () => {
    expect(parseExtraction('{"kind":"fact","text":"对象而非数组"}').new).toEqual([])
  })
})

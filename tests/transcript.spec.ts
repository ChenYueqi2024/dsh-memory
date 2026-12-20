import { describe, expect, it } from 'vitest'
import { TranscriptBuffer } from '../src/extractor.ts'

describe('bounded transcript history', () => {
  it('bounds one oversized message and retains its newest text', () => {
    const buffer = new TranscriptBuffer(10)
    buffer.add('user', 'discard this prefix:latest rule')
    expect(buffer.size()).toBe(10)
    expect(buffer.render()).toBe('用户：atest rule')
    expect(buffer.seen).toBe(31)
  })

  it('bounds two large messages rather than exempting the final pair', () => {
    const buffer = new TranscriptBuffer(10)
    buffer.add('user', 'abcdefgh')
    buffer.add('assistant', '12345678')
    expect(buffer.size()).toBe(10)
    expect(buffer.render()).toBe('用户：gh\n\n助手：12345678')
    expect(buffer.seen).toBe(16)
  })

  it('trims a successful extraction tail even within the last message', () => {
    const buffer = new TranscriptBuffer()
    buffer.add('user', 'a'.repeat(20000))
    buffer.keepTail(1600)
    expect(buffer.size()).toBe(1600)
    expect(buffer.seen).toBe(20000)
    buffer.add('assistant', 'new')
    expect(buffer.size()).toBe(1603)
    expect(buffer.seen).toBe(20003)
  })

  it('preserves complete short messages and their roles', () => {
    const buffer = new TranscriptBuffer(10)
    buffer.add('user', 'abc')
    buffer.add('assistant', 'def')
    expect(buffer.render()).toBe('用户：abc\n\n助手：def')
    buffer.keepTail(10)
    expect(buffer.size()).toBe(6)
  })

  it('can discard the full tail without resetting the cumulative cursor', () => {
    const buffer = new TranscriptBuffer(10)
    buffer.add('user', 'abc')
    buffer.keepTail(0)
    expect(buffer.render()).toBe('')
    expect(buffer.size()).toBe(0)
    expect(buffer.seen).toBe(3)
  })

  it('does not leave a broken surrogate at the retained boundary', () => {
    const buffer = new TranscriptBuffer(3)
    buffer.add('user', 'prefix🐳ab')
    expect(buffer.render()).toBe('用户：ab')
    expect(buffer.size()).toBe(2)
  })
})

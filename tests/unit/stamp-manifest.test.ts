import { describe, it, expect } from 'vitest'
import { BUILD_SUFFIX_RE, formatBuildTime, stampDescription } from '../../scripts/stamp-manifest.mjs'

describe('stamp-manifest（TASK-145）', () => {
  it('AC1: formatBuildTime は 0 埋め（地方時）', () => {
    expect(formatBuildTime(new Date(2026, 11, 9, 5, 7))).toBe('2026-12-09 05:07')
  })

  it('AC1: stampDescription は説明の末尾に印を付ける', () => {
    expect(stampDescription('説明。', new Date(2026, 11, 9, 15, 30))).toBe('説明。（ビルド 2026-12-09 15:30）')
  })

  it('AC1: 付け直しでも印は 1 つ（古い印を消す）', () => {
    const first = stampDescription('説明。', new Date(2026, 11, 9, 15, 30))
    const second = stampDescription(first, new Date(2026, 11, 10, 8, 0))
    expect(second).toBe('説明。（ビルド 2026-12-10 08:00）')
    expect((second.match(/ビルド/g) ?? []).length).toBe(1)
  })

  it('AC1: 空の説明は印だけ', () => {
    expect(stampDescription('', new Date(2026, 11, 9, 15, 30))).toBe('（ビルド 2026-12-09 15:30）')
  })

  it('AC1: 末尾に空白のある説明は、印の前の空白を消さない', () => {
    expect(stampDescription('説明。  ', new Date(2026, 11, 9, 15, 30))).toBe('説明。  （ビルド 2026-12-09 15:30）')
  })

  it('AC1: 印に似た文字が途中にあっても、末尾でなければ消さない', () => {
    expect(stampDescription('（ビルド 2026-01-01 00:00）の説明。', new Date(2026, 11, 9, 15, 30))).toBe(
      '（ビルド 2026-01-01 00:00）の説明。（ビルド 2026-12-09 15:30）',
    )
  })

  it('AC1: BUILD_SUFFIX_RE は印の形だけに合う', () => {
    expect(BUILD_SUFFIX_RE.test('x（ビルド 2026-12-09 15:30）')).toBe(true)
    expect(BUILD_SUFFIX_RE.test('x（ビルド 2026-12-09）')).toBe(false)
  })
})

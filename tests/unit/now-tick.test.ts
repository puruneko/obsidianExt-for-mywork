import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { NOW_TICK_MS, msToNextTick, startNowTick, tickKind } from '../../src/obsidian/now-tick'

/** Component の代わり（startNowTick が使う分だけ）。register で積まれた後始末は、呼ぶまで覚える */
function fakeOwner() {
  return {
    registerInterval: vi.fn((id: number) => id),
    register: vi.fn((_cb: () => void) => undefined),
  }
}

describe('now-tick（現在時刻の線を 1 分ごとに動かす。TASK-98）', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('TASK-98 AC1: NOW_TICK_MS は 60000、msToNextTick は分の境目＋500ms（0→60500・59999→501・30000→30500）', () => {
    expect(NOW_TICK_MS).toBe(60_000)
    expect(msToNextTick(0)).toBe(60_500)
    expect(msToNextTick(59_999)).toBe(501)
    expect(msToNextTick(30_000)).toBe(30_500)
    expect(msToNextTick(120_000)).toBe(60_500)
  })

  it('TASK-98 AC2: tickKind は、まだ描いていない（null）と同じ日なら now、日付が変わったら refresh（年またぎも）', () => {
    expect(tickKind(null, '2026-11-29')).toBe('now')
    expect(tickKind('2026-11-29', '2026-11-29')).toBe('now')
    expect(tickKind('2026-11-29', '2026-11-30')).toBe('refresh')
    expect(tickKind('2026-12-31', '2027-01-01')).toBe('refresh')
  })

  it('TASK-98 AC3: 59 秒（次の境目まで 1500ms）から始めると、1499ms では呼ばれず、1500ms で 1 回（registerInterval は 1 回）、さらに 60000ms で 2 回', async () => {
    const owner = fakeOwner()
    const cb = vi.fn()
    startNowTick(owner, cb, 59_000)
    await vi.advanceTimersByTimeAsync(1_499)
    expect(cb).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(cb).toHaveBeenCalledTimes(1)
    expect(owner.registerInterval).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(NOW_TICK_MS)
    expect(cb).toHaveBeenCalledTimes(2)
  })

  it('TASK-98 AC3b: register に渡した後始末を最初の呼び出しの前に呼ぶと、cb は呼ばれない（ビューを閉じたら止まる）', async () => {
    const owner = fakeOwner()
    const cb = vi.fn()
    startNowTick(owner, cb, 0)
    const cleanup = owner.register.mock.calls[0][0]
    cleanup()
    await vi.advanceTimersByTimeAsync(60_500)
    expect(cb).not.toHaveBeenCalled()
  })
})

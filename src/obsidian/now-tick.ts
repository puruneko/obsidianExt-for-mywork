/** 現在時刻の線を動かす間隔（ミリ秒）。要望の「内部で変数化」（2026-11-29）。設定にはしない */
export const NOW_TICK_MS = 60_000

/** 分の境目より少し後に動かす余裕（notifier.ts と同じ 500ms） */
const MARGIN_MS = 500

/** nowMs（Date.now() の値）から、次の分の境目＋余裕までのミリ秒（500〜60_500） */
export function msToNextTick(nowMs: number): number {
  return NOW_TICK_MS - (nowMs % NOW_TICK_MS) + MARGIN_MS
}

/**
 * 1 分ごとにすること: 日付が変わっていれば 'refresh'（今日・持ち越しが変わる）、同じ日なら 'now'（線だけ動かす）。
 * shownToday は、ビューが最後に描いた今日（まだ描いていないときは null）。
 */
export function tickKind(shownToday: string | null, today: string): 'refresh' | 'now' {
  return shownToday !== null && shownToday !== today ? 'refresh' : 'now'
}

/**
 * ビュー（Component）に、分の境目にそろえた 1 分ごとの呼び出しを付ける。ビューを閉じると止まる。
 * 最初の呼び出しは次の分の境目＋余裕、そのあとは 60 秒ごと。
 */
export function startNowTick(
  owner: { registerInterval(id: number): number; register(cb: () => void): void },
  onTick: () => void,
  nowMs = Date.now(),
): void {
  const first = window.setTimeout(() => {
    onTick()
    owner.registerInterval(window.setInterval(onTick, NOW_TICK_MS))
  }, msToNextTick(nowMs))
  owner.register(() => window.clearTimeout(first))
}

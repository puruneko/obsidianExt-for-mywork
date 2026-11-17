// カレンダーの右クリックでコピーする md の文字と、貼ったときの字下げ合わせ（doc-20 の 1.6）。Obsidian に触れない。

/** time＝時間の文字だけ。quick＝`##小タスク` のタスク 1 行（小タスク枠ではない） */
export type ClipKind = 'time' | 'work' | 'meeting' | 'block' | 'remind' | 'quick'

/** コピーする文字の元になる時間（11/11 16:00〜16:30 なら date '2026-11-11'・start '16:00'・end '16:30'） */
export interface ClipSlot {
  date: string
  start: string
  end: string
}

/**
 * 選んだ時間を @実施日時 にした md の文字（doc-20 の 1.6 の表）。
 * リマインドは始まりの時刻の一瞬（T16:00）、ほかは時刻の範囲（T16:00/16:30）。
 * time は、範囲の文字だけの 1 行（行の記号も @実施日時: も付けない。メタ行の後ろに貼る用）。
 */
export function clipText(kind: ClipKind, slot: ClipSlot): string {
  const range = `${slot.date}T${slot.start}/${slot.end}`
  switch (kind) {
    case 'time':
      return range
    case 'work':
      return `- [ ] \n  - @実施日時: ${range}`
    case 'meeting':
      return `- [ ]  ##会議\n  - @実施日時: ${range}\n  - @関係者: `
    case 'block':
      return `-  ##枠\n  - @実施日時: ${range}`
    case 'remind':
      return `- [ ]  ##リマインド\n  - @実施日時: ${slot.date}T${slot.start}`
    case 'quick':
      return `- [ ]  ##小タスク\n  - @実施日時: ${range}`
  }
}

/**
 * 小タスク枠の md の行（題は「小タスク枠」）。右クリックの「小タスク枠を追加」（M14 の TASK-54）が、md に直接足すときに使う。
 * 小タスクの 1 行（clipText の quick）とは別もの。
 */
export function quickSlotLines(slot: ClipSlot): string[] {
  return ['- 小タスク枠 ##小タスク枠', `  - @実施日時: ${slot.date}T${slot.start}/${slot.end}`]
}

/**
 * 貼ったときの字下げ合わせ。貼った文字が最後に写した文字（lastClip）と同じで、カーソルの行の
 * カーソルより前（before）が空白だけなら、2 行目からその空白を足し、カーソルを題の位置に置く。
 * 題の位置は、1 行目の `- [ ] ` の後。会議・リマインド・小タスク・枠は `##` の前の空白の位置（cursorOffset は 1 行目の頭から）。
 * 時間（time）は 1 行の文字なので覚えない（呼ぶ側が lastClip に入れない）。ふつうに貼る。
 * 同じでない・行の途中（空白でない文字がある）ときは null（ふつうに貼る）。
 */
export function pasteAdjust(pasted: string, lastClip: string | null, before: string): { text: string; cursorOffset: number } | null {
  if (lastClip === null || pasted !== lastClip) return null
  if (!/^[ \t]*$/.test(before)) return null
  const lines = pasted.split('\n')
  const first = lines[0]
  const text = [first, ...lines.slice(1).map((l) => before + l)].join('\n')
  const tag = first.indexOf('##')
  const cursorOffset = tag > 0 ? tag - 1 : first.length
  return { text, cursorOffset }
}

// 会議メモの文字・ID・ファイルの名前（Obsidian に触れない。単体テストする）。言葉と形は doc-20 の 1.10（元の spec の B1）。

/** 'YYYY-MM-DD' → 'M/D'（11/12） */
export function monthDay(date: string): string {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`
}

export interface MeetingNoteInput {
  title: string
  /** `@実施日時` の値の文字（例 `2026-11-12T10:00/11:30`）。見出しの日付は、この始まりの日 */
  schedule: string
  people: string[]
  /** `@EVENT` の値。なければ null（もとの会議がない会議メモは `@EVENT` を書かない） */
  event: string | null
  /** 案件へのリンク（`[[社内システム#新基幹システム導入|新基幹システム導入]]`）。なければ null（`- 案件：` だけ） */
  projectLink: string | null
}

/**
 * 会議メモの文字（B1 の 4・モック 11）。見出し 1 に ##会議、頭に @実施日時・@関係者・（@EVENT）・案件のリンク、
 * 見出しは 準備・メモ（#MTGメモ）・決まったこと・宿題。関係者が空なら `- @関係者:` だけ。
 */
export function meetingNoteText(o: MeetingNoteInput): string {
  const lines = [
    `# ${monthDay(o.schedule.slice(0, 10))} ${o.title} ##会議`,
    `- @実施日時: ${o.schedule}`,
    o.people.length > 0 ? `- @関係者: ${o.people.join('、')}` : '- @関係者:',
  ]
  if (o.event !== null) lines.push(`- @EVENT: ${o.event}`)
  lines.push(
    `- 案件：${o.projectLink ?? ''}`,
    '',
    '## 準備',
    '- 話す：',
    '- 聞く：',
    '',
    '## メモ #MTGメモ',
    '',
    '## 決まったこと',
    '',
    '## 宿題',
    '',
  )
  return lines.join('\n')
}

const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789'

/**
 * md の会議の行から会議メモを作るときの ID：`md-<YYYYMMDDHHmm>-<4 けたの英数字>`（作った時刻と乱数）。
 * now は 'YYYY-MM-DDTHH:MM'。乱数（0 以上 1 未満）は引数で渡す。
 */
export function newEventId(now: string, rand: () => number): string {
  const stamp = now.slice(0, 16).replace(/[-T:]/g, '')
  let tail = ''
  for (let i = 0; i < 4; i += 1) tail += ID_CHARS[Math.min(ID_CHARS.length - 1, Math.floor(rand() * ID_CHARS.length))]
  return `md-${stamp}-${tail}`
}

/**
 * 会議メモのファイルのパス：`<会議フォルダ><YYYY-MM-DD> <件名>.md`。
 * 件名の `/ \ : * ? " < > |` は `-` にする。前後の空白を除き、空なら「会議」。同じ名前があれば ` (2)`・` (3)`… を付ける。
 */
export function meetingFileName(date: string, title: string, exists: (path: string) => boolean, folder: string): string {
  const safe = title.replace(/[/\\:*?"<>|]/g, '-').trim() || '会議'
  const dir = folder === '' || folder.endsWith('/') ? folder : `${folder}/`
  const base = `${dir}${date} ${safe}`
  let path = `${base}.md`
  for (let n = 2; exists(path); n += 1) path = `${base} (${n}).md`
  return path
}

/**
 * 実施日時のない会議の行のときの `@実施日時`：いま（'YYYY-MM-DDTHH:MM'）を 15 分刻みで切り下げた時刻から 1 時間
 * （例 10:40 → `2026-11-10T10:30/11:30`）。終わりが 24 時を超えるときは 23:59 までにする。
 */
export function defaultMeetingSchedule(now: string): string {
  const minutes = Number(now.slice(11, 13)) * 60 + Math.floor(Number(now.slice(14, 16)) / 15) * 15
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  const end = Math.min(minutes + 60, 23 * 60 + 59)
  return `${now.slice(0, 10)}T${hhmm(minutes)}/${hhmm(end)}`
}

/** 案件ファイルのパスから、リンクに書く名前（フォルダと .md を除く） */
export function shelfLinkName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1).replace(/\.md$/, '')
}

/** 案件へのリンク（`[[<案件ファイル>#<案件名>|<案件名>]]`）。ファイル名の案件（file が true。H1 のないファイル）は `[[<案件ファイル>]]`（仮定-X7） */
export function projectLinkOf(shelfPath: string, projectName: string, file = false): string {
  if (file) return `[[${shelfLinkName(shelfPath)}]]`
  return `[[${shelfLinkName(shelfPath)}#${projectName}|${projectName}]]`
}

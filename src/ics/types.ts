// ICS の予定の形（doc-21 の 3.6）。読み込み・展開は TASK-21・22 で作る。ここは、カレンダーへの橋渡しが受け取る形だけ。
export interface IcsEvent {
  uid: string
  title: string
  /** 'YYYY-MM-DDTHH:MM'（PC のタイムゾーンの時刻）。終日なら 'YYYY-MM-DD' */
  start: string
  /** start と同じ形。終日なら含む日。なければ null */
  end: string | null
  allDay: boolean
  location: string
  attendees: string[]
  sourceFile: string
  sourceTime: number
}

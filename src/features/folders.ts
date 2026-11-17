// 作るときに選ぶフォルダの決まり（Obsidian に触れない。単体テストする）。
// 案件・会議・週報の置き場所は設定にせず、作るたびに選び、前に選んだフォルダを plugin.memory に覚える（TASK-51）。

/** 覚える鍵（値は Vault の中のフォルダのパス。末尾に `/`。Vault の直下は ''） */
export const FOLDER_KEYS = {
  project: 'folder.project',
  meeting: 'folder.meeting',
  weekly: 'folder.weekly',
} as const

/** Vault の直下を指すときの表示の文字 */
export const ROOT_FOLDER_LABEL = '（Vault の直下）'

/** フォルダの表示の文字（`総務/`。Vault の直下は `（Vault の直下）`） */
export function folderLabel(folder: string): string {
  return folder === '' ? ROOT_FOLDER_LABEL : folder
}

/** フォルダのパスを「末尾に `/`」の形にそろえる（'' は ''。先頭の `/` は除く） */
export function normalizeFolderPath(raw: string): string {
  const t = raw.trim().replace(/^\/+/, '').replace(/\/+$/, '')
  return t === '' ? '' : `${t}/`
}

/**
 * フォルダの候補の並び：いちばん上に Vault の直下（''）、あとはパスの順。
 * folders は Vault のフォルダのパス（末尾の `/` はあってもなくてもよい。空・重なりは除く）。
 */
export function folderChoices(folders: readonly string[]): string[] {
  const set = new Set<string>()
  for (const f of folders) {
    const n = normalizeFolderPath(f)
    if (n !== '') set.add(n)
  }
  return ['', ...[...set].sort()]
}

/** 覚えた値を、フォルダのパスとして読む（文字でなければ null）。存在の確認は呼ぶ側 */
export function parseRememberedFolder(v: unknown): string | null {
  return typeof v === 'string' ? normalizeFolderPath(v) : null
}

/** 新しい案件ファイルの、できるパスの文字（`総務/イベント.md ができます`）。名前が使えないときは null */
export function pathPreview(path: string): string {
  return `${path} ができます`
}

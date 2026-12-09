import type { MetaOwner, ProjectNode } from 'mywork-md-parser'

/**
 * 案件のプロパティ（@緊急度 など）を書くときの持ち主。H1 のある案件は見出し、H1 のないファイル（ファイル名が案件）は
 * ファイルの先頭のメタ行（`{ file: true }`。parser M97）。
 */
export function projectOwnerOf(p: Pick<ProjectNode, 'heading'>): MetaOwner {
  return p.heading === null ? { file: true } : { heading: p.heading }
}

export const FILE_PROJECT_MILESTONE_MESSAGE = 'ファイル名の案件には区切りを足せません（見出し 1 の案件で使えます）'

/** 区切りを足す先の見出しの番号。ファイル名の案件（見出しがない）は足せない（断りの文を返す。TASK-156。仮定-X5） */
export function milestoneHeadingOf(p: Pick<ProjectNode, 'heading'>): { ok: true; heading: number } | { ok: false; message: string } {
  return p.heading === null ? { ok: false, message: FILE_PROJECT_MILESTONE_MESSAGE } : { ok: true, heading: p.heading }
}

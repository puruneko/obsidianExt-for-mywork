import type { MetaOwner, ProjectNode } from 'mywork-md-parser'

/**
 * 案件のプロパティ（@緊急度 など）を書くときの持ち主。H1 のある案件は見出し、H1 のないファイル（ファイル名が案件）は
 * ファイルの先頭のメタ行（`{ file: true }`。parser M97）。
 */
export function projectOwnerOf(p: Pick<ProjectNode, 'heading'>): MetaOwner {
  return p.heading === null ? { file: true } : { heading: p.heading }
}

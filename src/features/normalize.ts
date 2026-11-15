// 書き方をそろえる：Vault 全体で、古い書き方の直し方が 1 つに決まるものを探す（Obsidian に触れない）。
import { planNormalize, type NormalizeEdit, type VaultIndex } from 'mywork-md-parser'

export interface NormalizePlan {
  path: string
  edits: NormalizeEdit[]
}

/**
 * 索引の全部の md を、パスの順に planNormalize にかけ、候補のあるファイルだけを返す。
 * 候補は行の番号の順（planNormalize の順のまま）。
 */
export function planNormalizeAll(index: VaultIndex): NormalizePlan[] {
  const plans: NormalizePlan[] = []
  for (const path of index.paths()) {
    const doc = index.doc(path)
    if (!doc) continue
    const edits = planNormalize(doc)
    if (edits.length > 0) plans.push({ path, edits })
  }
  return plans
}

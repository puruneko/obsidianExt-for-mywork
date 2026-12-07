---
id: TASK-137
title: ピックアップの並べ替え（@pickup の振り直し）と ✕（@pickup の行を消す）を md に書く
status: To Do
assignee: []
created_date: '2026-12-07 15:30'
updated_date: '2026-12-07 15:30'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:4'
  - 'model:haiku-medium'
milestone: m-45
dependencies:
  - TASK-136
references:
  - doc-34
  - src/obsidian/views/DashboardView.ts
  - src/obsidian/apply.ts
  - src/features/pickup.ts
  - >-
    ../markdownParser-for-mywork/project/docs/plans/doc-29 -
    plan-007_parser-pickup-request-20261207.md
priority: high
ordinal: 137000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: ダッシュボードのピックアップのタブで、カードを並べ替えた（`onPickupReorder`）・右端の ✕ を押した（`onPickupRemove`）とき、md の `@pickup: N` を書き換える。並べ替えは parser の `renumberPickups`（1…n に振り直し・重なりも詰め直す）、削除は `setProperty(…, 'pickup', null)`。書き込みの入口は既存の `applyToFile`（開いていれば Ctrl+Z で戻せる）。見本は緊急度の `changeUrgency`（`DashboardView.ts` 270 行付近）と優先度の `reorder`（240 行付近）。設計は doc-34。

**着手の前に確かめること**（違っていたら止めて実装メモに書く）:
- TASK-136 が Done。`grep -c "toPickupVM" src/bridge/dashboard.ts src/obsidian/views/DashboardView.ts` が 2 つとも 1 以上。parser の dist に `renumberPickups` がある: `grep -c "renumberPickups" ../markdownParser-for-mywork/dist/views/pickup.d.ts` が 1 以上。dashboard の dist に `onPickupReorder`・`onPickupRemove` がある: `grep -c "onPickupRemove" ../dashboard-for-mywork/dist/types.d.ts` が 1 以上。
- `grep -n "private async reorder\|private async changeUrgency" src/obsidian/views/DashboardView.ts` が 240・272 行付近。`grep -n "onUrgencyChange" src/obsidian/views/DashboardView.ts` が `buildProps` の 1 件（175 行付近）。
- `ls src/features/pickup.ts tests/unit/pickup.test.ts` が「ない」。

**変える前と後**:
- 新しいファイル `src/features/pickup.ts`（純粋。Obsidian に触れない）:
  ```ts
  import { parseTaskKey } from '../bridge/dashboard'
  import type { MdDocument, MetaOwner } from 'mywork-md-parser'

  /** ダッシュボードが返す id（`<パス>#<行>`）の一覧を `{ path, line }` の一覧にする。形の違う id は捨てる。同じ id は最初の 1 つだけ */
  export function pickupRefsOf(ids: string[]): { path: string; line: number }[]

  /** 行（0 始まり）の持ち主: その行が見出しなら `{ heading: <index> }`、項目（タスク・リスト）なら `{ item: <id> }`、どちらでもなければ null。見出しを先に見る */
  export function pickupOwnerAt(doc: MdDocument, line: number): MetaOwner | null
  ```
  `pickupRefsOf` は `ids` を順に `parseTaskKey` し、`null` は捨て、同じ `path#line` の 2 つ目は捨てる。`pickupOwnerAt` は `doc.headings.find((h) => h.line === line)` があれば `{ heading: h.index }`、なければ `doc.items.find((i) => i.line === line && (i.role === 'task' || i.role === 'item'))` があれば `{ item: i.id }`、なければ `null`。
- `src/obsidian/views/DashboardView.ts`:
  - import: `'mywork-md-parser'` の import（8 行）に `renumberPickups` を足す。`import { pickupOwnerAt, pickupRefsOf } from '../../features/pickup'`（`inboxOf` の import の次の行）。
  - `buildProps` の `onUrgencyChange: …`（175 行付近）の次の行に `onPickupReorder: (ids: string[]) => void this.reorderPickups(ids),` ・ `onPickupRemove: (id: string) => void this.removePickup(id),`。
  - クラスに 2 つのメソッド（`changeUrgency` の後ろに）:
    ```ts
    /** ピックアップのカードを並べ替えたあと：@pickup を 1…n に振り直し、ファイルごとに書き換える（重なった数も詰める） */
    private async reorderPickups(ids: string[]): Promise<void> {
      try {
        for (const [path, changes] of renumberPickups(this.plugin.index.index, pickupRefsOf(ids))) {
          await applyToFile(this.app, path, changes)
        }
      } finally {
        // 書き換えがなくても・失敗しても、並びを今の md の値に描き直す（部品は、受けた側が差し替えるまで滑った並びを戻さない）
        this.refresh()
      }
    }

    /** ピックアップの ✕：その持ち主の @pickup の行を消す（ほかの @pickup の番号は詰めない）。持ち主が見つからなければ何も書かない */
    private async removePickup(id: string): Promise<void> {
      try {
        const ref = parseTaskKey(id)
        if (!ref) return
        const text = await readCurrentText(this.app, ref.path)
        if (text === null) return
        const doc = parseDocument(text, ref.path)
        const owner = pickupOwnerAt(doc, ref.line)
        if (!owner) return
        await applyToFile(this.app, ref.path, setProperty(doc, owner, 'pickup', null))
      } finally {
        this.refresh()
      }
    }
    ```

**データの流れ**: dashboard が `onPickupReorder(['案件/a.md#3', '案件/a.md#1'])`（全部の id の新しい並び）→ `pickupRefsOf` → `renumberPickups(index, refs)` → `Map<path, TextChange[]>` → `applyToFile` → 索引が変わる → `refresh` → `pickup` を渡し直す。`onPickupRemove('案件/a.md#3')` → 現在の文字を読む → `setProperty(doc, owner, 'pickup', null)` → `applyToFile`。

**場合分け**（`pickupRefsOf`・`pickupOwnerAt`）:

| 呼び出し | 結果 |
|---|---|
| `pickupRefsOf(['案件/a.md#4', '案件/a.md#1'])` | `[{path:'案件/a.md',line:4},{path:'案件/a.md',line:1}]` |
| `pickupRefsOf(['x', '案件/a.md#-1', '案件/a.md#2', '案件/a.md#2'])` | `[{path:'案件/a.md',line:2}]`（形が違うものと 2 つ目の重なりは捨てる） |
| `pickupRefsOf([])` | `[]` |
| `pickupOwnerAt(doc, 見出しの行)` | `{ heading: <index> }` |
| `pickupOwnerAt(doc, タスクの行)`・リストの項目の行 | `{ item: <id> }` |
| `pickupOwnerAt(doc, メタ行の行)`・空行・範囲外 | `null` |

書き込みの結果の例（`案件/a.md` = `# 案件A\n## 要件\n- @pickup: 2\n- [ ] 見積\n  - @pickup: 1\n`。見積 line 3・要件 line 1）:
- `onPickupReorder(['案件/a.md#1', '案件/a.md#3'])`（要件 → 見積）→ md が `# 案件A\n## 要件\n- @pickup: 1\n- [ ] 見積\n  - @pickup: 2\n`。
- `onPickupReorder(['案件/a.md#3', '案件/a.md#1'])`（今のまま）→ md は変わらない（変更なし）。
- `onPickupRemove('案件/a.md#3')` → `# 案件A\n## 要件\n- @pickup: 2\n- [ ] 見積\n`（`@pickup: 2` は 1 に詰めない）。
- `onPickupRemove('案件/a.md#99')`（行がもうない）→ md は変わらない・知らせも出さない（描き直すだけ）。

**テストの例**: `tests/unit/pickup.test.ts` を新しく作る。(1) 上の表の `pickupRefsOf` 3 行・`pickupOwnerAt` 3 行（`parseDocument(md, '案件/a.md')`）。(2) 書き込みの例を、`VaultIndex` に `案件/a.md` を入れ、`renumberPickups(index, pickupRefsOf(ids))` の結果を `applyChanges(doc.text, map.get('案件/a.md')!)` で md にして `toBe`、削除は `applyChanges(doc.text, setProperty(doc, pickupOwnerAt(doc, 3)!, 'pickup', null))`。Obsidian の部分（`DashboardView` の 2 つのメソッド）は単体では動かさない（実機 E2E は TASK-140）。

**守ること**: 優先度・緊急度の既存の `reorder`・`changeUrgency` を変えない。書き込みは `applyToFile` だけ（`vault.modify` を直接呼ばない）。`dashboard` の `onPickupDrop` はこの task では配線しない（TASK-138）。`main.js`・`styles.css`・`dist/` はコミットしない。

**範囲の外**: 落とし先（TASK-138）・実機 E2E（TASK-140。実機の動きの確かめ）・「@pickup の番号の穴を詰める」（削除では詰めない。仮定-X3）。

**読むカード**: governance-005 の T0・T2。
**参照**: doc-34 ／ `DashboardView.ts` の `reorder`・`changeUrgency`（見本）／ parser doc-29 の 1 章。
**難易度・モデル**: 実装 3 ／ レビュー 4。推奨 実装 Haiku 5.5（medium）／ レビュー Sonnet 5.5（low）。理由: 見本の写しと純粋な関数 2 つ。書き込みの順序（`finally` で描き直す）は見本のとおり。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 単体: `pickupRefsOf(['案件/a.md#4','案件/a.md#1'])` が `[{path:'案件/a.md',line:4},{path:'案件/a.md',line:1}]`。形の違う id（`'x'`・`'案件/a.md#-1'`）と重なった id は捨てる。`[]` は `[]`
- [ ] #2 単体: `pickupOwnerAt` が見出しの行で `{ heading: <index> }`・タスクの行とリストの項目の行で `{ item: <id> }`・メタ行・空行・範囲外で `null`
- [ ] #3 単体: `案件/a.md` = `# 案件A\n## 要件\n- @pickup: 2\n- [ ] 見積\n  - @pickup: 1\n` で、並べ替え `['案件/a.md#1','案件/a.md#3']` を `renumberPickups(index, pickupRefsOf(ids))` に渡すと md が `…## 要件\n- @pickup: 1\n- [ ] 見積\n  - @pickup: 2\n` になり、今の並び `['案件/a.md#3','案件/a.md#1']` は変更なし
- [ ] #4 単体: 削除の書き込み `setProperty(doc, pickupOwnerAt(doc, 3)!, 'pickup', null)` で見積の `@pickup: 1` の行だけが消え、要件の `@pickup: 2` は 2 のまま（詰めない）。行が範囲外（`pickupOwnerAt(doc, 99)`）は null で何も書かない
- [ ] #5 静的: `buildProps` に `onPickupReorder`・`onPickupRemove` がある（`grep -c "onPickupReorder\|onPickupRemove" src/obsidian/views/DashboardView.ts` が 4 以上）。`reorderPickups`・`removePickup` の書き込みが `applyToFile` を通り、`finally` で `this.refresh()` している
- [ ] #6 静的: `npm run check`・`npm run test:unit`（全件）が終了コード 0（件数は着手のときより減らない）。優先度・緊急度の既存のテストが置き換えなしで通る
<!-- AC:END -->

---
id: TASK-138
title: ダッシュボードのタブへ落とされたエディタの行の持ち主に @pickup を足す（onPickupDrop の受け口）
status: Done
assignee: []
created_date: '2026-12-07 15:30'
updated_date: '2026-12-07 17:33'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
  - 'model:sonnet-low'
  - 'review:approved'
milestone: m-45
dependencies:
  - TASK-137
references:
  - doc-34
  - src/obsidian/external-drop.ts
  - src/features/external-drop.ts
  - src/features/pickup.ts
  - src/obsidian/views/DashboardView.ts
  - tests/unit/external-drop.test.ts
priority: high
ordinal: 138000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望「エディタからダッシュボードの『ピックアップ』タブに DnD すると、そのタスクやセクション・案件がピックアップタブに表示される」の、書き込みの側。dashboard（M90）がタブ「ピックアップ」への drop で `onPickupDrop()` を出す。使う側（この repo）は、**エディタで選んだ文字のドラッグを覚えている `dragMemory`**（`registerDragMemory`。カレンダー・ガントへの DnD と同じ仕組み）から、その行の持ち主（タスク・リスト・見出し）に `@pickup: N`（N は今の最大＋1）を 1 回の変更で書く。**日時ヘルパーのような小窓は出さない**。設計は doc-34。見本は `handleExternalDrop`（`src/obsidian/external-drop.ts` 17 行）と `decideDrop`（`src/features/external-drop.ts` 88 行）。

**着手の前に確かめること**（違っていたら止めて実装メモに書く）:
- TASK-137 が Done。`ls src/features/pickup.ts` がある。`grep -n "pickupOwnerAt\|pickupRefsOf" src/features/pickup.ts` が 2 件。dashboard の dist に `onPickupDrop` がある: `grep -c "onPickupDrop" ../dashboard-for-mywork/dist/types.d.ts` が 1 以上。parser の dist に `nextPickupOrder` がある: `grep -c "nextPickupOrder" ../markdownParser-for-mywork/dist/views/pickup.d.ts` が 1 以上。
- `grep -n "export async function handleExternalDrop\|export function registerDragMemory" src/obsidian/external-drop.ts` が 17・46 行付近。`grep -n "export function decideDrop\|export class DragMemoryStore\|export interface DragMemory" src/features/external-drop.ts` が 3 件。`grep -n "onPickupDrop" src/obsidian/views/DashboardView.ts` が 0 件。
- `ls src/obsidian/pickup-drop.ts tests/unit/pickup-drop.test.ts` が「ない」。

**変える前と後**:
- `src/features/pickup.ts`（TASK-137 で作ったファイル）に足す（純粋）:
  ```ts
  import { headingAtLine, nextPickupOrder, ownerItemOfLine, setProperty, type ItemNode, type MdDocument, type MetaOwner, type TextChange, type VaultIndex } from 'mywork-md-parser'
  import type { DragMemory } from './external-drop'

  export const MSG_NO_DRAG_PICKUP = 'エディタで文字を選んで、そのままドラッグしてください'
  export const MSG_NOT_PICKUP = 'タスク・リスト・見出しの行を選んでください'
  export const MSG_ALREADY_PICKUP = 'すでにピックアップに入っています'
  export const MSG_ADDED_PICKUP = 'ピックアップに足しました'

  /** 行（0 始まり）の持ち主。タスク・ふつうの項目（子のメタ行・メモの行は親をたどる）なら項目、なければ見出し（全レベル。直下のメタ行を含む）。raw の配下・どこにも属さない行は null。line は持ち主の行 */
  export function pickupOwnerOfLine(doc: MdDocument, line: number): { owner: MetaOwner; line: number } | null

  export type PickupDropDecision = { type: 'write'; changes: TextChange[]; ownerLine: number } | { type: 'notice'; message: string }

  /** 落としたときの判定。順: 覚えたドラッグがない → 持ち主がない → すでに @pickup がある → 書く。next は書く番号（nextPickupOrder の値） */
  export function decidePickupDrop(mem: DragMemory | null, doc: MdDocument | null, line: number, next: number): PickupDropDecision
  ```
  - `pickupOwnerOfLine`: `ownerOfLine`（`features/external-drop.ts` 54 行）と同じ形で、(1) `ownerItemOfLine(doc, line)` から、`role` が `'task'` か `'item'` になるまで `parent` をたどる（`doc.items.find((i) => i.id === parentId)`）。見つかった項目が `raw` なら `null`、そうでなければ `{ owner: { item: item.id }, line: item.line }`。(2) 項目がなければ `headingAtLine(doc, line)`。見つかり、`raw` でなければ `{ owner: { heading: h.index }, line: h.line }`（**見出しのレベルは問わない**。`ownerOfLine` は見出し 1 だけだが、ここは全レベル）。(3) どちらもなければ `null`。
  - `decidePickupDrop`: `!mem || !doc` → `{ type: 'notice', message: MSG_NO_DRAG_PICKUP }`。`found = pickupOwnerOfLine(doc, line)` が `null` → `MSG_NOT_PICKUP`。持ち主がすでに有効な `@pickup` を持つ（項目なら `doc.items[owner.item].props.pickup`・見出しなら `doc.headings[owner.heading].props.pickup` があり、`valid` かつ `typeof value === 'number'`）→ `MSG_ALREADY_PICKUP`（**md は 1 文字も変えない**）。それ以外は `{ type: 'write', changes: setProperty(doc, found.owner, 'pickup', String(next)), ownerLine: found.line }`。`changes` が空（`[]`）のときは `MSG_NOT_PICKUP` の notice。
- 新しいファイル `src/obsidian/pickup-drop.ts`（`src/obsidian/external-drop.ts` の `handleExternalDrop` が見本。**ヘルパーは開かず、エディタを前に出さない**）:
  ```ts
  /** ダッシュボードのタブ「ピックアップ」にエディタの文字が落とされたとき（onPickupDrop）。覚えたドラッグの行の持ち主に @pickup を 1 回の変更で書く */
  export async function handlePickupDrop(plugin: MyworkPlugin): Promise<void>
  ```
  手順: (1) `mem = plugin.dragMemory.get()`。なければ `new Notice(MSG_NO_DRAG_PICKUP)` で終わる。(2) `text = await readCurrentText(plugin.app, mem.path)`。`null` なら `MSG_NO_DRAG_PICKUP` で終わる。(3) 選んだ文字がまだ同じ場所にあるか: `unchanged = mem.to <= text.length && mem.from <= mem.to && text.slice(mem.from, mem.to) === mem.text`。`unchanged` なら `line` は `text.slice(0, mem.from)` の改行（`\n`）の数（0 始まりの行）、そうでなければ `mem.line`。(4) `doc = parseDocument(text, mem.path)`・`next = nextPickupOrder(plugin.index.index)`。(5) `decision = decidePickupDrop(mem, doc, line, next)`。`notice` なら `new Notice(decision.message)` で終わる。(6) `write` なら `await applyToFile(plugin.app, mem.path, decision.changes)`（1 回の変更。開いていれば Ctrl+Z 1 回で戻る）→ `new Notice(MSG_ADDED_PICKUP, 2000)`。
- `src/obsidian/views/DashboardView.ts`: `import { handlePickupDrop } from '../pickup-drop'`。`buildProps` の `onPickupRemove: …`（TASK-137 で足した行）の次の行に `onPickupDrop: () => void handlePickupDrop(this.plugin),`。

**データの流れ**: エディタで文字を選んでドラッグ → `registerDragMemory`（既存）が `dragMemory` に覚える → ダッシュボードのタブ「ピックアップ」に drop → dashboard が `onPickupDrop()` → `handlePickupDrop` → `decidePickupDrop` → `applyToFile` → 索引が変わる → `pickup` が渡し直され、カードが増える。

**場合分け**（`decidePickupDrop(mem, doc, line, next)`。`doc` は `# 案件A\n- @優先度: 1\n## 要件\n- [ ] 見積\n- リスト\n- メモ文\n` から作る。0 始まりの行: 案件A=0・優先度=1・要件=2・見積=3・リスト=4・メモ文=5。`next` は 3）:

| line | 結果 |
|---|---|
| 3（タスク「見積」） | `write`・`ownerLine: 3`・変更を適用すると `…- [ ] 見積\n  - @pickup: 3\n…`（タスクの子の字下げ 2 つ） |
| 4（リスト「リスト」） | `write`・`ownerLine: 4`（リストの項目にも `  - @pickup: 3`） |
| 2（見出し 2「要件」） | `write`・`ownerLine: 2`・`## 要件\n- @pickup: 3\n- [ ] 見積…`（見出しの直下） |
| 0（見出し 1「案件A」） | `write`・`ownerLine: 0`・`- @優先度: 1` の次に `- @pickup: 3`（優先度のあと・通知の前の並び） |
| 1（メタ行 `- @優先度: 1`） | 見出し 1 の直下のメタ行。持ち主は見出し 1（`ownerItemOfLine` が親をたどって見出しへ。親のないメタ行は `headingAtLine`）。`write`・`ownerLine: 0` |
| 範囲外の行（99） | `MSG_NOT_PICKUP` の `notice` |
| `mem` が `null` | `MSG_NO_DRAG_PICKUP` の `notice` |
| すでに `@pickup: 1` のあるタスク | `MSG_ALREADY_PICKUP` の `notice`。md は変えない |
| `@pickup: abc`（無効）のあるタスク | 無効は「ない」と同じ扱い。`setProperty` が `abc` を `3` に書き換える（`write`） |
| ##raw の配下の行 | `MSG_NOT_PICKUP` の `notice` |

**テストの例**: `tests/unit/pickup-drop.test.ts`（新）に `describe('ピックアップへの落とし先（TASK-138）')`。`mem` は `{ path: '案件/a.md', from: 0, to: 1, line: <行>, text: 'x' }` を使う。上の表を 1 行 1 つの `it`（`decidePickupDrop(mem, parseDocument(md, '案件/a.md'), line, 3)` → `write` は `applyChanges(md, decision.changes)` を `toBe`、`notice` は `toEqual({ type: 'notice', message: … })`）。メタ行の行（line 1）の持ち主は実際に動かして確かめ、表と違うときは、実際の値を実装メモに書き、**テストは実際の値に合わせる**（表の方を直さず、実装メモに理由を 1 行）。`pickupOwnerOfLine` の単体は上の表で足りる。

**守ること**: `handleExternalDrop`・`decideDrop`（カレンダー・ガント）を変えない。日時ヘルパーを開かない。エディタの選択・カーソルを動かさない。ロック（`@EVENT_LOCK`）は見ない（ピックアップは予定の日時を書かない。仮定-X2）。`main.js`・`styles.css`・`dist/` はコミットしない。

**範囲の外**: 落とす位置の指定（末尾に足すだけ）・タブの自動切り替え（落としてもタブは変えない。仮定-X4）・実機での DnD の確かめ（TASK-140）。

**読むカード**: governance-005 の T0・T2。実機の確かめは TASK-140（T4）。
**参照**: doc-34 ／ `src/features/external-drop.ts`・`src/obsidian/external-drop.ts`（見本）／ `tests/unit/external-drop.test.ts`（テストの書き方の見本）。
**難易度・モデル**: 実装 4 ／ レビュー 4。推奨 実装 Sonnet 5.5（low）／ レビュー Haiku 5.5（high）。理由: 見本（`decideDrop`）があるが、持ち主の決め方と場合分け（メタ行・raw・すでに有り）に判断が要る。Nemotron は不可（表の食い違いを実装メモに書く判断があるため）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: タスク（line 3）・リスト（line 4）・見出し 2（line 2）・見出し 1（line 0）に落とすと、それぞれ `write` で、持ち主の子（または見出しの直下）に `- @pickup: 3` が入る（タスク・リストは `  - @pickup: 3`、見出し 2 は `## 要件\n- @pickup: 3`、見出し 1 は `- @優先度: 1` の次）。`ownerLine` が 3・4・2・0
- [x] #2 単体: メタ行（line 1）に落とすと持ち主は見出し 1（`ownerLine: 0`）。範囲外・##raw の配下の行は `MSG_NOT_PICKUP` の `notice`。`mem` が `null` は `MSG_NO_DRAG_PICKUP`
- [x] #3 単体: すでに有効な `@pickup`（`@pickup: 1`）のある持ち主は `MSG_ALREADY_PICKUP` の `notice` で、md を変えない。無効な `@pickup: abc` は `3` に書き換える（`write`）
- [x] #4 単体: 見出し 1 の案件に `@優先度: 1` と `@通知: …` があるとき、`@pickup` は優先度（と緊急度）の次・通知の前に入る
- [x] #5 静的: `handlePickupDrop` が `applyToFile` を 1 回だけ呼び（1 回の変更）、日時ヘルパー・エディタの選択の変更・`Notice` 以外の画面操作をしない。`buildProps` に `onPickupDrop: () => void handlePickupDrop(this.plugin)` がある（`grep -c "onPickupDrop" src/obsidian/views/DashboardView.ts` が 1）
- [x] #6 静的: カレンダー・ガントの既存のテスト（`tests/unit/external-drop.test.ts`）が置き換えなしで通る。`npm run check`・`npm run test:unit`（全件）が終了コード 0（件数は着手のときより減らない）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 40 分（開始 01:10）
1. 着手前の確認 → 2. features/pickup.ts に pickupOwnerOfLine・decidePickupDrop・文言 → 3. obsidian/pickup-drop.ts の handlePickupDrop → 4. DashboardView に onPickupDrop → 5. tests/unit/pickup-drop.test.ts → 6. check・単体全件
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手前の確認: dist の onPickupDrop=1・nextPickupOrder・headingAtLine・ownerItemOfLine は parser に有り。行番号は task と数行ずれのみ。TASK-137 は Implemented（コードは有る）。
単体: 612（TASK-137 後）→ 623 件（+11）・check 0。external-drop.test.ts は変更なし・通る。
場合分けの表は、メタ行（line 1 → 持ち主は見出し 1・ownerLine 0）を含め、実際の値と全て一致（表の食い違いなし）。
- 仮定: 無効な @pickup（abc）のある持ち主は表どおり 3 に書き換える（setProperty が置換）。
- 仮定: ドラッグの記録 mem の from が text の範囲外でも、mem.line を使う（既存の handleExternalDrop と同じ）。
- 実機の DnD（本物のマウス・dispatchEvent による代用）は TASK-140。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
features/pickup.ts に pickupOwnerOfLine（全レベルの見出し・項目・raw 除外）と decidePickupDrop（記憶なし→持ち主なし→すでに有り→書く）・知らせの文 4 つ、obsidian/pickup-drop.ts に handlePickupDrop（記憶を読み直した行の持ち主へ applyToFile 1 回・Notice）を足し、DashboardView に onPickupDrop を配線した。ヘルパーは開かず選択も動かさない。tests/unit/pickup-drop.test.ts 11 件。単体 612 → 623・check 0。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-08 01:20）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: 0a59051 の差分（`src/features/pickup.ts` の pickupOwnerOfLine・decidePickupDrop、`src/obsidian/pickup-drop.ts` の handlePickupDrop、DashboardView の onPickupDrop）。単体 `pickup-drop` 11 passed（単独・終了コード 0）。判定の順（覚えたドラッグなし → 持ち主なし → すでに @pickup → 書く）は task どおり。覚えた行は、選んだ文字が同じ場所にあればその行を使い、違えば覚えた行を使う。書くのは 1 回の変更（applyToFile）で、日時ヘルパーや選択は動かさない。
- まとめ: AC を満たす。合格。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 対象外（合格）
- 確認: 合格のため指摘なし。

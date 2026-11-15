---
id: TASK-28
title: ビューの対象の型と、索引を対象で絞る関数を作る
status: To Do
assignee: []
created_date: '2026-11-13 04:46'
labels:
  - views
  - 'review:unreviewed'
milestone: m-8
dependencies:
  - TASK-27
references:
  - doc-23
  - >-
    ~/workspace/for-mywork/calendar-for-mywork/project/docs/plans/doc-23 -
    plan-002_calendar-owner-feedback.md
priority: high
ordinal: 28000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの依頼と回答（2026-11-13。calendar-for-mywork の doc-23 の HTML 版 5 章の N1・1 章の質問 A）「各機能のタブについて、対象の md ファイルを変更できるようにして。対象の選択肢は、そのタブを起動したときに開いていた md、現在開いている md、設定画面であらかじめ設定した md のパス（フォルダでも OK）」「4 つ目の選択肢で『全体』を追加する」。この task は、対象の型と、索引を対象で絞る純粋な関数まで（見出しの行のボタン・設定画面・タブごとに覚えるのは TASK-29）。

**今の状態**（確かめた事実）:
- 4 つのビューは、どれも Vault 全体の索引 `plugin.index.index`（`VaultIndex`。markdownParser の `src/index/vault.ts`）から作る: カレンダー `views/CalendarView.ts:89`（`toCalendarItems`）、かんばん `KanbanView.ts:58-59`（`toKanbanCards`）、ダッシュボード `DashboardView.ts:91-99`（`toBoardVM`・`toNowVM`・`toMyViewVM`・`toWeeklyVM`）、ガント `GanttView.ts`（`toGanttRows`・`index.projects()`）。
- `VaultIndex` は `setFile(path, text)` で文書を足せ、`doc(path).text` で元の文字を返す（`vault.ts:40-67`）。`paths()` はパスの順。

**変える場所**: 新規 `src/bridge/scope.ts`・新規 `tests/unit/scope.test.ts`。

**前と後**（新規 `src/bridge/scope.ts`。Obsidian に触れない）:

```ts
import { VaultIndex } from 'mywork-md-parser'

/** ビューの対象。launch＝開いたときの md、active＝いま開いている md、preset＝設定で決めた場所（md かフォルダ）、all＝全体 */
export type ViewScope =
  | { mode: 'launch'; path: string | null }
  | { mode: 'active' }
  | { mode: 'preset'; path: string }
  | { mode: 'all' }

/** 対象に入るパスか。target はファイルのパス（'.md' で終わる）かフォルダ（末尾の '/' はあってもなくてもよい。'/' と '' は全体）。 */
export function inScope(path: string, target: string): boolean

/**
 * 対象のパス（launch・preset の path、active のときは activePath）で絞った索引。
 * all・path が null・target が全体のときは、index をそのまま返す（作り直さない）。
 * 同じ index.version と同じ target なら、前に作った索引を返す（作り直さない）。
 */
export function scopeIndex(index: VaultIndex, scope: ViewScope, activePath: string | null): VaultIndex

/** 見出しの行に出す短い名前。launch・active → ファイルの名前（'新製品.md'）、preset → path そのまま、all → '全体'、path が null → '全体' */
export function scopeShortName(scope: ViewScope, activePath: string | null): string
```

- `scopeIndex` の作り方: `const s = new VaultIndex(index.settings)`、`index.paths()` のうち `inScope(p, target)` のものだけ `s.setFile(p, index.doc(p)!.text)`。
- 目安: 対象のファイルだけを読み直すので、1 ファイルなら速い。フォルダや全体は読み直しが増えるが、`version` が変わるまでは作り直さない。

**場合分け**（`inScope`）:

| path | target | 結果 |
|---|---|---|
| `案件/新製品.md` | `案件/新製品.md` | true |
| `案件/新製品.md` | `案件/` | true |
| `案件/新製品.md` | `案件` | true |
| `案件/sub/a.md` | `案件` | true（下のフォルダも入る） |
| `案件2/a.md` | `案件` | false（`案件/` で始まるかで決める） |
| `記録/2026-11.md` | `案件/新製品.md` | false |
| `a.md` | `/` | true |
| `a.md` | `` | true |

**守ること**: 書き込み（`locateTask`・`locateLine`・`applyToFile` など）は、今のまま Vault 全体の索引を使う（この関数は「見せるもの」を絞るためだけ）。

**範囲の外**: ビューへの組み込み・見出しの行・設定画面・タブごとに覚える（TASK-29）。

**テストの例**: 上の表（`inScope`）。`scopeIndex`: 3 ファイル（`案件/新製品.md`・`案件/試作.md`・`記録/2026-11.md`）の索引で、`{ mode: 'preset', path: '案件/' }` → `paths()` が 2 つ。`{ mode: 'launch', path: '記録/2026-11.md' }` → 1 つ。`{ mode: 'active' }` と activePath `null` → 元の索引そのもの（`===`）。`{ mode: 'all' }` → 元の索引そのもの。同じ引数で 2 回呼ぶと同じ物（`===`）、`index.setFile` の後は別の物。`scopeShortName`: launch の `案件/新製品.md` → `新製品.md`、preset の `案件/` → `案件/`、all → `全体`。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 inScope が説明の表の 8 行のとおり（単体）
- [ ] #2 scopeIndex が、preset の 案件/ で 2 ファイル、launch の 1 ファイルで 1 ファイルの索引を返す（単体）
- [ ] #3 scopeIndex が、all と active（activePath が null）では元の索引そのもの（===）を返す（単体）
- [ ] #4 scopeIndex が、同じ引数の 2 回目は同じ物を返し、index.setFile の後は作り直す（単体）
- [ ] #5 scopeShortName が、launch で ファイルの名前、preset で path、all で 全体 を返す（単体）
<!-- AC:END -->

---
id: TASK-147
title: カンバンのレーンの落とし先（onPriorityChange）を md の @優先度 に書く
status: To Do
assignee: []
created_date: '2026-12-09 04:20'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:3'
  - obsidianExt
  - 'model:haiku-medium'
milestone: m-49
dependencies:
  - TASK-146
references:
  - doc-35
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261209/改修プランレポート_20261209.html
  - ~/workspace/for-mywork/__workspace/project/docs/specs/20261209/要望.txt
  - src/obsidian/views/DashboardView.ts
  - src/bridge/dashboard.ts
  - tests/unit/bridge-dashboard.test.ts
priority: high
ordinal: 147000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 案件のカンバンのレーンが緊急度から優先度に変わった（dashboard M102。出来事は `onUrgencyChange` から `onPriorityChange(projectId, priority | null)` に）。ext が、受けた優先度を md の `@優先度` に書く。設計は doc-35 の 1 章。

**着手の前に確かめること**:
- dashboard の `dist` ができている: `grep -c "onPriorityChange" ../dashboard-for-mywork/dist/types.d.ts` が 1 以上（M102 の TASK-49 の後）。なければ止める（実装メモに書く）。
- `grep -n "onUrgencyChange\|changeUrgency\|Urgency" src/obsidian/views/DashboardView.ts` が 8 行（`import { …, type Urgency } from 'mywork-md-parser'`）・178 行（`onUrgencyChange: (id: string, level: Urgency | null) => void this.changeUrgency(id, level),`）・293 行（`private async changeUrgency(projectId: string, level: Urgency | null)`）。
- `grep -n "export function urgencyRaw" -B1 -A3 src/bridge/dashboard.ts` が 251〜254 行。`grep -rn "urgencyRaw" src tests | cut -d: -f1,2` が `src/bridge/dashboard.ts` 252 行・`src/obsidian/views/DashboardView.ts`（import）・`tests/unit/bridge-dashboard.test.ts`（5 行目の import・282〜287 行）。`grep -n "URGENCY_MD" src/bridge/dashboard.ts` が 21・253 行。
- `sed -n 286,308p src/obsidian/views/DashboardView.ts` で `changeUrgency` の実体: 案件を探す（`projectKey(p) === projectId`）→ `readCurrentText` → `parseDocument` → `headings.findIndex((h) => h.line === project.line)` → `applyToFile(…, setProperty(doc, { heading }, 'urgency', urgencyRaw(level)))` → `finally { this.refresh() }`。

**変える前と後**:
1. `src/bridge/dashboard.ts` 251〜254 行: 前 `/** カンバンの緊急度（高・中・低・無し）を md の `@緊急度` の文字にする。無し（null）は行を消す */ export function urgencyRaw(level: Urgency | null): string | null { return level === null ? null : URGENCY_MD[level] }` → 後（関数ごと置き換え）:
   ```ts
   /** カンバンの優先度のレーン（1・2・3・4・無し）を md の `@優先度` の文字にする。無し（null）は行を消す（setProperty に null を渡す）。値が正しいかは isPriorityValue で先に確かめる */
   export function priorityRaw(priority: number | null): string | null {
     return priority === null ? null : String(priority)
   }
   /** priorityRaw に渡してよい値か（null か 1 以上の整数） */
   export function isPriorityValue(priority: unknown): priority is number | null {
     return priority === null || (typeof priority === 'number' && Number.isInteger(priority) && priority >= 1)
   }
   ```
   `URGENCY_MD`・`type Urgency` の import が他で使われなければ消す（`grep -n "URGENCY_MD\|Urgency" src/bridge/dashboard.ts` が import だけになる。`toBoardVM` が `urgency` を読む所（351 行 `urgency: p.urgency`）は別の型なので import を確かめて残す）。`urgencyRaw` は**削除**（使うのは `changeUrgency` だけ）。
2. `src/obsidian/views/DashboardView.ts`:
   - 178 行: 前 `onUrgencyChange: (id: string, level: Urgency | null) => void this.changeUrgency(id, level),` → 後 `onPriorityChange: (id: string, priority: number | null) => void this.changePriority(id, priority),`。
   - 8 行の import の `type Urgency` を外す（ほかで使わなければ。`grep -n "Urgency" src/obsidian/views/DashboardView.ts` が 0 になること）。`urgencyRaw` の import を `isPriorityValue, priorityRaw` に変える。
   - 293〜307 行 `changeUrgency` を `changePriority(projectId: string, priority: number | null)` に置き換え: 先頭に `if (!isPriorityValue(priority)) { this.refresh(); return }`（不正な値は書かず、描き直すだけ。`try` の前）。中の `setProperty(doc, { heading }, 'urgency', urgencyRaw(level))` を `setProperty(doc, { heading }, 'priority', priorityRaw(priority))` に。コメント（285〜292 行付近）の「緊急度」を「優先度」に。`finally { this.refresh() }` は変えない。
- 優先度は**ほかの案件の番号を振り直さない**（レーンへ落とした 1 件だけ書く。カード・リストの並べ替えの `renumberPriorities` とは別。仮定-X-P1）。同じ番号が複数の案件に付いてよい（`@優先度` の lint は重複を警告しない。`grep -n "優先度" ../markdownParser-for-mywork/src/lint/lint.ts` で確かめる。警告が出るなら実装メモに書き、そのまま進める）。

**テスト**:
- `tests/unit/bridge-dashboard.test.ts`: 282〜287 行 `AC3（緊急度）: urgencyRaw …` を置き換え（前 → 後を実装メモに）: `'AC3（優先度）: priorityRaw は 1・2・3・4 を "1"・"2"・"3"・"4" にし、無し（null）は null（行を消す）'` と `isPriorityValue`: `[1, 2, 10, null]` は true・`[0, -1, 1.5, NaN, Infinity, '1', undefined, {}]` は false。5 行目の import の `urgencyRaw` を `isPriorityValue, priorityRaw` に。242〜253 行の `AC1・AC2（緊急度）`（`urgency` の読み取り）は**変えない**（緊急度は md の `@緊急度` のまま読む）。
- 新しい単体（書き込み）: `DashboardView` は Obsidian が要るので単体にしない。書き込みは**実機 E2E（TASK-149）**で確かめる。この task は `npm run check`（0 error）・`npx vitest run tests/unit/bridge-dashboard.test.ts`・`grep -rn "urgencyRaw\|changeUrgency\|onUrgencyChange" src tests` が 0 件であること。

**場合分け**: 案件が見つからない（消えた）→ 何も書かず `refresh()`。見出しが見つからない → 何も書かず `refresh()`。文字が読めない（`readCurrentText` が null）→ `refresh()`。優先度が今と同じ → `setProperty` が空の変更を返し、書かない（`applyToFile` の既存の動き）。`null` → `@優先度` の行を消す。

**範囲の外**: カード・リストの並べ替え（`onReorder`・`renumberPriorities`）・緊急度の書き込み（なくなる）・dashboard の部品・実機 E2E（TASK-149）。`npm run build` は TASK-148（M104 の実機 E2E の最初）だけ。`main.js`・`styles.css`・`manifest.json`・`dist/` をコミットしない。

**読むカード**: governance-005 の T0・T2。**難易度・モデル**: 実装 3 ／ レビュー 3。推奨 実装 Haiku 5.5（medium）／ レビュー Haiku 5.5（high）。理由: 1 つのメソッドの置き換えと小さな関数 2 つ。判断は書いてある。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 単体: priorityRaw は 1・2・3・4 を文字にし、null は null。isPriorityValue は null と 1 以上の整数だけ true（0・負・小数・NaN・文字列は false）
- [ ] #2 静的: DashboardView が onPriorityChange で changePriority を呼び、不正な値は書かず描き直す。urgencyRaw・changeUrgency・onUrgencyChange が src・tests から 0 件。npm run check が 0 error。bridge-dashboard の単体が通る
- [ ] #3 静的: 優先度の書き込みは落とした 1 件だけ（renumberPriorities を呼ばない）。実機での書き込みの確かめは TASK-149
<!-- AC:END -->

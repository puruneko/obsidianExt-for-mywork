---
id: TASK-124
title: >-
  緊急度 urgency を案件の VM に渡し、onUrgencyChange で md の @緊急度
  を書き、案件の表から「次の区切り」「緊急度」の行を出さない
status: Done
assignee: []
created_date: '2026-12-01 06:13'
updated_date: '2026-12-07 09:13'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:5'
  - obsidian
  - dashboard
  - 'review:approved'
milestone: m-41
dependencies:
  - TASK-123
references:
  - doc-32
priority: high
ordinal: 124000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-12-01 の「## dashboard」）の ①案件タブのカード・リスト・カンバン ②案件の「次の区切り」を出さない。カンバンのレーンは**緊急度**（高・中・低・無し）で、カードを別のレーンへ落とすと md の案件の頭に `@緊急度: 高` が書かれる。dashboard（M67〜M69）は md を知らず、**値を渡す側・書く側がこのリポジトリ**。この task は ①`ProjectVM.urgency` を渡す ②`onUrgencyChange(projectId, level)` で md を書く ③プロパティの表から「次の区切り」と「緊急度」の行を出さない、の 3 つ。

**着手の前に確かめること**（成り立たなければ止まり、実装メモに書く）:
- 依存: TASK-123 が Done。**markdownParser M66 の dist**: `grep -c "urgency" ../markdownParser-for-mywork/dist/index.d.ts` が 1 以上・`grep -c "URGENCY_MD" ../markdownParser-for-mywork/dist/index.d.ts` が 1 以上（無ければ止まる。parser の TASK-37 でビルド済みのはず）。**dashboard M69 の dist**: `grep -c "onUrgencyChange" ../dashboard-for-mywork/dist/types.d.ts` が 1 以上・`grep -c "urgency" ../dashboard-for-mywork/dist/types.d.ts` が 1 以上。`ls -l --time-style=+'%m-%d %H:%M' ../markdownParser-for-mywork/dist/index.d.ts ../dashboard-for-mywork/dist/types.d.ts` が、それぞれのリポジトリの最後の task（parser TASK-37・dashboard TASK-40）のコミットの時刻より後。
- `grep -n "priority: p.priority," src/bridge/dashboard.ts` が 1 行（312 行あたり。目印: `function toProjectVM`）。`grep -n "if (m.prop === 'priority') continue" src/bridge/dashboard.ts` が 1 行（231 行）。`grep -n "const nm = row.nextMilestone" src/bridge/dashboard.ts` が 1 行（242 行。その次の `if (nm) {` から `}` までが「次の区切り」の足し）。`grep -n "onReorder: (ids: string\[\])" src/obsidian/views/DashboardView.ts` が 1 行（161 行）。
- `grep -n "export type MetaOwner" ../markdownParser-for-mywork/src/patch/meta.ts` が `{ item: number } | { heading: number }`（`heading` は文書の `headings` の番号）。

**今の状態**: `toProjectVM`（`bridge/dashboard.ts` 304〜）は `id`・`name`・`priority`・`counts`・`props`・`preview`・`target`・`location` を返す。`projectProps(index, p, row, clock)`（227 行）は優先度を飛ばし、見出し 1 のメタ行を md の順に出し、最後に `次の区切り`（242〜246 行）と `ファイル` を足す。`DashboardView.ts` の `buildProps` には `onReorder`（優先度の振り直し）があるが、緊急度を書く口は無い。単体 `tests/unit/bridge-dashboard.test.ts` 230 行 `AC2: props は ゴール・期限・次の区切り・ファイル の 4 行` が「次の区切り」を期待している（置き換える）。

**すること**:
1. `bridge/dashboard.ts` の `toProjectVM` の `priority: p.priority,` の次の行に `urgency: p.urgency,` を足す（`'high' | 'mid' | 'low' | null`。parser の型と dashboard の `ProjectVM.urgency` が同じ綴り）。
2. `projectProps` の 231 行を `if (m.prop === 'priority' || m.prop === 'urgency') continue`（リストの専用の列があるため。優先度と同じ扱い）にし、242〜246 行の「次の区切り」の足し（`const nm = row.nextMilestone` から `if (nm) { … }` の終わりまで）を消す。`row` を使わなくなるので、引数 `row: BoardRow` を消し、呼び出し（`props: projectProps(index, p, row, clock)`）を `projectProps(index, p, clock)` にする。`nextMilestoneText`・`ProjectVM.nextMilestone`（週次・案件のほかの場所が使う）は**消さない**。冒頭の説明コメント（`次の区切り・ファイルを後ろに足す`）を「ファイルを後ろに足す」に直す。
3. `DashboardView.ts` に `onUrgencyChange: (id: string, level: Urgency | null) => void this.changeUrgency(id, level)` を `onReorder` の次に足し、`private async changeUrgency(projectId: string, level: Urgency | null): Promise<void>` を作る（`reorder`（245 行）と同じ形で `try { … } finally { this.refresh() }`）:
   - `const project = this.plugin.index.index.projects().find((p) => projectKey(p) === projectId)`。見つからなければ `this.refresh()` して終わる（部品が落とした見た目を元に戻す）。
   - `const text = await readCurrentText(this.app, project.path)`（`null` なら `refresh()` して終わる）→ `const doc = parseDocument(text, project.path)`。
   - 見出しの番号 `const heading = doc.headings.findIndex((h) => h.line === project.line)`（保存前の編集で番号がずれても、行で引き直す。`HeadingNode` は `index`・`line`（行）・`level`・`title` を持つ（`../markdownParser-for-mywork/src/model/types.ts` 78 行 `interface HeadingNode`）。`ProjectNode.heading` は `doc.headings` の中の位置、`ProjectNode.line` は見出しの行。見つからなければ `refresh()` して終わる）。
   - `await applyToFile(this.app, project.path, setProperty(doc, { heading }, 'urgency', level === null ? null : URGENCY_MD[level]))`。`URGENCY_MD`・`Urgency`・`setProperty`・`parseDocument` は `mywork-md-parser` から import（今の import の行に足す）。
4. 単体 `tests/unit/bridge-dashboard.test.ts`:
   - **置き換え**: 230 行 `AC2` を「props は ゴール・期限・ファイル の 3 行。次の区切り・優先度・緊急度の行がない」に（期待は `{ name: 'ゴール', … }`・`{ name: '期限', … }`・`{ name: 'ファイル', … }` の 3 つ。**消して弱めず**、置き換えの対応を実装メモに書く: 前「次の区切り」の行が出る → 後 出ない。理由: 要望「次の区切りは不要」）。
   - 新しい件: md `# 案件A\n- @優先度: 1\n- @緊急度: 高\n\n## タスク\n- [ ] x\n` → `toBoardVM(...).projects[0].urgency` が `'high'`、`@緊急度: 中` → `'mid'`、`@緊急度: 低` → `'low'`、行なし → `null`、`@緊急度: 急ぎ`（高中低以外）→ `null`。`props` に `緊急度` の行が出ない（`@緊急度: 高` を書いても）。
5. 書き込みの単体（Obsidian に触れない部分）: `setProperty` の結果は parser の単体が見ているので、ここでは **`URGENCY_MD` の写像が `{ high: '高', mid: '中', low: '低' }` であること**と、`level === null` で `null`（行を消す）を渡す分岐を、`bridge/dashboard.ts` に小さい純粋な関数 `urgencyRaw(level: Urgency | null): string | null`（`level === null ? null : URGENCY_MD[level]`）として置き、単体で 4 値（high・mid・low・null）を確かめる。`changeUrgency` はそれを使う。
6. `npm run check`・`npx vitest run tests/unit/bridge-dashboard.test.ts`、最後に `npm run test:unit` を 1 回。**ビルドしない**（実機は TASK-126。そのための main.js は `npm run test:obs` の build）。

**データの流れ**: md の `- @緊急度: 高`（案件の見出し 1 の直下）→ parser が `ProjectNode.urgency = 'high'` → `toProjectVM` が `ProjectVM.urgency` → dashboard のカンバンのレーン。逆向き: カードを別のレーンへ落とす → dashboard が `onUrgencyChange(projectId, 'mid')` を 1 回呼ぶ → `changeUrgency` が現在の文書（開いているエディタの文字）を読み → `setProperty(…'urgency', '中')` → `applyToFile`（エディタが開いていればエディタ経由。`apply.ts`）→ 索引が変わる → `refresh()` で VM が新しくなる。

**場合分け**: 緊急度が無い案件へ `高` を書く → 案件の頭（優先度の後ろ・通知の前。parser の並び）に新しい行。すでに `中` → `高` に書き換え。「無し」へ落とす（`null`）→ `@緊急度` の行を消す。値が今と同じ（同じレーンへ落とした）→ `setProperty` が変更なしを返し、書き込みなし（`applyToFile` は `changes.length === 0` で true）。案件が消えた・名前を変えて id が変わった → 何も書かず `refresh()`。ファイルが無い（`readCurrentText` が null）→ 何も書かず `refresh()`。閉じた案件（古い案件）はカンバンに出ない（dashboard 側）。

**守ること**: `onReorder`・`reorder` の動きを変えない。`nextMilestoneText`・`ProjectVM.nextMilestone`・週次の「区切りを置く」を消さない。`setProperty` の並びの規則（parser）を ext で再実装しない。`npm run build` を動かさない。

**範囲の外**: カンバン・リスト・カードの画面（dashboard M67・M68）・`urgency` の md の読み書きの実装（parser M66）・実機の確かめ（TASK-126）・パネルの緊急度の行（markdownEditor M74 TASK-102）。

**テストの例**: 上の 4・5。`urgencyRaw('high')` → `'高'`・`urgencyRaw('mid')` → `'中'`・`urgencyRaw('low')` → `'低'`・`urgencyRaw(null)` → `null`。

**読むカード**: governance-005 の T0・T2。

**参照**: doc-32 の 1 章・M77。survey-1201 の 1 章（緊急度の値・`onUrgencyChange`）・5.5（R3 の ext 側）。dashboard doc-29（M67・M68）・markdownParser doc-28（`URGENCY_MD`）。

**計画 AI の仮定**: ①`urgency` の型は parser と dashboard で同じ `'high' | 'mid' | 'low' | null`（parser の仮定-P2）。②`projectProps` から次の区切りを消すのは ext 側でも行う（dashboard の TASK-32 も表で出さない。二重に守る）。③書き込みは開いているエディタの文字から作る（`resolveUnknownAt` と同じ。索引より新しい）。④`parser` の dist に `URGENCY_MD` が無ければ、止まる（自分で写像を作らない）。

**難易度**: 実装 5 ／ レビュー 5。**推奨モデル**: 実装 Sonnet 5.5（low）／ レビュー Sonnet 5.5（medium）。**ビルド**: しない。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [単体] toBoardVM の案件の urgency が、@緊急度 が 高 で 'high'・中 で 'mid'・低 で 'low'・行なしと高中低以外（急ぎ）で null（bridge-dashboard.test.ts）
- [x] #2 [単体] projectProps の行が ゴール・期限・ファイル の 3 行で、次の区切り・優先度・緊急度の行が出ない（@緊急度: 高 を書いても）。前の AC2（次の区切りが出る）の置き換えの対応（前 → 後・理由）が実装メモにある
- [x] #3 [単体] urgencyRaw が high → 高・mid → 中・low → 低・null → null を返す
- [x] #4 [静的] DashboardView の onUrgencyChange が changeUrgency を呼び、changeUrgency が案件の id → 開いているエディタの文字 → setProperty(…'urgency', urgencyRaw(level)) → applyToFile の順で、案件・ファイルが見つからないときは何も書かず refresh() する（レビューが差分で確かめる）
- [x] #5 [静的] ProjectVM.nextMilestone・nextMilestoneText・onReorder・reorder が変わっておらず、npm run check と npm run test:unit の全件が終了コード 0。着手前の dist の確かめ（grep -c の値と ls -l の時刻）が実装メモにある
- [x] #6 [実機] カードを別のレーンへ落として md に @緊急度 が書かれることは TASK-126 で確かめる（この task ではビルド・実機 E2E を動かさない）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログに出し、終了コードと要約の行だけを読む。
2. 編集は Edit・Write だけ。
3. 1 回に 1 つだけ変え、関係する 1 件だけ動かす。
4. 同じ失敗が 2 回続いたら、再実行をやめ、原因を 1 行書いてから直す。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. date で開始時刻を確かめ、目安を書く。目安の 2 倍で止まりの報告を書く。
7. 長い出力をそのまま取り込まない。

目安 60 分（開始 17:10）

計画: 前提確認（parser の URGENCY_MD は index.d.ts が model/props を再公開。dist の時刻は TASK-37 の build）→ bridge/dashboard.ts（urgency を VM に・次の区切りを props から外す・urgencyRaw）→ DashboardView.ts（onUrgencyChange・changeUrgency）→ bridge-dashboard.test.ts（AC2 を置き換え・新しい件）→ check・vitest → 1 コミット。ビルドしない。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-124）
- 着手前の確かめ: parser dist: grep -c URGENCY_MD dist/index.d.ts は 0 だが、index.d.ts が model/props を再公開（export * from './model/props'）しており、URGENCY_MD・Urgency はパッケージから使える（確かめの grep の対象が違った。dist/model/props.d.ts に 1 件）。parser dist の時刻 12-01 17:38 は TASK-37 のコミット（17:41）の前（build → commit の順）。dashboard dist: onUrgencyChange 1・urgency 1、時刻 12-07 11:15 は TASK-40 のコミット（11:14）の後。src の行: 312（priority）→ 315 付近に urgency、231（priority の continue）、242（nm）、161（onReorder）— いずれも目印どおり。
- 変えた所: src/bridge/dashboard.ts（urgency を VM に・projectProps から row と「次の区切り」を外す・urgencyRaw を足す）・src/obsidian/views/DashboardView.ts（onUrgencyChange → changeUrgency: 案件 id → 開いているエディタの文字（readCurrentText）→ 見出しを行で引き直す → setProperty(…'urgency', urgencyRaw(level)) → applyToFile・finally で refresh）・tests/unit/bridge-dashboard.test.ts。
- 置き換え（AC2）: 前「props は ゴール・期限・次の区切り・ファイル の 4 行」→ 後「ゴール・期限・ファイル の 3 行」（次の区切りは要望で不要。優先度・緊急度の行も無い）。緊急度の 3 件（AC1・AC3）を足した。
- 単体: bridge-dashboard.test.ts 34 passed（終了コード 0）。npm run test:unit 39 files・591 passed（0）。npm run check 0。ビルドはしない。
- nextMilestone・nextMilestoneText・onReorder・reorder は変えていない。

## AC の確認（記録の補完）
- #1〜#3: bridge-dashboard.test.ts（AC1・AC2・AC3。34 passed）。#4: DashboardView.changeUrgency（差分で確認）。#5: nextMilestone・nextMilestoneText・onReorder・reorder は変えていない。check 0・test:unit 全件 0（d960f25 の時点）。
- #6（実機）: TASK-126 の dashboard-views ⑥（カードを高へ落とすと SHELF に @緊急度: 高）と ⑦〜⑨（低・無し・同じレーン）で確かめた（11 passing・TASK-126 の実装メモ）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
案件の緊急度（urgency）を VM に渡し、カンバンのレーン移動で @緊急度 を書く（onUrgencyChange → changeUrgency）。案件のプロパティから「次の区切り」を外す。単体 591 件・check 0。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-07 17:39・M77）

- 判定: 不合格（OK になっていない必須 1 件）
- 見たもの: d960f25 の差分（`src/bridge/dashboard.ts`・`src/obsidian/views/DashboardView.ts`・`tests/unit/bridge-dashboard.test.ts`）。単体 `bridge-dashboard.test.ts` 36 passed（単独・終了コード 0）。`changeUrgency` の順（案件の id → 開いているエディタの文字 → 見出しを行で引き直す → `setProperty` → `applyToFile`。案件・ファイル・見出しが見つからなければ何も書かず、`finally` で `refresh()`）は AC#4 と一致する。`projectProps` から「次の区切り」「優先度」「緊急度」の行が出ないことは、単体の差分（「次の区切り」が無いことの確かめ）で確かめられる。
- まとめ: 実装と単体は AC#1〜5 を満たす（AC#6 は TASK-126 の範囲と本文にある）。AC のチェックが付いていない（001）。

#### 001 AC のチェックが付いていないことについて（必須）

- 問題: AC#1〜#6 がすべて `- [ ]`。実装メモには件数と dist の確かめがある。
- 直し方: 確かめた AC（#1〜#5）に `--check-ac` で印を付ける。#6 は TASK-126 で確かめる旨が本文にあるので、そのまま残すか、TASK-126 の記録を参照する形にする。
- どうなれば OK: 確かめた AC がチェック済み。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: f0124cb。AC のチェックを付けた（#1〜#6。#6 は TASK-126 の範囲と本文にある）。
- 確認: 2026-12-07 18:13 に、AC のチェックと本文を読んで確かめた。

### レビュー-002（2026-12-07 18:13・M77）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: f0124cb の差分（task の記録のみ。src・tests は変えていない）。
- まとめ: 前回の必須（AC のチェック）は直った。

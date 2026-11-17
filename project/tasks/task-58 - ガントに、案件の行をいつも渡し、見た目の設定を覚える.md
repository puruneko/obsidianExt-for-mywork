---
id: TASK-58
title: ガントに、案件の行をいつも渡し、見た目の設定を覚える
status: Implemented
assignee: []
created_date: '2026-11-16 14:00'
updated_date: '2026-11-17 23:34'
labels:
  - gantt
  - 'review:unreviewed'
milestone: m-15
dependencies: []
references:
  - doc-24
  - project/docs/plans/feedback2-plan-report_20261116.html
  - src/bridge/gantt.ts
  - src/obsidian/views/GanttView.ts
  - src/settings/settings.ts
  - src/obsidian/setting-tab.ts
priority: medium
ordinal: 58000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの指摘（2026-11-15）: 「案件は、日時期間の設定が無ければ、自動で配下の min〜max の期間でバーを表示して。ほかのセクションよりも少し目立つバー表示にして」（T8）。「表示の設定項目に追加で、行の高さ・フォントサイズ・ツリーのタスク名の階層表示のオフセットサイズを変更できるように」（T7）。ganttchart の M15 で、案件のバーの見た目（`isProject` の行）と、見た目の設定（`look`・`onLookChange`）ができた。このリポジトリは、行と設定を渡す。改修プラン（版 2）の 6 章「それぞれの直す場所」の T8 と、T7・モック 10 の注記 2。

**今の状態（2026-11-16 に確かめた）**:
- `src/bridge/gantt.ts` の `buildGanttRows()`: 案件 1 つのモード（`{ type: 'project' }`）では、**案件の行を出さない**（`projectRows(index, project, clock, 0, null)` で、案件の中の行だけ）。ファイル・複数の案件のモードでは、案件ごとに、まとまりの行（`kind: 'group'`・`title: 案件の名前`・`plan: null`・`due: 案件の期限`）を出すが、`isProject` を付けていない。
- ganttchart の `GanttRow.isProject?: boolean`（案件の行）。ganttchart の M15 で、`isProject` の行は、薄い面と濃いバー（自分の `plan` があればその期間、なければ配下のいちばん早い日〜いちばん遅い日）になった。`GanttProps.look?: { rowPx?, fontPx?, indentPx? }` と `onLookChange?: (look) => void` ができた。
- 設定（`src/settings/settings.ts`）: `gantt: { writeTarget, scale }`。見た目の値はない。

**変えること**:

1. **案件の行をいつも出す**（`src/bridge/gantt.ts`）: どのモードでも、案件ごとに、いちばん上に案件の行を出す。
   - 行: `{ id: taskKey(p.path, p.line), parentId: null, depth: 0, kind: 'group', title: p.name, shape: null, state: null, plan: <案件の @想定期間>, schedule: null, due: spanOf(p.due), isProject: true }`。
   - `plan`: 案件の見出し 1 のメタ行 `@想定期間`（`index.doc(p.path)` の `headings[p.heading].props.plan`。値が正しければ、今の `spanOf` で `GanttSpan` に）。なければ null（ganttchart が、配下から作る）。
   - 案件の中の行は、深さ 1 から（`projectRows(index, p, clock, 1, <案件の行の id>)`）。案件 1 つのモードでも、同じ形にする（今は、深さ 0 から・親なし）。
2. **見た目の設定**:
   - `MyworkSettings.gantt` に `look: { rowPx?: number; fontPx?: number; indentPx?: number }` を足す（既定は `{}`）。保存された値の確かめ: 数で、範囲（行 20〜40・文字 10〜16・字下げ 8〜32）に入るものだけを使い、ほかは捨てる（`src/settings/settings.ts` の、今の読み方の決まりに合わせる）。
   - `GanttView.ts` の `buildProps()`: `look: settings.gantt.look` と、`onLookChange: (look) => { settings.gantt.look = look; void plugin.saveAll(); this.refresh() }` を渡す。
   - 設定ページ（`src/obsidian/setting-tab.ts`）の、ガントの所に、同じ 3 つを足す。

     | 言葉 | 部品 | 範囲・既定 |
     |---|---|---|
     | `行の高さ（px）` | 数の入力 | 20〜40。空なら既定（24） |
     | `文字の大きさ（px）` | 数の入力 | 10〜16。空なら既定（12） |
     | `字下げの幅（px）` | 数の入力 | 8〜32。空なら既定（18） |
   - 範囲の外の数を入れたときは、今の設定ページの決まり（赤い文と、前の値に戻す）に合わせる。
   - 設定ページで変えたら、開いているガントに、すぐ出る（設定を保存したあと、ガントの `refresh()` が呼ばれるように。今の設定の変更の伝え方に合わせる）。

**場合分け**:
- 案件 1 つ（範囲が「いまの案件」）: いちばん上に案件の行（濃いバー）。その下に、深さ 1 から。
- 案件に `@想定期間` がある: 案件のバーが、その期間。
- 案件の中に、日付が 1 つもない: 案件の行は出る（バーなし・面だけ）。
- 閉じた案件（`##終了`）: 今の決まりのまま（複数の案件のモードでは出さない）。
- 案件の行の右クリック: 今のまま（`ここを期限にする`。ロックの項目は、md の行でないので出ない）。
- 案件の行をつかんで動かす（まとめて動かす・期限を動かす）: 今の、まとまりの行と同じ動き。
- ガントの小窓で `−`・`＋` を押す: 設定に入り、設定ページの値も変わる。「元に戻す」（`onLookChange({})`）で、設定の `look` が `{}` になる。

**守ること**: 行の id の作り方（`taskKey`）を変えない。書き込みの道（`planSpan`。案件の見出しには、期限だけ書ける）を変えない。設定の値は、`plugin.settings.gantt.look` の 1 か所だけに持つ。

**範囲の外**: 案件のバーの見た目・小窓（ganttchart の M15）。

**期待が変わる既存のテスト**: `tests/unit/bridge-gantt.test.ts`・`tests/unit/bridge-gantt-lock.test.ts` の、案件 1 つのモードの行（いちばん上に案件の行が増え、ほかの行の深さが 1 つ増え、親が案件の行になる）。`tests/obs-e2e/gantt.e2e.ts` の、行の数・最初の行を確かめているもの。

**テストの例**（`tests/unit/bridge-gantt.test.ts`）:
- 案件 1 つのモード → 最初の行が `{ kind: 'group', isProject: true, title: 案件の名前, depth: 0 }`。2 行目の `depth` が 1・`parentId` が最初の行の id。
- 案件の見出しの下に `- @想定期間: 2026-11-10/2026-11-20` → 最初の行の `plan` が、その期間。
- 設定の `gantt.look` に `{ rowPx: 100 }`（範囲の外）を読ませる → `{}`。

**E2E の場面**（`tests/obs-e2e/gantt.e2e.ts` に足す）:
1. ガントを開く（範囲「いまの案件」）→ ツリーの最初の行が、案件の名前。タイムラインに、案件のバー（`gantt-project-bar`）が 1 つ。
2. 「表示」→ 行の高さの `＋` を 2 回 → 行が 28px。ガントを閉じて開き直す → 28px のまま。設定ページの `行の高さ（px）` が `28`。
3. 設定ページで `文字の大きさ（px）` を `14` にする → 開いているガントの文字が 14px。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 どの範囲でも、案件ごとに、いちばん上に `isProject: true` の行が出て、案件の中の行は深さ 1 から（単体）
- [x] #2 案件に `@想定期間` があれば、案件の行の `plan` にその期間が入る。なければ null（単体）
- [x] #3 実機で、範囲「いまの案件」のガントに、案件の行と、案件のバーが出る（実機の E2E）
- [x] #4 ガントの小窓で変えた見た目の 3 つの値が、設定（`gantt.look`）に入り、開き直しても同じ（実機の E2E）
- [x] #5 設定ページの 3 つの入力と、ガントの小窓の値が、同じ 1 つのデータで、どちらで変えても、もう片方に出る（実機の E2E）
- [x] #6 範囲の外の値・壊れた値の `gantt.look` は、既定として読む（単体）
- [x] #7 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。実機の E2E の全件が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
【絶対守る 7 か条】
1. テスト・ビルド・E2E のコマンドに `|`（パイプ）をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。見えなかった部分を見るために再実行しない。
2. ファイルの編集は編集ツール（edit / write）だけ。sed -i・cat >・python ヒアドキュメントで書かない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを直接動かして確かめる。
6. 実装開始時に date を確かめ、目安を書く。目安の 2 倍を過ぎたら止まる。
7. 長い出力をそのまま取り込まない（head・grep -c など）。
目安 60 分（開始 08:26）
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（TASK-58）
- bridge/gantt.ts: どのモードでも案件ごとにいちばん上に isProject の行（plan は見出し 1 の @想定期間）。中の行は深さ 1 から。案件 1 つのモードは、閉じた案件でも出す（前の挙動のまま）。
- settings.ts: gantt.look（GanttLookSetting）。範囲（行 20〜40・文字 10〜16・字下げ 8〜32）に入る数だけ残す（validGanttLook）。範囲・既定は GANTT_LOOK_SPEC。
- GanttView: look と onLookChange を渡す。小窓の値は settings.gantt.look の 1 か所。設定ページ（見た目の節の「ガントの見た目」）の 3 つの入力も同じ値を読み書き。範囲の外は赤い文と前の値へ戻す。空なら既定（項目を消す）。
- 気づき: ganttchart の stepLook は、1 項目を変えると 3 項目すべて（既定の数で埋めた）を返す。このため小窓で 1 回押すと gantt.look に 3 つ入り、設定ページの 3 つ欄も数が入る。意図どおりの動きだが、E2E は rowPx だけ確かめる。
- 設定ページを開いたままガントの小窓を操作しても、設定ページの欄は自動では描き直されない（開き直すと出る。E2E は開き直しで確かめた）。
- 期待が変わった既存のテスト: bridge-gantt.test.ts、gantt.e2e.ts（案件の行の分、行数・深さが 1 つ増える）。
<!-- SECTION:NOTES:END -->

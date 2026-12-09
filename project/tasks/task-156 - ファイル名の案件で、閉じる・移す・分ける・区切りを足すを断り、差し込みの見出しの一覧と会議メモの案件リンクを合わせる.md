---
id: TASK-156
title: ファイル名の案件で、閉じる・移す・分ける・区切りを足すを断り、差し込みの見出しの一覧と会議メモの案件リンクを合わせる
status: To Do
assignee: []
created_date: '2026-12-09 04:21'
labels:
  - obsidian
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:3'
  - 'model:sonnet-medium'
milestone: m-52
dependencies:
  - TASK-155
references:
  - doc-36
priority: medium
ordinal: 156000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: ファイル名の案件（H1 の無いファイル）は、**見出しが無い**。見出し 1 の範囲を切り出す操作（案件を閉じる・移す・分ける・自分のファイルにする）と、「区切りを足す」「差し込みの見出しの一覧」「会議メモの案件のリンク」は、見出し 1 を前提にしているので、ファイル名の案件で**壊れずに、できることはでき、できないことは分かる文で断る**ようにする。**推奨モデル**: Sonnet 5.5（medium）。**ビルド**: しない。

**前提**: 前の task（橋渡し）が Done。`ls src/features/project-owner.ts`。`npm run check` が通る（型エラー 0）。

**着手の前に確かめること**:
- `npm run check` の失敗の場所が前の task で 0 になっている。この task で型エラーになる場所は、`grep -rnE "\.heading\b" src | grep -v "item.heading\|e.heading\|menu.heading"` で確かめる（`src/features/shelf.ts:37・111`・`src/obsidian/milestone-ops.ts:23`・`src/features/pickup.ts:32`・`src/obsidian/shelf-ops.ts`）。
- `sed -n 28,40p src/features/shelf.ts`・`sed -n 100,125p src/features/shelf.ts`・`sed -n 112,150p src/obsidian/shelf-ops.ts`・`sed -n 10,30p src/obsidian/milestone-ops.ts`・`sed -n 36,52p src/features/jump.ts`・`sed -n 52,62p src/obsidian/meeting.ts`・`sed -n 82,92p src/features/meeting.ts`。
- `grep -n "「\|Notice(" src/obsidian/shelf-ops.ts | head -12`（既存の断りの文の書き方）。

**決めたこと（仮定-X4〜X7）**:
- 仮定-X4: 閉じる・移す・分ける・自分のファイルにする・アーカイブは、ファイル名の案件では**使えない**（見出しが無く、範囲＝ファイル全体なので、閉じる＝ファイルごとの操作になる。要望の範囲外）。メニュー・一覧に**出さない**（`p.file` を除く）。万一呼ばれたら、`planMove`・`planSplitOut` が `throw new Error('ファイル名の案件は、移す・分けることができません')`。
- 仮定-X5: 「区切りを足す」（`milestone-ops.ts`）は、ファイル名の案件では `'ファイル名の案件には区切りを足せません（見出し 1 の案件で使えます）'` を返して何もしない（parser の `addMilestone` は見出し 1 用）。
- 仮定-X6: 差し込みの見出しの一覧（`headingChoices`）の、案件そのもの: ファイル名の案件は**ファイル全体** `[[<ファイル名>]]`（`formatIncludeBody({ file, headings: [], alias: null })`）を先頭に足す（H1 の案件の「見出し 1 の行」に当たる）。中の見出しは `[[<ファイル名>#<見出し>]]`（案件名を挟まない。`chain.indexOf(p.name)` が -1 のとき 0 から＝今の動きのまま）。
- 仮定-X7: 会議メモの「案件：」のリンク（`meeting.ts:59`）は、ファイル名の案件なら `[[<ファイル名>]]`（H1 の案件は今の `[[<ファイル>#<案件名>|<案件名>]]`）。

**変える（前 → 後）**:
1. `src/obsidian/shelf-ops.ts`: ① 116〜117 行の `open`（分けるモーダルに出す案件）を `.filter((p) => p.path === shelfPath && !p.closed && !p.file)`。② 55 行の `projectAtHeading` は `!p.file` を足す（見出しの行の案件だけ）。③ 137 行付近の `projects` の組み立てで `p.file` を除く。
2. `src/features/shelf.ts`: `planMove`（30 行）の先頭で、`projects.some((p) => p.file)` なら `throw new Error('ファイル名の案件は、移す・分けることができません')`。`planSplitOut`（107 行〜）も `p.file` なら同じ。`extractSection(doc, p.heading)` に渡す `p.heading` は、ここでは非 null と分かる（`as number` でなく、上の throw のあとなので型を絞る: `const h = p.heading; if (h === null) throw …`）。
3. `src/obsidian/milestone-ops.ts:23`: `current.heading === null` なら `return '…区切りを足せません…'`（上の文）。呼ぶ側（`DashboardView`・`commands`）は戻り値の文を画面に出す既存の作りのまま。
4. `src/features/jump.ts` の `headingChoices`: `p.file` のとき、先頭に `{ label: p.name, link: formatIncludeBody({ file, headings: [], alias: null }) }` を足す（H1 の案件では足さない。見出しのループは今のまま）。
5. `src/features/meeting.ts` の `projectLinkOf(shelfPath, projectName)` に 3 つ目の引数 `file = false` を足し、`file` のとき `[[${shelfLinkName(shelfPath)}]]`。`src/obsidian/meeting.ts:59` で `projectLinkOf(path, project.name, project.file)`。
6. `src/features/pickup.ts:32`（`doc.headings[(found.owner as { heading: number }).heading]?.props`）と `src/features/external-drop.ts`・`pickupOwnerOfLine`: 型が `MetaOwner`（`{file:true}` を含む）になっても通るよう、`'heading' in owner` で絞る。**ファイル名の案件へのドラッグ（ピックアップ）は、この task では対応しない**（仮定-X2: 先頭のメタ行は持ち主なしで `pickupOwnerOfLine` が null を返し、「ここにはピックアップできません」と知らせる今の動きのまま）。

**場合分け・テストの例**（`tests/unit/shelf.test.ts`・`jump.test.ts`・`meeting.test.ts`・`milestone` 用の単体〔`grep -rn "milestone-ops" tests/unit | head -2`〕。`VaultIndex` の作り方は既存のテストを写す）:
- `planMove(index, [ファイル名の案件], '案件/別.md')` → `throws`（メッセージに「ファイル名の案件」）。H1 の案件は今まで通り。
- `planSplitOut(index, ファイル名の案件)` → throws。
- `headingChoices(doc, ファイル名の案件)`（doc＝`- [ ] a\n## 設計\n- [ ] b\n`、path `案件/新基幹.md`）→ `[{ label: '新基幹', link: '[[新基幹]]' }, { label: '設計', link: '[[新基幹#設計]]' }]`。H1 の案件（`# 案件\n## 設計\n`）は今のまま（`[[ファイル#案件]]`・`[[ファイル#案件#設計]]`）。
- `projectLinkOf('案件/新基幹.md', '新基幹', true)` → `[[新基幹]]`。`projectLinkOf('案件/社内.md', '新基幹システム導入')`（引数 2 つ）→ 今のまま `[[社内#新基幹システム導入|新基幹システム導入]]`。
- 区切りを足す: ファイル名の案件の `current.heading === null` で、文が返り `applyToFile` が呼ばれない（偽の `plugin` で）。
- 分けるモーダルに出る案件の一覧（`openSplit` が渡す配列）に、ファイル名の案件が含まれない（抜き出した純粋な関数に切り出してテストする。切り出しが大きくなるなら、実装メモに書いて E2E に回す）。

**範囲の外**: 実機 E2E（次の task）。ファイル名の案件を閉じる・移す・分ける機能そのもの。ピックアップのドラッグ（仮定-X2）。ダッシュボード・ガントの表示（前の task）。

**推奨モデル**: 実装 Sonnet 5.5（medium）／レビュー Sonnet 5.5（medium）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 [単体] `planMove`・`planSplitOut` がファイル名の案件で「ファイル名の案件は、移す・分けることができません」と throw し、H1 の案件は今までどおり（tests/unit/shelf.test.ts）。分ける一覧・見出しの行の案件の探索（`projectAtHeading`）にファイル名の案件が出ない
- [ ] #2 [単体] `headingChoices`: ファイル名の案件で `[{案件名, [[ファイル名]]}, {設計, [[ファイル名#設計]]}]`。H1 の案件は変わらない（tests/unit/jump.test.ts）
- [ ] #3 [単体] `projectLinkOf(path, name, true)` が `[[ファイル名]]`、引数 2 つのときは今のまま（tests/unit/meeting.test.ts）。会議メモを作るとき、ファイル名の案件の下の会議の行 → 案件のリンクが `[[ファイル名]]`
- [ ] #4 [単体] 区切りを足す: ファイル名の案件では断りの文が返り、書き込みが起きない。H1 の案件は今までどおり
- [ ] #5 [静的] `npm run check`（型エラー 0）・`npm run test:unit` が終了コード 0。既存のテストが置き換えなしで通る
- [ ] #6 [確認] 実装メモに、仮定-X2（ファイル名の案件へのピックアップのドラッグは対象外）・X4〜X7 と、断りの文を出す場所の一覧がある
<!-- AC:END -->

---
id: TASK-146
title: 案件の表の「ファイル」の行を ext が作らないようにする（projectProps）
status: To Do
assignee: []
created_date: '2026-12-09 04:20'
labels:
  - 'implementationDifficulty:2'
  - 'reviewDifficulty:2'
  - obsidianExt
  - 'model:nemotron'
milestone: m-49
dependencies: []
references:
  - doc-35
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261209/改修プランレポート_20261209.html
  - ~/workspace/for-mywork/__workspace/project/docs/specs/20261209/要望.txt
  - src/bridge/dashboard.ts
  - tests/unit/bridge-dashboard.test.ts
priority: medium
ordinal: 146000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの要望（2026-12-09）「案件タブの案件情報のファイル表示は不要」。dashboard の部品（M102 の TASK-45）は、渡されても「ファイル」の行を出さなくなる。ext 側でも、案件の表の行を作る `projectProps` が「ファイル」の行を作るのをやめる（作って捨てる無駄をなくし、テストの期待もそろえる）。設計は doc-35 の 1 章。

**着手の前に確かめること**:
- `grep -n "ファイル" src/bridge/dashboard.ts` が 229 行（`projectProps` の説明の「ファイルを後ろに足す」）・247 行（`out.push({ name: 'ファイル', value: p.path })`）。`grep -n "export function projectProps" src/bridge/dashboard.ts` が 232 行付近 1 件。
- `grep -n "ファイル" tests/unit/bridge-dashboard.test.ts` が 231〜240 行（`AC2: props は ゴール・期限（dueChip の値）・ファイル の 3 行…`。`{ name: 'ファイル', value: '案件/社内システム.md' }`）。`grep -rn "name: 'ファイル'\|data-name=\"ファイル\"" tests src | cut -d: -f1,2` が、`src/bridge/dashboard.ts` 247 行・`tests/unit/bridge-dashboard.test.ts`・`tests/obs-e2e/dashboard-board.e2e.ts` 181〜189 行（この E2E は TASK-149 が置き換える。**この task では触らない**）。
- 案件の `location`（置き場所。`src/bridge/dashboard.ts` 357 行 `location: { text: p.path, target: target(p.path, 0) }`）は**そのまま**（案件タブの「フォルダごと」・ピックアップの置き場で使う）。

**変える前と後**（`src/bridge/dashboard.ts`）:
- 229 行のコメント: 前 `…（優先度・緊急度は除く。どちらも専用の列がある）、ファイルを後ろに足す。` → 後 `…（優先度・緊急度は除く。どちらも専用の列がある）。「ファイル」の行は出さない（2026-12-09 の要望。置き場所は location で渡す）。`
- 247 行: `  out.push({ name: 'ファイル', value: p.path })` → **削除**（`return out` はそのまま）。
- 引数の `p`（`ProjectNode`）は、ほかの所で使っているので、引数は変えない（`p.heading`・`p.path` は 233〜234 行で使う）。

**テストの置き換え（`tests/unit/bridge-dashboard.test.ts` 229〜240 行）**:
| 前 | 後 |
|---|---|
| コメント「前: ゴール・期限・次の区切り・ファイル の 4 行 → 後: ゴール・期限・ファイル の 3 行」の 2 行 | 後ろに 1 行足す: `// 2026-12-09 の要望: ファイルの行も出さない。前: ゴール・期限・ファイル の 3 行 → 後: ゴール・期限 の 2 行` |
| `it('AC2: props は ゴール・期限（dueChip の値）・ファイル の 3 行。次の区切り・優先度・緊急度の行がない', …)` と `expect(main.props!).toEqual([ゴール, 期限, { name: 'ファイル', value: '案件/社内システム.md' }])` | 題を `'AC2: props は ゴール・期限（dueChip の値）の 2 行。ファイル・次の区切り・優先度・緊急度の行がない'` に。`toEqual` から `ファイル` の行を消す。`expect(main.props!.some((r) => r.name === 'ファイル')).toBe(false)` を足す |
| `main.props!.some((r) => r.name === '優先度')`・`'次の区切り'` の確かめ | 変えない |
- 足す確かめ: 別の案件（`other`）の `props` にも `ファイル` がない。`location.text` は `'案件/社内システム.md'` のまま（`main.location!.text`。**location は変わらない**）。
- 前の確かめが残す事実（`goal`・`due` の値・並び）は変えない。置き換えの対応を実装メモに書く。

**場合分け**: メタ行が 0 件の案件（`props` が `[]`）・ゴールがない案件（ゴールの行がなく、dashboard が「書く」の行を足す。ext は関知しない）。

**範囲の外**: 実機 E2E（`dashboard-board.e2e.ts` 場面 5。TASK-149）・dashboard の部品（M102）・`location`・案件の VM のほかの項目。`npm run build` を動かさない。

**読むカード**: governance-005 の T0・T2。**難易度・モデル**: 実装 2 ／ レビュー 2。推奨 実装 Nemotron（`--auto`・30 分）か Haiku 5.5（low）／ レビュー Haiku 5.5（medium）。理由: 1 行の削除とテストの置き換え。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 単体: projectProps が返す props は ゴール・期限 の 2 行で、ファイル・次の区切り・優先度・緊急度の行がない。location.text は案件ファイルのパスのまま
- [ ] #2 静的: 置き換えの前 → 後が実装メモにある。npm run check が 0 error。dashboard-board.e2e.ts は触っていない
<!-- AC:END -->

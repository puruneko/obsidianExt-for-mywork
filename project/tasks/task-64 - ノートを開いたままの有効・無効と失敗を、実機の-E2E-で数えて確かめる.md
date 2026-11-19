---
id: TASK-64
title: ノートを開いたままの有効・無効と失敗を、実機の E2E で数えて確かめる
status: To Do
assignee: []
created_date: '2026-11-19 11:17'
labels:
  - lifecycle
  - test
  - 'review:unreviewed'
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
milestone: m-17
dependencies:
  - TASK-63
references:
  - doc-26
  - project/docs/plans/obsidian-check-plan-report_20261119.html
  - tests/obs-e2e/smoke.e2e.ts
  - tests/obs-e2e/helpers/obsidian-helpers.ts
priority: high
ordinal: 64000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 実機確認（2026-11-19）の「6 個ずつ出る」は、今の実機の E2E がノートを開く前にプラグインを有効にしていて、「ノートを開いたまま有効にする」「有効⇄無効をくり返す」「読み込みに失敗したあと」の場面がなく、部品の数も数えていなかったため、見つからなかった（改修プラン `project/docs/plans/obsidian-check-plan-report_20261119.html` の 2 章「なぜ今まで見つからなかったか」）。前の task（TASK-63）の直しを、実機で数えて確かめる。

**今の状態（2026-11-19 に確かめた）**: `tests/obs-e2e/smoke.e2e.ts` の 15〜32 行が `app.plugins.disablePlugin('mywork')`・`enablePlugin('mywork')` を `browser.execute` の中で呼ぶ（書き方の見本）。`tests/obs-e2e/helpers/obsidian-helpers.ts` に `openFile`・`writeVaultFile`・`deleteVaultFile` がある。テスト用の md は、テストの中で作って消す（`source-mode.e2e.ts` の 5〜15 行の形）。

**足すもの**: `tests/obs-e2e/lifecycle.e2e.ts`（新しく作る）。使う md（テストの中で作る。名前 `読み込みの確かめ.md`）:

```text
# 読み込みの確かめ
- @期限: 2026-12-18
## 準備
- [>] 依頼文を書く
- [ ] 候補を集める
```

数えるもの（`browser.execute` で）: ① `app.workspace.editorExtensions.length` ② 開いているノートの葉（`.workspace-leaf.mod-active`）の中の状態の箱 `[data-testid="mw-state"]` の数 ③ 同じく `.mw-lens-panel` の数。

基準の数: テストの最初（どの場面より前。プラグインが有効で、ノートを開いた状態）の ① を `base` として覚える。推測: ほかのプラグインがないテスト用の Vault では 5（Obsidian 本体 1＋mywork 1。TASK-63 で mywork の登録は配列 1 つになるため。オーナーの実機の 5 は、直す前の 4 つの登録のときの値）。実際の値を実装メモに書く。`base` が 5 でも 2 でもよいが、場面の前後で変わらないことを確かめる。

場面（それぞれ 1 件。どれも、最後にプラグインを有効に戻し、md を消す）:
1. ノートを開いたまま、無効 → 有効 → ① が `base`、② が 2、③ が 1。
2. ノートを開いたまま、無効⇄有効を 3 回くり返す → ① が `base`、② が 2、③ が 1。
3. わざと失敗させる: `window.__myworkFailLoad = true` にしてから、無効 → 有効（`enablePlugin` は false を返すか、例外を出す。どちらでもよい）→ ① が「無効にしていたときの数」（`base` − mywork の分）と同じ、② が 0、③ が 0。そのあと `window.__myworkFailLoad = false` にして有効 → ① が `base`、② が 2、③ が 1。
4. 無効にする → ① が「`base` − mywork の分」、② が 0、③ が 0。

- 「mywork の分」は、場面 4 の前後の ① の差で決める（定数で書かない）。
- 待ち: 有効にしたあと、② が期待の数になるまで `browser.waitUntil`（上限 5 秒）。`sleep` で待たない。

**場合分け**: `enablePlugin` が失敗のときに例外を投げる版と、false を返す版のどちらでも、場面 3 が通るように、`try { await app.plugins.enablePlugin('mywork') } catch {}` で包む。

**守ること**: オーナーの Vault を読まない・書かない（`tests/obs-e2e/vault/` だけ）。ほかの E2E のファイルを変えない。テストのための入口（`__myworkFailLoad`）を、テストの最後に必ず false に戻す（後のテストに響かないように）。

**範囲の外**: ソースモードの E2E（M19）。Windows の実機での確かめ（M20 の確認手順。オーナーが行う）。

**E2E のコマンド**（AGENTS.md のとおり）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/lifecycle.e2e.ts > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 場面 1: ノートを開いたまま無効→有効で、editorExtensions.length が base、箱が 2、.mw-lens-panel が 1（実機の E2E。tests/obs-e2e/lifecycle.e2e.ts）
- [ ] #2 場面 2: 無効⇄有効を 3 回くり返しても、場面 1 と同じ（実機の E2E）
- [ ] #3 場面 3: __myworkFailLoad を true にして有効にしたあと、editorExtensions.length が無効のときの数と同じで、箱 0・.mw-lens-panel 0。false に戻して有効にすると場面 1 と同じ（実機の E2E）
- [ ] #4 場面 4: 無効にすると、箱 0・.mw-lens-panel 0 で、editorExtensions.length が base − mywork の分（実機の E2E）
- [ ] #5 base の実際の値と mywork の分の値が実装メモにある
- [ ] #6 実機の E2E の全件と npm run check が終了コード 0
<!-- AC:END -->

---
id: TASK-64
title: ノートを開いたままの有効・無効と失敗を、実機の E2E で数えて確かめる
status: Done
assignee: []
created_date: '2026-11-19 11:17'
updated_date: '2026-11-19 13:48'
labels:
  - lifecycle
  - test
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
  - 'review:approved'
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
- [x] #1 場面 1: ノートを開いたまま無効→有効で、editorExtensions.length が base、箱が 2、.mw-lens-panel が 1（実機の E2E。tests/obs-e2e/lifecycle.e2e.ts）
- [x] #2 場面 2: 無効⇄有効を 3 回くり返しても、場面 1 と同じ（実機の E2E）
- [x] #3 場面 3: __myworkFailLoad を true にして有効にしたあと、editorExtensions.length が無効のときの数と同じで、箱 0・.mw-lens-panel 0。false に戻して有効にすると場面 1 と同じ（実機の E2E）
- [x] #4 場面 4: 無効にすると、箱 0・.mw-lens-panel 0 で、editorExtensions.length が base − mywork の分（実機の E2E）
- [x] #5 base の実際の値と mywork の分の値が実装メモにある
- [x] #6 実機の E2E の全件と npm run check が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
【絶対守る 7 か条】（governance-001 より）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードと要約の行だけを読む。見えなかった部分のためにもう一度動かさない。
2. ファイルの編集は編集ツール（Edit・Write）だけ。sed -i・cat >・ヒアドキュメントで書き換えない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。変えずに同じコマンドを動かさない。
4. 同じ失敗が 2 回続いたら再実行をやめ、ログの最初のエラー行から原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 実装を始めるとき時刻を確かめ、目安を書く。目安の 2 倍を過ぎたら止まりの報告を書いて止まる。
7. 長い出力を取り込まない（git・grep・ls は絞る）。会話には「したこと → 次にすること」の 1 行だけ。

目安 50 分（開始 22:37）

【計画】（M18・TASK-64: ノートを開いたままの有効・無効と失敗を、実機の E2E で数えて確かめる）
- 前提: TASK-63 は Implemented（コミット 3c45da4）。
- 変えるファイル: tests/obs-e2e/lifecycle.e2e.ts（新しく作る。ほかの E2E のファイルは変えない）。
- 順番: (a) 数えるもの（app.workspace.editorExtensions.length・.workspace-leaf.mod-active の [data-testid="mw-state"]・.mw-lens-panel）を browser.execute で読む関数を作る。(b) 基準 base を、プラグインが有効でノートを開いた状態で覚える。(c) 場面 1〜4 を 1 件ずつ書く（無効⇄有効・くり返し 3 回・__myworkFailLoad の失敗と false に戻す・無効）。(d) 後片付け（__myworkFailLoad を false に戻す・有効に戻す・md を消す）。
- 確かめ方: 1 ファイルずつ。最初の run は lifecycle.e2e.ts 1 件（終了コードと要約だけ）。落ちたら 7 か条 4・5 に従う。新しく書いた E2E は 3 回通す（governance-005 の 2）。全件の E2E は M18 の完了の前に 1 回（TASK-63 の AC#5 を含む）。
- 数の記録: base と mywork の分（場面 4 の前後の差）を、実装メモに書く。Node 側の console.log で、ログのファイルに出す。
- 仮定: 場面 3 の enablePlugin は、失敗で例外を投げるか false を返すかのどちらでも通すため、browser.execute の中で try/catch する。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
確かめ: 実機の E2E（tests/obs-e2e/lifecycle.e2e.ts）を 1 ファイルずつ 3 回動かし、いずれも 4 passing（終了コード 0）。
数: base = 2（Obsidian 本体 1＋mywork 1。テスト用 Vault にはほかのプラグインがない）。mywork の分 = 1（場面 4 の無効の前後の差。TASK-63 で mywork の登録は配列 1 つ）。
判断: 場面 3 の enablePlugin は browser.execute の中で try/catch し、例外でも false でも通す。__myworkFailLoad は、場面 3 の finally と after フックで必ず false に戻す。
判断: 数の期待（base・mywork）は定数で書かず、テスト中の数の差で決めた（依頼の指示どおり）。

全件（M18 の完了の前の 1 回）: npm run test:obs 終了コード 0、32/32 ファイル完了、passing 合計 216・failing 0（ログ /tmp/ai-obs-final.log）。npm run check 終了コード 0。npm run test:unit 457/457。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
したこと: tests/obs-e2e/lifecycle.e2e.ts を新しく作った（テストの md「読み込みの確かめ.md」をテストの中で作って消す）。ノートを開いたまま、数を 3 つ数える（workspace.editorExtensions の長さ・前に出ている葉の状態の箱・レンズの枠）。場面 1 無効→有効、場面 2 無効⇄有効を 3 回、場面 3 __myworkFailLoad で失敗（finally で必ず false に戻す）→ 直して有効、場面 4 無効（mywork の分は前後の差で決める）。後片付けで入口を false に戻し、有効に戻し、md を消す。
数: base = 2（Obsidian 本体 1＋mywork 1）、mywork の分 = 1。
確かめ（コマンドと結果）: npm run test:obs -- --spec tests/obs-e2e/lifecycle.e2e.ts を 3 回（4 passing、いずれも終了コード 0）。全件の npm run test:obs 終了コード 0・32/32 ファイル・passing 合計 216・failing 0。npm run check 終了コード 0。npm run test:unit 457/457。
受け入れ基準との対応: #1〜#4 は lifecycle.e2e.ts の場面 1〜4（実機）でチェック済み。#5 は base と mywork の値（実装メモ）。#6 は全件の E2E と check。
残っていること: なし（M18 の 2 件は Implemented。Done と review:approved はレビュー AI が付ける）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-19 22:58・M18）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: `git show b500791`（tests/obs-e2e/lifecycle.e2e.ts）。`npm run test:obs -- --spec tests/obs-e2e/lifecycle.e2e.ts` → 4 passing・終了コード 0（base=2・mywork=1。実装メモと一致）。全件の結果は実装メモ（216 passing・check・unit 457）。
- まとめ: AC#1〜#6 を満たす。場面 3 は失敗後に extensions=無効時の数・箱 0・レンズ 0 を確かめ、finally と after で `__myworkFailLoad` を false に戻す。待ちは waitUntil で sleep なし。数の期待は定数でなく差で決めている。
- 参考（合否に数えない）: 場面 3 が数えるのはエディタの部品・箱・レンズで、ビュー・コマンド・イベントは数えていない。なお失敗の入口はコマンド登録より前なので、この経路ではコマンドは登録されない。TASK-63 の差し戻しで catch が直れば、場面 3 の結果は変わらない見込み（推測）。

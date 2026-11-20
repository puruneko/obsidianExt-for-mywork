---
id: TASK-62
title: ノートを開いたまま mywork を有効にすると読み込みに失敗する件で、markdownEditor の直しを取り込み、実機の E2E で確かめる
status: To Do
assignee: []
created_date: '2026-11-19 07:44'
labels:
  - bug
milestone: m-16
dependencies: []
references:
  - src/main.ts
  - tests/obs-e2e/smoke.e2e.ts
  - wdio.conf.mts
priority: high
ordinal: 62000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーが Windows 11 の検証用 Vault（`.obsidian/plugins/開発中`）で TASK-61 の `main.js` を確かめようとしたところ、トースト「プラグイン"mywork"の読み込みに失敗しました。」が出て、有効にならなかった（2026-11-19 の報告）。大規模改修（feedback2）の前の版では、同じ手順で有効にできていた。TASK-61 の確認依頼-001 は、この件で止まっている。

**調べて分かったこと（2026-11-19）**:
- 原因はこのリポジトリではなく、markdownEditor-for-mywork の部品にある。直しは markdownEditor の **TASK-37**（「部品を開いているエディタに後から足したとき、レンズのメタ情報のスイッチを読む処理で落ちないようにする」）で行う。
- 起こる条件: md のノートが開いている状態で mywork を有効にする（設定の「コミュニティプラグイン」で ON にする、または `disablePlugin` の後に `enablePlugin` を呼ぶ）。Obsidian の起動時の読み込みでは起きない。
- 例外: `Plugin failure: mywork TypeError: Cannot read properties of undefined (reading 'remember')`。スタックは `rememberedShowMeta` ← `lensShowMeta`（markdownEditor の `src/lens/lens.ts`）← meta-fold の StateField の `update`。
  - 流れ: `registerEditorExtension` が、開いているエディタに部品を後から足す。その直後のトランザクションで `lensShowMeta(tr.startState)`（部品を足す前の状態）を読む。足す前の状態にはホストの facet がなく、`undefined.remember` で落ちる。
- 再現: 実機の E2E の形（wdio-obsidian-service・Obsidian 1.15.1・installer 1.5.8）で、検証用 Vault の写し（ノートが開いている）を開き、`disablePlugin('mywork')` の後に `enablePlugin('mywork')` を呼ぶと `false` が返り、上の例外が出た。テスト用 Vault（`tests/obs-e2e/vault/`）の smoke は通る。最初にノートを開かないためで、今の E2E ではこの件を見つけられない。
- 違うと確かめたこと:
  - ファイル: Windows 側の `main.js`・`styles.css` はリポジトリのビルドと md5 が同じで、`manifest.json` も正しい。
  - Obsidian の版: Windows 側は Electron 39 / Chrome 142 で、古いブラウザの問題ではない。
  - 仮の環境: Vault の 45 件の md と検証用 `data.json` を使い、仮の API で `onload()` を動かしても落ちない。
  - フォルダ名: `開発中` と id `mywork` が違っても、Obsidian 1.15.1 は id で読むので問題ない（再現は `mywork` フォルダで起きた）。
- コンソールに何も出なかった点: Obsidian 本体は、トーストと同時に `console.error("Plugin failure: mywork", …)` を出す（再現では取れた）。Windows 側で出なかった理由は未確認（コンソールの絞り込み・見ている文脈の違いの可能性）。
- 当面の回避（オーナー向け。未確認）: ノートのタブを全部閉じてから有効にする。または、Obsidian を閉じた状態で `community-plugins.json` を `["mywork"]` にしてから起動する。

**すること**（markdownEditor の TASK-37 が Done になってから）:
1. `npm run build` で、markdownEditor の直しを取り込んだ `main.js` を作る（`mywork-md-editor` は `file:../markdownEditor-for-mywork`。markdownEditor の `dist` が作り直されていることを確かめる）。
2. 実機の E2E を足す（`tests/obs-e2e/late-enable.e2e.ts`）。場面:
   1. テスト用 Vault の `案件/社内システム.md` を開く（`app.workspace.openLinkText`）。Markdown のエディタが 1 つ以上あることを `expect` で確かめる。
   2. `app.plugins.disablePlugin('mywork')` の後に `app.plugins.enablePlugin('mywork')` を呼ぶ。戻り値が `true`。
   3. 2 の間の `console.error` に `Plugin failure` を含む行が 0 件。`console.log` に `mywork: loaded` が出る（集め方は `smoke.e2e.ts` と同じ）。
   4. 開いていたエディタに、mywork の部品が効いている（`window.__mywork.paths()` が、開いたノートのパスを返す）。
3. この E2E を、markdownEditor の直しの前の `main.js` で動かすと失敗することを、1 回だけ確かめる（直しが効いていることの確かめ。結果を最終要約に書く）。
4. TASK-61 の確認依頼-001 へ、確かめ直してもらえるように、`連絡` を書く。

**範囲の外**: markdownEditor のコードの直し（TASK-37。このリポジトリでは直さない）。

**期待が変わる既存のテスト**: ない。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 markdownEditor の TASK-37 の直しを取り込んだ `main.js` を作ってある
- [ ] #2 ノートを開いたまま mywork を無効にして有効にすると、`enablePlugin` が `true` を返し、`Plugin failure` が出ない（実機の E2E `late-enable.e2e.ts`）
- [ ] #3 有効にした後、開いていたエディタに部品が効いている（実機の E2E）
- [ ] #4 直しの前の `main.js` では、この E2E が失敗したことを最終要約に書いてある
- [ ] #5 TASK-61 の `## コミュニケーション` に、確かめ直しの連絡を書いてある
- [ ] #6 `npm run test:unit`・`npm run check`・`npm run build`・実機の E2E の全件が終了コード 0
<!-- AC:END -->


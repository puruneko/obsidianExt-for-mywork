---
id: TASK-72
title: フォルダでまとめているときも案件を並べ替えられるようにし、優先度に書く並びを組み立てる
status: Done
assignee: []
created_date: '2026-11-26 01:47'
updated_date: '2026-11-26 05:34'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - 'review:approved'
milestone: m-20
dependencies:
  - TASK-71
references:
  - doc-27
  - project/docs/plans/request-plan-report_20261125.html
  - src/bridge/dashboard.ts
  - src/obsidian/views/DashboardView.ts
  - tests/unit/bridge-dashboard.test.ts
priority: medium
ordinal: 72000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの答え（質問-110 A）: フォルダでまとめているときも、まとめの中でだけ並べ替えられるようにする（dashboard の M11 の TASK-22 がダッシュボードの側。計画 doc-27 の目的）。今は、フォルダでまとめているとき、このリポジトリが案件の `sortable` を false にして、ドラッグを止めている。

**今の状態**（2026-11-26 に確かめた）: `src/obsidian/views/DashboardView.ts` の `buildProps` が、`groupByFolder` のとき `shownBoard = { ...narrowed, projects: orderByFolder(narrowed.projects).map((p) => ({ ...p, sortable: false })) }`（131〜133 行付近。「まとめているあいだは、ドラッグでの並べ替えを止める」）。`orderByFolder(projects)`（`src/bridge/dashboard.ts`）は、フォルダ名の順（`''` が最初）に安定に並べる。`reorder(ids)`（245 行付近）は `ids` を案件の並びにして `renumberPriorities(index, ordered)`（優先度を振り直す）で、ファイルごとに書く。案件の id は `<パス>#<行>`（`projectKey`・`parseTaskKey`）、フォルダは `folderOf(path)`。dashboard 側（M11 の TASK-22）は、フォルダでまとめているとき、`onReorder` に「全部の案件の今の並び（`board.projects` の順。ここではフォルダ順）の中で、そのフォルダの案件の席に、新しい順で入れ直した並び」を渡す。

**変える場所**:
- `src/bridge/dashboard.ts`: `mergeFolderOrder`（AC）と `shownBoardOf(narrowed: BoardVM, groupByFolder: boolean): BoardVM`（`groupByFolder` なら `{ ...narrowed, projects: orderByFolder(narrowed.projects) }`、そうでなければ `narrowed`。`sortable` は触らない）を足す。`mergeFolderOrder` の `folderOf` の引数は `(id: string) => string`。
- `src/obsidian/views/DashboardView.ts`: `buildProps` の `shownBoard` を `shownBoardOf(narrowed, groupByFolder)` にする。`reorder(ids)` の先頭で、`groupByFolder` なら `ids = mergeFolderOrder(baseIds, ids, (id) => folderOf(parseTaskKey(id)?.path ?? ''))`（`baseIds` は `toBoardVM(index, clock, plugin.settings).projects.map(p => p.id)`。フォルダでまとめる前の、優先度の並び）。
- テスト: `tests/unit/bridge-dashboard.test.ts` に AC の場面。実機の E2E は `tests/obs-e2e/dashboard.e2e.ts`。ドラッグは既存の場面のマウス操作（`browser.performActions`）のやり方を使う。dashboard の新しい操作（行のどこでもつかめる）は、dashboard の M11 の `dist/` を読む。

**場合分け**: `sortMode` が `'priority'` でないとき、`sortable` は元の値（false）のまま。対象（`narrowed`）で絞っているとき、`baseIds` は絞った案件だけ（`reorder` の `ids` と同じ集合）。フォルダが 1 つしかないとき・案件が 1 件のとき、`mergeFolderOrder` は同じ並び。

**範囲の外**: ダッシュボードの操作（dashboard の M11）。並びの既定（前の task）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `mergeFolderOrder(baseIds, receivedIds, folderOf)`（`src/bridge/dashboard.ts`）が、`baseIds`（今の優先度の並び）の中の各フォルダの席に、`receivedIds`（ダッシュボードから来た並び）の中のそのフォルダの案件を、来た順で入れ直した並びを返す（単体。`baseIds = ['a1','b1','a2','b2']`・フォルダは a が F1、b が F2・`receivedIds = ['a2','a1','b1','b2']`（F1 の中で入れ替え）→ `['a2','b1','a1','b2']`。F2 の中で `['a1','a2','b2','b1']` が来たら → `['a1','b2','a2','b1']`。来た並びがフォルダ順のままで何も変わらないとき → `baseIds` と同じ中身）
- [x] #2 `receivedIds` が `baseIds` と同じ集合でないとき（長さが違う・知らない id がある）は、`receivedIds` をそのまま返す（単体）。元の配列を変えない
- [x] #3 `DashboardView.buildProps` の、フォルダでまとめているとき（`groupByFolder`）の `shownBoard` が、案件の `sortable` を false に上書きしない（`sortMode` が `'priority'` のとき true のまま。`'standard'`・`'nextMilestone'` のとき false のまま。`toBoardVM` の元の値）（単体。`src/bridge/dashboard.ts` に、この組み立てを純粋な関数 `shownBoardOf(narrowed, groupByFolder)` として切り出して確かめる）
- [x] #4 `DashboardView.reorder(ids)` が、`groupByFolder` のとき、`mergeFolderOrder(今の優先度の並びの id, ids, 案件の id → フォルダ)` の結果を `renumberPriorities` に渡す。`groupByFolder` でないときは、今までどおり `ids` をそのまま使う（単体は `mergeFolderOrder` で、`reorder` の道は実機の E2E で確かめる）
- [x] #5 実機の E2E（`tests/obs-e2e/dashboard.e2e.ts` に 1 場面。テストの中で `writeVaultFile` で、2 つのフォルダに 2 件ずつの案件（`@優先度` 付き）の md を作り、あとで消す）: 「フォルダごとにまとめる」を ON・並びを「優先度」にして、片方のフォルダの案件を行のどこかを押して、同じフォルダのもう 1 件の上へドラッグすると、その 2 件の `@優先度` が入れ替わり、もう片方のフォルダの 2 件の `@優先度` の相対的な順（どちらが大きいか）は変わらない（実機の E2E。ログに `failing` が 0）
- [x] #6 `npm run test:unit`・`npm run check`・実機の E2E の `dashboard.e2e.ts` が終了コード 0。全件は完了の前に 1 回（レビュー）。doc-20 の案件タブの節に「フォルダでまとめているときも、まとめの中で並べ替えられる」と書いた（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る7か条: 1.テスト・ビルドにパイプをつながない。2.編集は編集ツールだけ。3.1回に1つ変え関係するテストだけ。全件は完了前に1回。4.同じ失敗2回で再実行をやめる。5.別プログラム絡みは単体で確かめる。6.開始時にdate、目安の2倍で止まる。7.長い出力を取り込まない。
目安 30 分（開始 11:43）。bridge/dashboard.ts に mergeFolderOrder・shownBoardOf、DashboardView の buildProps・reorder、単体、E2E 1場面、doc-20。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
レビュー合格（条件つき）。M22（TASK-73）でビルドが通ったあとの E2E が残る（残りの AC は task の ## レビュー に記載）。

- 任意の指摘に対応: reorder の applyToFile を try/finally にし、途中で失敗しても refresh() に届くようにした。
- M22 でビルドが通ったあと（2026-11-26）: AC4・AC5 は未チェック。dashboard.e2e.ts の AC5 の場面は、まず writeVaultFile が親フォルダなしで失敗していたため helper に親フォルダ作成を足して直した。その後は、ドラッグ後に優先度が入れ替わらず未通過。単独の確認では、reorder を直接呼ぶと 甲2=2・甲1=3 となり乙の順も保たれ（ロジックは正しい）、同じドラッグを単独の spec で動かしても通る。同じ spec の前の場面を経たときだけ失敗するので、前の場面の状態との相互作用の疑い（原因は未特定）。位置の測り直し・待ち・スクロールを試したが直らず、3 回で止めた。

- AC5 は、前の場面（閉じた案件の一覧）のモーダルが残って、ドラッグの座標が modal-bg に当たっていたのが原因（テストの作り）。直した: 前の場面の最後でモーダルを閉じる（closeModals）。場面 4 の始めにも閉じる。ドラッグの直前に、つかむ点が案件の行の中・落とす点が案件の行の中かを確かめる。dashboard.e2e.ts 12 件通過。
- 全件 E2E（2026-11-26 13:4x、calendar ff52a70・markdownEditor M22 の dist でビルドし直し）: 34 spec 中 31 通過・3 失敗。(1) context-click.e2e.ts は全件の中で最後の場面（タブのヘッダへの Ctrl+右クリック）が『disconnected: not connected to DevTools』で落ちたが、単独では 7 件通過（全件のときだけ。原因未特定）。(2) jump.e2e.ts は M21 の既定の並び（優先度）で順が変わった期待を直して単独 7 件通過（全件の走行ののち直したので全件では失敗として残る）。(3) meeting.e2e.ts『カレンダーのその時間には…』は、Alt+M で作る会議メモが『今』の時刻で、14:00 固定の会議メモ 2 件と重なる時間帯（この走行は 13:4x）に走ったため +n に入って見えず落ちる（時刻に左右されるテスト。M21・M22 の変更ではない。直すのは別の作業）。markdownEditor の M22（日時ヘルパー・Esc）が原因で落ちた spec はなかった。
<!-- SECTION:NOTES:END -->

## レビュー

### レビュー-001（2026-11-26 13:05・M21）

- 判定: 条件つき合格（OK でない必須 0 件。M22 のビルド回復後の E2E が残る）
- 見たもの: コミット 0cffe8b の差分（`bridge/dashboard.ts`・`DashboardView.ts`・単体・E2E・doc-20）。`npx vitest run tests/unit/bridge-dashboard.test.ts`（3 ファイルで 66 passed、終了コード 0）
- まとめ: AC1〜3 を満たす。`mergeFolderOrder` は task の例（F1 入れ替え・F2 入れ替え・変化なし・集合が違うとき・元の配列を変えない）をそのまま単体にしている。`reorder` は `groupByFolder` のとき `baseIds`（優先度の並びのうち来た id だけ）へ入れ直し、そうでなければ `ids` のまま。書き込みのあと必ず `refresh()` を呼ぶので、書き換えが 0 件でも滑った行が残らない（dashboard の `onReorder` の決まり）。`sortable` の食い違い（task 本文は優先度のときだけ true と読めるが、`toBoardVM` は常に true）は、実装メモに書かれていて、既存の動き（まとめないときも常に true）と同じなので、判断は妥当。AC3 の単体は「上書きしない」を確かめるもので、task の本文の読みとは違うが仕様どおり。AC4 の `reorder` の道・AC5・6 は M22 のあと。

#### 001 `reorder` の途中で書き込みが失敗したとき、`refresh()` が呼ばれないことについて（任意）

`applyToFile` が例外を投げると `this.refresh()` に届かず、並びが滑ったまま残りうる（`DashboardView.ts` の `reorder`）。`try/finally` にすると、失敗しても並びが元に戻る。ふだんは起こらないので見送ってよい。

- [ ] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 確認: レビュー-002 で OK。`DashboardView.ts` の `reorder` が try/finally で `refresh()` を呼ぶ形になっていることを `git show ff3fd53` で確かめた。（実装 AI の「反映:」の記入はまだ。実装メモには書かれている）

**M22 の後の E2E で確かめる残り（この task）**: AC4（`reorder` の道。E2E で確かめる）・AC5（`dashboard.e2e.ts` の場面 4。作成済み・未実行）・AC6（`npm run check` と `dashboard.e2e.ts` が終了コード 0）。

### レビュー-002（2026-11-26 13:25・M21 の残り。コミット ff3fd53）

- 判定: 差し戻し（OK でない必須 1 件）
- 見たもの: `git show ff3fd53`（`DashboardView.ts` の try/finally・`dashboard.e2e.ts`・`obsidian-helpers.ts`）。`npm run test:obs -- --spec tests/obs-e2e/dashboard.e2e.ts` → 11 passing・1 failing（場面 4）。切り分けに、同じ spec の写しで、場面 4 のドラッグの直前の状態を記録した（実行後に削除）。
- まとめ: 001（任意。try/finally）は直っていて OK。場面 4 の失敗は **テストの作り（前の場面の状態の残り）**。アプリの不具合ではない。issue の決まり（AC5）は誤っていない。

#### 002 場面 4 の前に、前の場面の Obsidian のモーダルが開いたままで、ドラッグがその背景に当たることについて（必須）

事実: 場面 4 のドラッグの直前に、取っ手の座標（399, 406）の `elementFromPoint` が `modal-bg` を返し、`.modal-container` に「古い案件案件/社内システム.md」の画面が開いたまま残っている。ポインタが案件の取っ手ではなくモーダルの背景に当たるので、`onRowDown` が呼ばれず、優先度が変わらない。単独の spec で通るのは、このモーダルが開いていないため。前の場面を経たときだけ失敗する、という実装メモの観察と合う。実装メモの「位置の測り直し・待ち・スクロール」が効かなかったのも、位置ではなく上に載ったものが原因のため。
根拠: AC5（実機の E2E の場面が通ること）を満たさない。AC4（`reorder` の道）も、この場面が通らないと実機で確かめられない。
直し方の案: 場面 4 の始めに、開いているモーダルを閉じる（`.modal-container .modal-close-button` をクリックするか、`Escape` を送り、`.modal-container` が 0 個になるまで待つ）。できれば、そのモーダルを開いた前の場面の後始末にも足す。ドラッグの直前に、取っ手の座標の `elementFromPoint` が案件の行の中であることを確かめると、同じ原因を早く見つけられる。
どうなれば OK か: `dashboard.e2e.ts` が終了コード 0（場面 4 が通る）。AC4・5・6 のチェックを付けられる。

- [ ] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 確認: レビュー-003 で OK。`closeModals()` を前の場面の後始末と場面 4 の始めに足し、ドラッグ直前に取っ手・落とす点が案件の行の上であることを確かめる検査を足した。`dashboard.e2e.ts` → 12 passing。

### レビュー-003（2026-11-26 14:35・M21 の残り 2 回目）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: `git show 65d148f`（`dashboard.e2e.ts`・`jump.e2e.ts`）。`dashboard.e2e.ts` → 12 passing。`jump.e2e.ts` → 7 passing。
- まとめ: 002 は直った。検査の直しは弱めていない（直前の確認の `expect` が増えた）。`jump.e2e.ts` の期待の変更（旧案件が先頭 → 優先度の順）は、TASK-71 の既定の並びの変更に合い、実際の並びを丸写ししたものではなく優先度の 1 番が先頭という決まりから書かれている。AC4・5・6 のチェックを付けた。

## コミュニケーション

- お知らせ（実装 AI）: AC4 の `reorder` の道と AC5（実機の E2E。`dashboard.e2e.ts` の「フォルダごとにまとめる」の describe に場面 4 を足した）は、ビルドが markdownEditor の `dist/` の食い違い（TASK-70 のお知らせを参照）で通らないため未確認。AC4 のチェックは付けていない。
- 気づき: task の本文は「`toBoardVM` の `sortable` は、並びが priority のとき true・ほかは false」と読めるが、`src/bridge/dashboard.ts` では常に `sortable: true`（並びの判定は部品が `sortMode` で行う）。AC3 の単体は「元の値のまま（`orderByFolder` の結果と同じ）」で確かめた。
- 判断: `reorder` の `baseIds` は、優先度の並びの全案件のうち `ids` に入っているものだけ（絞り込み中の `ids` と同じ集合）にした。書き換えがなくても `reorder` の最後に `this.refresh()` を呼ぶ（dashboard M11：受けた側が並びを差し替えないと、滑った行が残る）。
- 仮定: E2E のドラッグは、既存の場面と同じ取っ手（`db-handle`）の中心から始める。

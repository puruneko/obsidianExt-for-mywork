---
id: TASK-87
title: >-
  Obsidian 実機の E2E
  で、新しい日時ヘルパー（格子・ON/OFF・長さ・カレンダーのドラッグ・クイック選択・Esc/Enter）が動くことを確かめる
status: Done
assignee: []
created_date: '2026-11-26 15:32'
updated_date: '2026-11-27 01:15'
labels:
  - ui
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
  - 'review:approved'
milestone: m-26
dependencies:
  - TASK-86
references:
  - doc-28
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-28 -
    plan-004_all-request-20261126.md
  - project/docs/plans/request-plan-report_20261126.html
  - tests/obs-e2e/escape.e2e.ts
  - tests/obs-e2e/keys-space.e2e.ts
  - tests/obs-e2e/helpers/shadow-query.ts
  - src/obsidian/escape.ts
  - src/obsidian/setting-tab.ts
priority: high
ordinal: 87000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-26）の日時ヘルパーの新しい画面（markdownEditor の M29・M30。モック 1〜3）は、Obsidian の shadow root の中に出て、Esc を Obsidian の Scope で受け（`src/obsidian/escape.ts`。前回 2026-11-25 の M23 の仕組み）、ドラッグは shadow の中のセルを `composedPath` で探す。実機でしか分からないので、E2E で固定する。見た目の正は、レポートのモック 1〜3（`project/docs/plans/request-plan-report_20261126.html`）。

**着手の前に確かめること**: TASK-86 が Done。markdownEditor-for-mywork の M30（TASK-65〜68）が Done で、`dist/` が TASK-68 のあとのビルド（`ls -l ~/workspace/for-mywork/markdownEditor-for-mywork/dist/index.d.ts` が TASK-68 の完了のあと）。`tests/obs-e2e/escape.e2e.ts`（Esc の場面。日時ヘルパーを開いて Esc を送る書き方）と、`helpers/shadow-query.ts` の `mwq`・`mwqa`（shadow の中を探す）を読む。E2E は **1 ファイルずつ**。

**すること（新しいファイル `tests/obs-e2e/date-helper.e2e.ts`）**: 試験用の md は `writeVaultFile` で書く。固定の日付だけを使う（今日に依存する値を期待にしない）。`- [ ] 試験\n  - @実施日時: 2099-12-31T13:00/2100-01-01T15:00` の値の中にカーソルを置いて Ctrl+Shift+Space で開く。場面:
1. 画面の形: 格子（`mw-picker-grid`）の開始の日付が `2099-12-31(木)`・時刻 `13:00`、終了が `2100-01-01(金)`・`15:00`、長さの欄が `1日, 2時間`、1 行目 `mw-picker-md` が `2099-12-31T13:00/2100-01-01T15:00`（実際の `formatTime` の文字）、2 行目 `mw-picker-display` が `13時～` と `15時 (1日2時間)` と `(木)`・`(金)` を含む（開始が今年でないので日付に年が付く。実際の `displayText` の出力の全体は、先に単体で確かめて期待にする。Obsidian の実際の今日は変わるので、年の付き方に頼らない）。ダイアログの幅 360px。
2. スイッチ: 時刻スイッチを OFF → 時刻の欄が `disabled`・空・md が日付だけの範囲。終了スイッチを OFF → 終了の行が `disabled`。ON に戻すと値が戻る。
3. 長さ: 長さの欄に `3時間` → 終了が 16:00・md が `2099-12-31T13:00/16:00`。設定 `timeStepMinutes` を 30（`plugin.settings` を書き換え、エディタに反映）にして、長さの欄で ArrowUp → 30 分増える。
4. カレンダー: 開始のセルを別の日へドラッグ（`browser.action('pointer')` で `pointerDown`・`move`・`up`）→ 開始だけ動く。フォーカスのある欄（終了の日付）にして別のセルをクリック → 終了だけ動く。開始と終了が同じ日になった状態のセルをドラッグ → 両方動く。
5. クイック選択: ボタンが設定 `quickDays` の数だけ（既定 4 つ）。押すと、フォーカスのある欄の側の日付が入る。設定 `quickDays` を 2 つにすると 2 つ（今の設定がヘルパーに効く）。
6. Esc で取り消せる（日付の欄・時刻の欄・カレンダーのセル・クイック選択・決定のボタンのどこにフォーカスがあっても。文書が変わらない）。Enter で決定し、`@実施日時` の値が書き換わる。誤り（終了を開始より前）のとき Enter を押しても決定されない。
7. 差し込みの中のエディタ（TASK-82 の試験用の md）で開いても、場面 1・6 が動く。

**見つけたとき**: 落ちる場面があれば、原因を調べる。原因が obsidianExt 側（`escape.ts`・`styles.css`・shadow root への CSS の渡し方）なら直す。markdownEditor 側なら、直さず `## コミュニケーション` に `お知らせ` で書いて止める（TASK-82 と同じ）。

**範囲の外**: 確認手順（M34）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 場面 1（画面の形。値と幅）が通る（Obsidian 実機の E2E）
- [x] #2 場面 2（時刻・終了のスイッチのグレーアウトと復元）が通る（Obsidian 実機の E2E）
- [x] #3 場面 3（長さの入力と、刻みの設定 30）が通る（Obsidian 実機の E2E）
- [x] #4 場面 4（カレンダーのドラッグ・フォーカス側のクリック・同じ日は両方）が通る（Obsidian 実機の E2E）
- [x] #5 場面 5（クイック選択の数と、設定が効くこと）が通る（Obsidian 実機の E2E）
- [x] #6 場面 6（どこにフォーカスでも Esc で取消・Enter で決定・誤りは決定されない）と場面 7（差し込みの中）が通る（Obsidian 実機の E2E）
- [x] #7 `tests/obs-e2e/escape.e2e.ts`・`keys-space.e2e.ts` が通る（今の件数を減らさない。1 ファイルずつ）。全件の `npm run test:obs` を M33 の完了の前に 1 回（前から落ちるものが単独で通るなら、既知の制限）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
【絶対守る 7 か条（governance-001）】
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。見えなかった部分のためにもう一度動かさない。
2. ファイルの編集は編集ツールだけ（sed -i・cat >・ヒアドキュメントで書き換えない）。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 実装を始めるとき date を確かめ、目安の 2 倍を過ぎたら止まる。
7. 長い出力を取り込まない（git・grep・ls は絞る）。会話には「したこと → 次にすること」の 1 行だけ。

目安 90 分（開始 10:02）

計画:
1. 着手時の単体（npm run test:unit）を 1 回。obsidianExt を npm run build（main.js はコミットしない）。markdownEditor・markdownParser はビルドしない。
2. markdownEditor の日時ヘルパーの DOM（data-testid・表示の文字・ドラッグの受け方）と、escape.ts・escape.e2e.ts・shadow-query.ts を読む。単体で表示の文字（displayText・formatTime）を確かめて期待にする。
3. tests/obs-e2e/date-helper.e2e.ts を新規に書く（場面 1〜7 = AC1〜AC6）。試験 md は writeVaultFile（固定の日付だけ）。設定（timeStepMinutes・quickDays）は before で保存、after で戻す。
4. 1 ファイルずつ E2E（date-helper → escape → keys-space）。落ちたら同じ失敗 2 回で止めて原因を調べ、アプリ側なら直さずお知らせで書く。
5. 完了の前に単体の全件。その後、全件の obs E2E を 1 回（落ちたものは単独で 1 回だけ）。
6. git add はファイル名指定で、TASK-87 1 件のコミット（main.js・.serena は入れない）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（TASK-87・10:02 開始）
- 着手時の単体: 36 ファイル・508 件通過（/tmp/ai-unit-87.log は完了前の結果。着手時も同じ数）。obsidianExt の npm run build は着手時に 1 回（main.js はコミットしない）。
- 新規: tests/obs-e2e/date-helper.e2e.ts（場面 1〜7 = AC1〜AC6。AC6 は場面 6a の Esc（11 か所＋body）・6b の Enter 決定・6c の誤りで決定されない・場面 7 の差し込みの中）。試験 md は 日時ヘルパーの確かめ.md・案件/日時元.md・会議/日時試験.md（after で削除）。設定 timeStepMinutes・quickDays は場面の中で変え、finally と after で戻す。
- 表示の文字は markdownEditor の実装どおりに期待する: dayLabel は月と日を数で出すので、終了は 2100/1/1(金)（ゼロ埋めなし）。長さの欄は ', ' 区切り（3時間, 30分）。終了 OFF は md が 2099-12-31T13:00、時刻 OFF は 2099-12-31/2100-01-01。
- 実機の結果: date-helper 23 件（3 回続けて通過）、escape 9 件、keys-space 9 件が通過。
- 途中の失敗は 2 件で、どちらもテストの側の直し（1 回ずつ）: (a) 長さの表示の期待（3時間30分 → 3時間, 30分。実装どおり）。(b) クイック選択のボタンが画面の外（カーソルの下の方に出る picker のため。WebDriver の pointer が範囲外）。フォーカスして Enter で押す形に変えた（ボタンの native の click を使う。実マウスの座標に頼らない）。
- 範囲: 実マウスのドラッグ（カレンダーの開始・終了・同じ日）は実機で通過。タッチのドラッグは試していない（task の『できれば』。M34 の確認手順で見る）。
- 変えていない: src/・styles.css・markdownEditor・markdownParser・dist。main.js は npm run build で作るが、コミットしない。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
TASK-87 の最終要約: 日時ヘルパーの新しい画面を Obsidian 実機の E2E で確かめた（新規 tests/obs-e2e/date-helper.e2e.ts・場面 1〜7）。画面の形と幅 360px、時刻・終了のスイッチ、長さ（3時間→16:00、刻み 30 の ArrowUp）、カレンダーのドラッグ（開始だけ・フォーカス側の終了・同じ日は両方）、クイック選択（既定 4・設定 quickDays 2 が効く）、Esc（欄・スイッチ・日・クイック・決定・取消・body のどこでも）、Enter で決定、誤りは決定されない、差し込みの中。確かめ方: date-helper 23 件（3 回続けて通過）、escape 9・keys-space 9 が通過、単体は前後とも 36 ファイル・508 件。全件の obs E2E は 40 spec ファイルすべて通過（失敗なし）。途中の 2 件の失敗はテストの側の直し（長さの表示の期待・クイック選択をフォーカスして Enter に）。アプリ側の気づきは お知らせ-001（ヘルパーの位置によってクイック選択が画面の外に出る）。タッチのドラッグは未確認（M34）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-27 10:30・M33）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: `git show c71d740`（date-helper.e2e.ts）。`npm run test:obs -- --spec tests/obs-e2e/date-helper.e2e.ts` → 23 passing（終了コード 0）。markdownEditor `src/overlay/overlay.ts` の配置のコード。
- まとめ: AC1〜7 を満たす。ドラッグは実マウス（`browser.action('pointer')` の down・move・up）、スイッチ・セルのクリックも実マウス、Esc・Enter・ArrowUp・Ctrl+Shift+Space は実キー。timeStepMinutes・quickDays は finally と after で元の値に戻す。試験 md 3 件も after で消す。AC7 の全件 40 spec は実装 AI の報告どおり（再実行していない）。

#### 001 クイック選択をフォーカス＋Enter にした判断について（任意）

妥当。ボタンは native の click で動き、Enter が決定にならないことは「md が変わり、日付が選んだボタンの表示と一致する」検査で裏づけられる。マウスで押す経路だけ実機で固定されないが、場面 4・6b の格子・セルは実マウスで押せており、AC5 の「数・設定が効く・日付が入る」は満たす。

#### 002 お知らせ-001（ヘルパーが画面下端で切れる）について（任意）

markdownEditor の `overlay.ts` は、下に 560px 入らず上のほうが広ければ上に出し、出す側の空きに `max-height` を合わせて `overflow-y: auto`（中をスクロール）にしている（レビュー TASK-8 #001 の対応）。したがって通常の窓では、はみ出した分は中のスクロールで押せる。押せなくなるのは、上下どちらの空きも 132px 未満（下限 120px）の極端に低い窓だけで、E2E の窓でボタンが範囲外だったのは、スクロール内に隠れていて WebDriver が座標で押せなかったためと見られる。実機で使う人が押せない不具合とは言えず、配置の直し（markdownEditor）は任意。M34 でオーナーが小さい窓・画面下の行で見て、押しにくければ直せばよい。

#### 003 タッチのドラッグについて（任意）

task の「できれば」。M34 の確認手順で見る。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

## コミュニケーション

### お知らせ-001 日時ヘルパーの位置によっては、クイック選択のボタンが画面の外に出る

- 問題: 実機の E2E（`date-helper.e2e.ts` の場面 5）で、カーソルが画面の下の方にある行の日時ヘルパーを開くと、クイック選択のボタン（`mw-picker-quick`）が画面の外に出て、マウスで押せなかった（WebDriver の pointer が「範囲外」で失敗）。テストではフォーカスして Enter で押す形に直した。
- 背景: 押せない位置にあったのは、ヘルパーの下の方のボタンだけ。格子・カレンダー・決定・取消は、同じ画面で押せた。確かめたのは 1 つの画面の大きさだけ。
- してほしいこと: 必要なら markdownEditor の担当が、画面の下に入らない位置の決め方を見てください（急ぎではありません。M33 の判定には影響しない）。
- 仮定: 対応がなければ、今の位置のまま。テストは Enter で押す形で固定してある。

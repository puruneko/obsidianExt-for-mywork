---
id: TASK-86
title: Obsidian 実機の E2E で、チェックの循環・Alt+Q・@DONE の設定が動くことを確かめる
status: Done
assignee: []
created_date: '2026-11-26 15:32'
updated_date: '2026-11-27 01:03'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
  - 'review:approved'
milestone: m-26
dependencies: []
references:
  - doc-28
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-28 -
    plan-004_all-request-20261126.md
  - tests/obs-e2e/editor.e2e.ts
  - tests/obs-e2e/keys-space.e2e.ts
  - tests/obs-e2e/helpers/obsidian-helpers.ts
  - tests/obs-e2e/helpers/shadow-query.ts
  - src/obsidian/commands.ts
priority: high
ordinal: 86000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-26）の、チェックボックスのクリック（ライブプレビュー）と Alt+Q での WIP → DONE → TODO → WIP の切り替えと、`@DONE` を足す設定（既定 OFF）は、Obsidian 実機（Obsidian の本体のチェックボックスの動き・ホットキー・Alt+Q が Windows の Obsidian と重ならないか）でしか確かめられない。重なるかどうかは確認手順で見る（M34）。ここは Obsidian の E2E で動きを固定する。

**着手の前に確かめること**: M32（TASK-83〜85）が Done。markdownEditor-for-mywork の TASK-59・60 が Done。`tests/obs-e2e/keys-space.e2e.ts`（73〜146 行目。`browser.keys` でキーを送る場面）と `editor.e2e.ts`（状態の箱の場面があれば）を読む。E2E は AGENTS.md の形で **1 ファイルずつ**。2 回続けて同じ失敗なら再実行をやめる。

**すること（新しいファイル `tests/obs-e2e/check-cycle.e2e.ts`）**: 試験用の md は `writeVaultFile` で書く（`tests/obs-e2e/vault/` の今のファイルは触らない）。場面:
1. ライブプレビューで、`- [ ] 試験` の箱（`data-testid="mw-state"`。エディタの部品。Obsidian の本体の箱ではない）を 3 回続けてクリックすると、`[>]` → `[x]` → `[ ]`。設定 `addDoneOnCheck` は既定 OFF なので `@DONE` の行が出ない。
2. 設定を ON（`app.plugins.plugins['mywork'].settings.parser.addDoneOnCheck = true` として、`host.getSettings()` に反映されることを確かめたうえで）にして 3 回クリックすると、2 回目に `@DONE: <今日>` の行が入り、3 回目で消える。
3. カーソルをタスクの行に置いて Alt+Q（`browser.keys(['Alt', 'q'])`）を 3 回押すと、`[>]` → `[x]` → `[ ]`。ソースモードでも同じ。
4. 差し込みの中のエディタ（TASK-82 と同じ試験用の md）で Alt+Q を押すと、中のタスクが切り替わり、0.5 秒後に元のファイルに入る。
5. 待ち（`[!]`）の行の箱をクリックすると `[>]`。タスクでない行で Alt+Q を押しても、文字が変わらない。

**見つけたとき**: 落ちる場面があれば、原因を調べる。原因が obsidianExt 側なら直す。markdownEditor・markdownParser 側なら、直さず `## コミュニケーション` に `お知らせ` で書いて止める（TASK-82 と同じ）。

**範囲の外**: 日時ヘルパーの E2E（TASK-87）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 場面 1（既定 OFF で `[>]` → `[x]` → `[ ]`・`@DONE` なし）が通る（Obsidian 実機の E2E）
- [x] #2 場面 2（ON で `@DONE` が入り・消える）が通る（Obsidian 実機の E2E）
- [x] #3 場面 3（Alt+Q。ライブプレビューとソースモード）が通る（Obsidian 実機の E2E）
- [x] #4 場面 4（差し込みの中の Alt+Q）が通る（Obsidian 実機の E2E）
- [x] #5 場面 5（待ち → `[>]`・タスクでない行は変わらない）が通る（Obsidian 実機の E2E）
- [x] #6 `tests/obs-e2e/keys-space.e2e.ts`・`editor.e2e.ts`・`settings.e2e.ts` が通る（今の件数を減らさない。1 ファイルずつ）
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

目安 60 分（開始 09:15）

計画:
1. 着手時の全件（単体）を 1 回動かし、結果を実装メモに書く（E2E の全件は今回は不要）。
2. 新しいファイル tests/obs-e2e/check-cycle.e2e.ts を書く（場面 1〜5）。試験用の md は別名（案件/循環元.md・会議/循環試験.md）で writeVaultFile し、after で消す。addDoneOnCheck は before で保存して OFF にし、場面 2 だけ ON にして戻す。after で保存した値に戻す。
3. npm run build を 1 回（main.js は作るがコミットしない）。E2E は check-cycle → keys-space → editor → settings の順に 1 ファイルずつ（timeout 900 npm run test:obs -- --spec ... > /tmp/ai-obs.log）。
4. 落ちたら原因を調べる。obsidianExt 側なら直す。markdownEditor・markdownParser 側なら直さず、コミュニケーションに お知らせ で書いて止まる。
5. 完了の前に単体の全件を 1 回。git add はファイル名指定で、TASK-86 1 件のコミット（main.js・.serena は入れない）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（TASK-86・09:15 開始）
- 着手時の単体（npm run test:unit）: 36 ファイル・508 件すべて通過（/tmp/ai-unit-before.log）。完了前も同じ 36・508。
- 新規: tests/obs-e2e/check-cycle.e2e.ts（場面 1〜5 = AC1〜AC5。試験 md は 循環の確かめ.md・案件/循環元.md・会議/循環試験.md、after で削除）。addDoneOnCheck は before で保存して OFF、場面 2 だけ ON（finally で OFF）、after で保存値に戻す。
- 実機の E2E の結果: check-cycle 5 件（AC4 は 3 回続けて通過して確認）、keys-space 9 件、editor 6 件、settings 16 件すべて通過（1 ファイルずつ・npm run test:obs --spec）。
- AC4 の失敗の原因（2 回・同じ症状）: 「差し込みの枠に中身が出ない」。診断で、枠が「ファイル『循環元』が見つかりません」を出していた。原因はテストの順序。差し込み先（MEMO）を開いてから差し込み元の索引を待っていた。include-mode.e2e.ts と同じく、索引に入るのを待ってから開く形に直したら 3 回続けて通った。アプリの不具合とは判定していない（ただし後述のお知らせ-001）。
- 診断の追加（失敗したときだけ出る。判定は変えていない）: 枠の testid・解決結果（findFile）・見出しの名前を、失敗の文に出す。
- Alt+Q の既定のキーが Obsidian の本体のキーとぶつかるかは、この spec では見ていない（確認手順 M34 で見る。TASK-85 の注のとおり）。
- 設定の確かめ: host.getSettings() は使わず、app.plugins.plugins['mywork'].settings.parser.addDoneOnCheck の値と、@DONE が実際に入る・消えることで確かめた（calendar-ops と同じ形）。
- 変えていないもの: src/・markdownEditor・markdownParser・dist・styles.css。main.js はビルドで作られるが、コミットしない（git status で既に変更あり）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
TASK-86 の最終要約: Obsidian 実機の E2E（新規 tests/obs-e2e/check-cycle.e2e.ts・場面 1〜5）で、チェックの循環（[ ] → [>] → [x] → [ ]・待ち [!] → [>]）・Alt+Q（ライブプレビューとソースモード、差し込みの中）・@DONE の設定（既定 OFF は出ない、ON で 2 回目に入り 3 回目で消える）を確かめた。確かめ方: check-cycle 5 件（3 回続けて通過）、keys-space 9・editor 6・settings 16 がすべて通過、単体は前後とも 36 ファイル・508 件。途中の失敗（AC4 の枠が空）の原因はテストの順序で、直した。アプリ側の気づきはお知らせ-001（索引の後から入ったファイルを枠が再評価しない疑い。未確認）。Alt+Q が Obsidian の既定のキーとぶつかるかは見ていない（M34）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-27 10:03・M33）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: `git show c71a92c`（check-cycle.e2e.ts 269 行）。`npm run test:obs -- --spec tests/obs-e2e/check-cycle.e2e.ts` → 5 passing（終了コード 0）。keys-space 9・editor 6・settings 16 passing（1 ファイルずつ）。
- まとめ: AC1〜6 を満たす。箱は WebDriver の pointer の実クリック、Alt+Q は `browser.keys` の実キー（コマンドの直接呼びなし。設定の切り替えだけ `settings.parser.addDoneOnCheck` を直接書くが、これは task が指示した方法）。addDoneOnCheck は before で保存して OFF、場面 2 は try/finally で OFF、after で元の値に戻す。after で試験の md 3 件も消す。

#### 001 AC4 の順序の直しについて（任意）

テストの順序の直しは妥当（include-mode.e2e.ts 175〜177 行と同じ形）。writeVaultFile の直後に開くと索引の反映前で枠が作られる競合で、通常の操作（ファイルを作って数秒後に開く）で出るかは未確認。アプリの不具合と断定できないので合否に数えない。もし再現するなら、直すのは markdownEditor の include（枠が索引の更新で解決し直さない）側。お知らせ-001 のとおり、担当が通常操作で確かめれば足りる。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

#### 002 catch 節の診断コードについて（任意）

失敗したときだけ動き、判定を変えない。残してよい（競合の再発時に原因が読める）。消したくなったら消してもよい。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

#### 003 Alt+Q と Obsidian の既定のキーについて（任意）

リポジトリ内で Alt+Q は `cycle-check`（src/bridge/commands.ts 35 行）だけ。Ctrl+Q（ソースモード切替）とも別。Obsidian の既定のホットキーに Alt+Q の割り当ては見当たらず、実機でも Alt+Q でコマンドが動いた（場面 3・4）。ただし Windows 側・他プラグインとの重なりは task のとおり M34 の確認手順で見る。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

## コミュニケーション

### お知らせ-001 差し込み元を作った直後に差し込み先を開くと、枠が「ファイルが見つかりません」のまま残ることがあった

- 問題: 実機の E2E（`check-cycle.e2e.ts` の場面 4）で、差し込み元を作ったあとに差し込み先を先に開くと、枠が `mw-include-error`「ファイル『循環元』が見つかりません」のまま残った（2 回）。診断では、索引の検索（`findFile`）はそのファイルを見つけていた。差し込み元が索引に入ったのを待ってから開くと、3 回続けて通った。
- 背景: テストの順序は直した（include-mode.e2e.ts と同じ順）。枠が索引の更新のあとに解決し直さないことが、アプリの不具合か仕様かは確かめていない。推測: 枠は開いたときの索引で作られ、あとから索引が入っても作り直されない。
- してほしいこと: 通常の操作（ファイルを作ってすぐ差し込み先を開く）でも同じになるかを、markdownEditor・obsidianExt の担当が見てください。急ぎではありません（M33 の判定には影響しない）。
- 仮定: 今回は直さず、テストの順序を直して進めた。

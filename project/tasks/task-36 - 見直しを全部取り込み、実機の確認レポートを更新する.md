---
id: TASK-36
title: 見直しを全部取り込み、実機の確認レポートを更新する
status: Implemented
assignee: []
created_date: '2026-11-13 04:46'
updated_date: '2026-11-16 19:23'
labels:
  - setup
  - 'review:approved'
milestone: m-11
dependencies:
  - TASK-35
references:
  - doc-23
  - >-
    ~/workspace/for-mywork/calendar-for-mywork/project/docs/plans/doc-23 -
    plan-002_calendar-owner-feedback.md
priority: high
ordinal: 36000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: calendar・common・ganttchart・kanban・dashboard・markdownEditor・markdownParser・designTokens の見直し（calendar-for-mywork の doc-23）を、Obsidian の実機で通して確かめ、オーナーが確かめられるように実機の確認レポートを更新する。

**今の状態**:
- ライブラリは `file:` の依存（`package.json`）で、`npm run build`（`main.js`）と `scripts/build-styles.mjs`（`styles.css`）で取り込む。
- 実機の E2E は `npm run test:obs`（wdio。`tests/obs-e2e/`）。
- オーナー向けの確認レポートは `ユーザ動作確認用/確認レポート.html`（確認項目の章がある）。

**変える場所**: `main.js`・`styles.css`（作り直し）・`tests/obs-e2e/`（期待の直し）・`ユーザ動作確認用/確認レポート.html`。

**前と後**:
1. `npm run build` で作り直す。ビルドの前に、各ライブラリの `dist/` が、それぞれのマイルストーン（下の「確かめること」）の最後の task の更新より新しいことを確かめる（古ければ、そのリポジトリの直下で `npm run build` だけを動かしてよい）。
2. 見た目の変更で期待が変わった実機の E2E を直す（ツールバーのボタンの文字「‹ 前」「次 ›」がなくなった・表示の切り替えが 日・週・月 の並び・日の見出しの文字・メニューの項目）。ボタンは `data-testid` で探す。
3. `確認レポート.html` の確認項目の章に、次の確認を足す（1 つずつ、どこを開いて・何をして・何が見えればよいか）:
   - カレンダー: 着地のガイド・ツールバーと期間の見出し・押すと md の行へ・チェック欄の大きさ・期限と一瞬の移動・今日やるの 5 件・メニューと吹き出しの位置・「行を写す」がない・複数選択とまとめて移動と確かめの画面・いまの線（全部の日の薄い線と今日の三角）・期限の矢印の位置・つかむ形のカーソルがない・すべての予定の吹き出し・線のラベルの透かし・今日やる／全日／予定の表示・非表示・帯をつかんだ位置・縦の線のずれがない。
   - タブの対象の切り替え（4 つのビュー）。
   - ロック（右クリックで付け外し・ICS は灰色・ロックの予定は動かない・パネルの日付が読むだけ）。
   - CSS の上書きがないこと（テーマを変えても、カレンダー・ガント・かんばん・ダッシュボード・エディタのパネルのボタンが崩れない）。

**守ること**: テストを弱めて通さない（探し方を直すだけで、確かめる内容は変えない）。

**範囲の外**: 新しい機能。

**確かめること**: ほかのリポジトリのマイルストーンが Done（calendar の M11・designTokens の M3・markdownParser の M8・common の M6・ganttchart の M12・kanban の M4・dashboard の M7・markdownEditor の M12）。単体テスト・型・ビルド・`npm run test:obs` の全件が通る。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 説明の「確かめること」のほかのリポジトリのマイルストーンが、すべて Done になっている
- [x] #2 単体テスト・型・ビルド・npm run test:obs の全件が通る（テストを弱めずに）
- [x] #3 確認レポート.html に、説明の確認（カレンダーの 17 件・タブの対象・ロック・CSS の上書き）が、場所と操作と見えるものの形で足されている
- [ ] #4 オーナーが、この task の ## コミュニケーション の確認依頼-001 の対応欄で、実機の確認を報告している（オーナーの確認）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 60 分（開始 02:05。2 倍は 04:05）
## 絶対守る 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。
2. ファイルの編集は編集ツール（edit / write）だけ。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを直接動かす。
6. 目安の 2 倍を過ぎたら止まりの報告を書いて止まる。
7. 長い出力をそのまま取り込まない。
## 順番
1. ほかのリポジトリのマイルストーンの状態を見る（AC1）。dist の新しさを見て、古ければその直下で npm run build だけ。
2. npm run build・npm run check・npm run test:unit・npm run test:obs の全件（AC2）。落ちたら探し方を直す（確かめる内容は変えない）。
3. ユーザ動作確認用/確認レポート.html の確認項目の章に、カレンダーの 17 件・タブの対象・ロック・CSS の上書きを足す（AC3）。
4. ## コミュニケーション に確認依頼-001（AC4）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- AC1: designTokens の M3・markdownParser の M8・common の M6・ganttchart の M12・kanban の M4・dashboard の M7・markdownEditor の M12 は完了（backlog milestone list --show-completed）。calendar の M11 だけが 3/4（calendar の TASK-32 は AC がすべてチェック済み・review:approved・状態は Implemented）。ほかのリポジトリは読むだけなので、AC1 は未チェックのまま。お知らせ-001 に書いた。
- dist の新しさ: dashboard の src（styles.css・WeeklyTab.svelte）が dist より 1 分新しかったので、dashboard の直下で npm run build だけを動かした（終了コード 0。追跡しているファイルの変更なし）。ほかは dist が新しい。
- AC2: npm run build 0・npm run check 0・npm run test:unit 338 件通過・npm run test:obs 25/25 spec 通過（2026-11-14 02:10 ごろ）。テストは弱めていない（期待の直しは TASK-33・TASK-32・TASK-34 で、探し方と今の操作に合わせたものだけ）。
- AC3: ユーザ動作確認用/確認レポート.html に分類 Q（Q-01〜Q-19）を足した。カレンダーの 17 件は Q-01〜Q-14（Q-13・Q-14 は 3 件ずつ）、ロックは Q-15〜Q-17、タブの対象は Q-18、CSS の上書きは Q-19。M9 が未着手の項目（写すの廃止・タブの対象）は備考に書いた。スクリプトの構文を node で確かめた（エラー 0）。
- 判断: タブの対象（M9 の TASK-28・29）は未着手だが、AC3 のとおり項目は足し、備考で「M9 が終わるまで出ない」と書いた。選ばなかった案: 項目を足さない（AC3 を満たさない）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- ほかのリポジトリのマイルストーンの状態を確かめた（calendar の M11 だけ 3/4）。dashboard の dist を作り直した（その直下で npm run build だけ）。
- npm run build で main.js・styles.css を作り直し、単体・型・実機の E2E の全件を通した。
- 確認レポート.html に分類 Q（Q-01〜Q-19：カレンダーの 17 件・ロック・タブの対象・CSS の上書き）を足した。

## 確かめ方
- npm run build 0・npm run check 0・npm run test:unit 338 件・npm run test:obs 25/25 spec。
- 確認レポートのスクリプトの構文（node の Function でエラー 0）。

## 基準とテスト
- AC1: 未チェック（calendar の M11 が Done でない。お知らせ-001）。AC2: 上のコマンド。AC3: 確認レポートの Q-01〜Q-19。AC4: オーナーの確認待ち（確認依頼-001）。

## 残っていること
- AC1（calendar の TASK-32 が calendar のレビュー AI で Done になること）と AC4（オーナーの実機の確認）。
- 確認用 Vault へのプラグインの入れ直し（ユーザ動作確認用/プラグインを入れる.sh）はオーナーが行う。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-14 02:10・M12）

- 判定: 合格（OK になっていない必須 0 件・任意 1 件）。ただし、TASK-34・35 の差し戻しの直しのあとに、AC2 の数字を確かめ直す（下の 001）。
- 見たもの: issue・AC・実装メモ、単体の全件（338 件通過）、`npm run check`（終了コード 0）、確認レポートの章の有無（実装メモの Q-01〜Q-19）。確認依頼-001 が `## コミュニケーション` にあることを確かめた。
- まとめ: 取り込み・確認レポートの更新・AC1（calendar の M11 が Done でないための未チェック。お知らせ付き）・AC4（オーナーの確認待ち）の扱いは妥当。AC2 の「テストを弱めずに」は、TASK-34 の差し戻しの内容（既存の単体 12 件が消えている）が直るまで言い切れない。

#### 001 AC2 の数字（単体の件数・全件の結果）を、TASK-34・35 の直しのあとに確かめ直すことについて（任意）

- 問題: 実装メモ・最終要約の「単体 338 件通過」は、TASK-34 の 001 で古い 12 件が戻ると変わる。
- 根拠: TASK-34 のレビュー-001・TASK-35 のレビュー-001。
- 直し方の案: 直しのあとに単体の全件を 1 回動かし、件数を直す。
- どうなれば OK か: 最終要約の件数が実際の件数になっている。
- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
- 反映:
- 確認: レビュー-002 で OK にしない（任意）。実際の件数は、いまの全件が 336 件（318 通過・18 失敗）で、最終要約の 338 件とは違う。直すときは、失敗の原因（質問-001）が片づいたあとの数字にする。

### レビュー-002（2026-11-17 05:00・M12）

- 判定: 合格（OK になっていない必須 0 件・任意 1 件）。AC1（calendar の M11 が 3/4 のまま）と AC4（オーナーの確認）が残るため、状態は Implemented のまま。
- 見たもの: 実装メモ・最終要約、コミット 96a097d の差分、確認レポート.html（node で構文 OK・項目 182 件。Q-01〜Q-19 は説明のカレンダー 17 件・タブの対象・ロック・CSS の上書きをすべて含み、場所・操作・見えるものの形。使う md の行が `vault/案件/総務.md` にあることも確認）、calendar の `backlog milestone list`（M11 は 3/4）。単体 → 18 件失敗（336 件中）、型 → 20 件のエラー、ビルド → 通過、実機 E2E 全件 → 25 spec 中 9 spec 失敗（dashboard・editor・gantt・index・jump・meeting・myview・new-project・shelf。ログ `/tmp/ai-obs-rv-all.log`）。
- まとめ: AC3 を満たす。AC2 は、実装した時点（2026-11-14）で通ったという記録で、いまは通らない。ただし失敗の内容は、markdownParser の M9（2026-11-16 完了。`projectFolder`・`meetingFolder` の廃止・「タスク」見出しの扱い・閉じた案件の決まり）を取り込んだことによるもので（型のエラー 19/20 件が `projectFolder`・`meetingFolder`、残り 1 件は dashboard の `onPasteAsBlock`）、実装の後に上流が変わった結果とみられる（推測）。この task の誤りではないので必須にはしない。なお、このレビューのビルドで `main.js`・`styles.css`（追跡中）が書き換わった。コミットしていない。

## コミュニケーション

### 質問-001 markdownParser の M9 などの取り込みで、単体・型・実機 E2E が失敗している（どの task で直すか）（#important）

- 問題: 2026-11-17 に、単体 18 件・型 20 件・実機 E2E 9 spec が失敗する。`src/features/shelf.ts`・`src/obsidian/setting-tab.ts`・`shelf-ops.ts`・`templates.ts`・`meeting.ts` が `parser.projectFolder`・`parser.meetingFolder` を使うが、いまの markdownParser の `ParserSettings` にない。ガントの行に「タスク」見出しの行が出る・閉じた案件が開いた案件に出る、も同じ原因とみられる（推測。根拠: 失敗した単体の内容、markdownParser の M9 が 2026-11-16 23:51 に完了）。dashboard の `onPasteAsBlock` も、dashboard の新しい版による。
- してほしいこと: 次のどちらかを選んでください。
- 背景: M10〜M12 の task はこの変更より前に完了したもので、レビューは合格にした。いまの失敗は doc-24（plan-003）の TASK-51（フォルダの設定をやめる）・TASK-61（取り込み）の範囲と重なる見込み。
- 仮定: A（doc-24 の task で直す。このレビューでは何もしない）。

- [ ] A. doc-24 の task（TASK-51・TASK-61 など）で直す（推奨）
- [ ] B. 先に、型と単体だけを直す別の task を立てる

**対応:** A（doc-24 の TASK-51・TASK-61 などで直す）。フォルダの設定をやめる直しは、設定の画面の見た目（モック）と一緒に TASK-51 で決めるため、先に別の形で直さない。それまでの M13 では、着手のときの失敗（単体 18・型 20・実機 E2E 9 spec）を「前からの失敗」として実装メモに書き、それより増やさないことを合格の条件にする。（指揮 AI が代わりに回答 2026-11-17 04:50）

### 確認依頼-001 Obsidian の実機で、カレンダーの見直しを確かめてください

- [ ] 確認した
- してほしいこと: この task が Implemented になったら、確認用の Vault にプラグインを入れ、`ユーザ動作確認用/確認レポート.html` の足した確認項目を実機で試してください。違う所があれば、対応欄に項目と違いを書いてください。
- 背景: 2026-11-13 の実機の指摘（17 件）と追加の依頼（タブの対象・ロック・CSS の上書き・各欄の表示・非表示）を、8 つのリポジトリで直した。見た目の正は calendar の doc-23 の HTML 版の 3 章のモック（`~/workspace/for-mywork/calendar-for-mywork/project/docs/plans/doc-23 - plan-002_calendar-owner-feedback.html`）。
- 手順:
  1. このリポジトリの直下で `npm run build`。
  2. `ユーザ動作確認用/プラグインを入れる.sh <確認用 Vault のフォルダ>` でプラグインを入れ、Obsidian を開き直す。
  3. `ユーザ動作確認用/確認レポート.html` の確認項目を順に試す。テーマを 2 つ以上（既定と、ボタンの見た目を大きく変えるテーマ）で、ボタンが崩れないかも見る。
- 仮定: 対応がないあいだは、実機の E2E が通っていることをもって完了の扱いにはせず、Implemented のまま置く。

**対応:**

### お知らせ-001 確認項目は分類 Q（Q-01〜Q-19）です。calendar の M11 はまだ Done ではありません

- 背景: 確認レポートの足した項目は、分類「Q 見直しの取り込み」の Q-01〜Q-19（カレンダー Q-01〜Q-14・ロック Q-15〜Q-17・タブの対象 Q-18・CSS の上書き Q-19）。タブの対象（Q-18）と写す項目の廃止（Q-08 の一部）は M9（TASK-27〜29）が未着手のため、まだ確かめられない（各項目の備考）。
- 背景: AC1 の「ほかのリポジトリのマイルストーンが Done」のうち、calendar の M11 だけが 3/4（calendar の TASK-32 は AC がすべてチェック済み・review:approved で、状態が Implemented のまま）。Done を付けるのは calendar のレビュー AI なので、このリポジトリでは AC1 を未チェックのまま置く。

---
id: TASK-57
title: 通知のメタ行の時刻に知らせ、過ぎた通知をステータスバーに数える
status: Implemented
assignee: []
created_date: '2026-11-16 14:00'
updated_date: '2026-11-17 11:15'
labels:
  - notify
  - 'review:changes-requested'
milestone: m-14
dependencies:
  - TASK-56
references:
  - doc-24
  - project/docs/plans/feedback2-plan-report_20261116.html
  - src/features/reminders.ts
  - src/obsidian/notifier.ts
  - src/features/statusbar.ts
  - src/obsidian/statusbar.ts
priority: high
ordinal: 57000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの決定（2026-11-16）: 「通知は `@reminder`（日本語にそろえて `@通知`）で設定する。obsidian の notification が、この日時で通知を表示する。いくつでも挿入できる」。改修プラン（版 2）の 5 章 E2 の「決まり」: 通知が出るのは、Obsidian が開いているときだけ。閉じていた時刻の分は、同じ日のうちに開けば、そのとき知らせる。日をまたいだ分は、ステータスバーの「リマインド n」に数える（今の `##リマインド` と同じ扱いを、`@通知` にも広げる）。モック 3b の注記 2・3。

**今の状態（2026-11-16 に確かめた）**:
- `src/features/reminders.ts` の `dueReminders(index, clock, notified)`: `##リマインド` のタスク（`kind === 'remind'`）で、終わっておらず、`@実施日時` が一瞬で、その日付が今日で、時刻がいま以前で、まだ知らせていないもの（`notified[id] !== at`）を返す。id は `<パス>#<行>`（繰り返しの回は `<パス>#<行>#<日付>`）。`markNotified`・`pruneNotified`（今日より前のものを消す）。
- `src/obsidian/notifier.ts`: プラグインを読んだとき（`onLayoutReady`）と、1 分ごと（分の頭）に `dueReminders` を確かめ、`new Notice('リマインド：<題>（<時刻>）', 10_000)` と、許可があれば OS の通知（`new Notification(題, { body: 時刻 })`）を出す。知らせたものは、プラグインのデータ（`getNotified`・`setNotified`）に覚える。
- `src/features/statusbar.ts` の `pastReminders(index, clock)`: `##リマインド` のタスクで、終わっておらず、一瞬の `@実施日時` がいま以前のもの（古い順）。`statusText()` の `reminders` が、その数。`src/obsidian/statusbar.ts` が、`リマインド n` を出し、押すと、いちばん古いタスクへ移る。
- markdownParser の M10 で、`@通知`（`notify`）と `notifiesOf(item): { line: number; at: string }[]`（`at` は `'YYYY-MM-DDTHH:MM'`）ができた。

**変えること**:

1. `src/features/reminders.ts`: `dueReminders` が、**`@通知` も返す**ようにする。
   - 全部のタスク（`index.tasks()`。種類に関係なく。終わっていないもの。空のタスクを除く）について、`notifiesOf(item)` の 1 つずつを見る。
   - 条件: `at` の日付が今日で、`at <= clock.now` で、まだ知らせていない（`notified[id] !== at`）。
   - id: `<パス>#<タスクの行>@<通知のメタ行の行>`（1 つのタスクに、通知がいくつあっても、別々の id）。
   - 返す値 `DueReminder` に、`kind: 'remind' | 'notify'` を足す（今のリマインドは `'remind'`）。`title` は、そのタスクの題。
   - 並びは、今と同じ（`at` の早い順 → id の順）。
2. `src/obsidian/notifier.ts`: 知らせの文字を、種類で変える。

   | kind | Obsidian の中の知らせ（10 秒） | OS の通知 |
   |---|---|---|
   | `remind` | `リマインド：<題>（<時刻>）`（今のまま） | 今のまま |
   | `notify` | `通知：<題>（<時刻>）` | `new Notification(<題>, { body: <時刻> })`（同じ形） |
3. `src/features/statusbar.ts`: `pastReminders` に、**過ぎた `@通知`** も数える。
   - 対象: 終わっていないタスクの `@通知` のうち、`at <= clock.now` で、**日付が今日より前**のもの（今日の分は、`dueReminders` が知らせるので、数えない。今日の分で、まだ知らせていないものは、次の 1 分で知らせる）。
   - 返す値を、タスクの並び（`TaskRef[]`）のまま保つために、`@通知` の持ち主のタスクを入れる（同じタスクが、リマインドでも入っていれば、重ねない。1 つのタスクに過ぎた通知が 3 つあっても、1 件）。並びは、いちばん古い時刻の順。
   - `statusText().reminders` は、その数。ステータスバーの文字（`リマインド n`）と、押したときの動き（いちばん古いタスクへ移る）は、今のまま。
4. **過ぎた通知を、ステータスバーから消す方法**: 持ち主のタスクを終わらせる（完了・中止）か、その `@通知` の行を消す・未来の日時に書き換える。md を、勝手に書き換えない（過ぎた通知の行を、自動では消さない）。

**場合分け**:
- `@通知: 2026-11-17T09:00` があり、11/17 09:00 に Obsidian が開いている: 09:00 の分の頭（1 秒ほど後）に、1 回知らせる。
- 11/17 09:00 に閉じていて、11/17 14:00 に開いた: 開いたとき（`onLayoutReady`）に、1 回知らせる。
- 11/17 に 1 度も開かず、11/18 に開いた: 知らせない。ステータスバーの `リマインド n` に、1 件入る。
- 1 つのタスクに `@通知` が 2 行（09:00 と 15:00）: それぞれの時刻に、1 回ずつ。
- 知らせたあとで、`@通知` の日時を、今日の別の時刻に書き換えた: 新しい時刻に、また知らせる（`notified[id]` と `at` が違うため）。
- 知らせたあとで、上に行を足して、行の番号がずれた: id が変わるので、同じ日のうちは、もう 1 回知らせることがある（今のリマインドと同じ制限。直さない。最終要約に書く）。
- 完了・中止のタスクの `@通知`: 知らせない。数えない。
- 日付だけの `@通知`（`2026-11-17`）: `notifiesOf` が返さないので、知らせない（点検の波線が出る）。
- `##raw` の配下の `@通知`: メタ行ではないので、知らせない。
- 設定の `notifications`（通知の ON／OFF）: 今のリマインドと同じ扱い（見ない。必ず知らせる）。

**守ること**: 今のリマインド（`##リマインド` のタスク）の知らせ方・数え方を変えない。同じ id・同じ時刻のものを、2 回知らせない。md を書き換えない。判断は、Obsidian に触れない関数（`src/features/`）に置く。

**範囲の外**: `@通知` を足すボタン・メニュー（markdownEditor の M14・TASK-56）。OS の通知の許可を求める画面（今のまま。許可があれば出す）。

**テストの例**（`tests/unit/reminders.test.ts`・`tests/unit/statusbar.test.ts`。今は 2026-11-17 10:00）:
- 作業のタスクに `@通知: 2026-11-17T09:00` → `dueReminders` が 1 件（`kind: 'notify'`・`at: '2026-11-17T09:00'`・id が `<パス>#<行>@<行>`）。
- 同じタスクに `@通知: 2026-11-17T15:00` も → 10:00 の時点では 1 件（09:00 の分だけ）。
- `notified` に、その id と `2026-11-17T09:00` がある → 0 件。
- `@通知: 2026-11-16T09:00`（きのう）→ `dueReminders` は 0 件。`pastReminders` に、そのタスクが 1 件。
- 完了のタスクの `@通知` → どちらも 0 件。
- `##リマインド` のタスク（今の fixture）の結果が、変える前と同じ。

**E2E の場面**（`tests/obs-e2e/reminders.e2e.ts` に足す。時計を固定する今のやり方に合わせる）:
1. 作業のタスクに、今の時刻の 1 分前の `@通知` を書く → Obsidian の中の知らせに `通知：<題>（<時刻>）` が出る。もう 1 分待っても、同じ知らせは出ない。
2. きのうの日時の `@通知` を持つタスクを置く → ステータスバーに `リマインド 1`。押すと、そのタスクの行へ移る。そのタスクを完了にすると、`リマインド` の表示が消える。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 終わっていないタスクの `@通知` が、その時刻（今日・いま以前）に、`通知：<題>（<時刻>）` で 1 回だけ知らされる（単体と実機の E2E）
- [x] #2 1 つのタスクの複数の `@通知` が、それぞれの時刻に 1 回ずつ知らされる（単体）
- [x] #3 きのうより前の、過ぎた `@通知` を持つタスクが、ステータスバーの `リマインド n` に数えられ、押すとそのタスクへ移る（単体と実機の E2E）
- [x] #4 完了・中止のタスクの `@通知` は、知らされず、数えられない（単体）
- [x] #5 今の `##リマインド` のタスクの知らせ・数え方が、変える前と同じ（今ある単体テストと `reminders.e2e.ts`・`statusbar.e2e.ts` が通る）
- [x] #6 doc-20・doc-21 の、ソースモード・右クリックの依頼の項目・リマインドと通知を書いている節を直し、節の番号を最終要約に書いてある
- [x] #7 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。実機の E2E の全件が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
7 か条（governance-001）:
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。
2. ファイルの編集は編集ツールだけ。sed -i・cat >・python のヒアドキュメントで書かない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 実装を始めるとき date を確かめ、目安を書く。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力を取り込まない（git diff --stat・grep -l・grep -c を使う）。

目安 75 分（開始 19:50）

計画:
- 変えるファイル: src/features/reminders.ts（dueReminders が @通知 も返す。DueReminder に kind を足す）、src/obsidian/notifier.ts（種類で文字を変える：通知：<題>（<時刻>））、src/features/statusbar.ts（pastReminders に、日付が今日より前の過ぎた @通知を足す。タスクごとに 1 件・いちばん古い順）、tests/unit/reminders.test.ts と statusbar.test.ts（task のテストの例）、tests/obs-e2e/reminders.e2e.ts（新しい場面 2 つ）。doc-20・doc-21 の該当節（AC6）。
- 順番: (1) dueReminders と単体 (2) pastReminders と単体 (3) notifier の文字 (4) 実機 E2E（専用ファイル）(5) doc-20・doc-21 の節を grep で探して直す（節の番号を最終要約に書く）(6) 受け入れ基準。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（2026-11-17）:
- 変えたもの: src/features/reminders.ts（dueReminders が @通知（notifiesOf）も返す。id は <パス>#<タスクの行>@<通知の行>。DueReminder に kind（remind／notify）を足した）、src/obsidian/notifier.ts（種類で文字を変える：リマインド：／通知：。OS の通知は同じ形）、src/features/statusbar.ts（pastReminders に、日付が今日より前の過ぎた @通知 を足す。タスクごとに 1 件・いちばん古い時刻の順。完了・中止は数えない）。md は書き換えない。
- 判断: 今日の分の @通知（過ぎているもの）は数えない（dueReminders が知らせる。task の記述どおり）。
- 判断: 押したときの移り先は、過ぎたもののうちいちばん古い 1 件（既存の仕様。E2E は、fixture より前の日付を使って、移り先を確かめた）。
- テスト: 単体 reminders.test.ts・statusbar.test.ts 33 件（既存のリマインドの期待には kind を足した）、npm run test:unit 全件 428 件通過。実機 reminders.e2e.ts（新しい 2 場面）を 3 回通した（最初の 1 回は、移り先の期待を fixture の古い日付と取り違えて失敗。テストの期待を直して通した）。
- doc（AC6）: doc-20『1.3 キーとコマンド』（表に 2 行。右クリックの項目の列挙。ソースモードの段落）、『1.7 リマインドと通知』（知らせの文・@通知・ステータスバーの数え方）、『A2 依頼とリマインド』の『依頼の流れ』に、今の決まりへの注記を足した。doc-21『3.5』（isSourceMode）と obsidian/ の一覧（source-mode.ts）。
- 残り: 全件の E2E（M15 の最後に 1 回・実行中）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
最終要約（TASK-57・2026-11-17）:
- したこと: 通知（@通知）を、今日の時刻に 1 回知らせる（リマインドと同じ仕組み）。知らせの文は『通知：題（時刻）』。過ぎた通知（日付が今日より前）は、ステータスバーの『リマインド n』に数える（1 タスク 1 件）。完了・中止は数えない。md は書き換えない。
- 確かめ方（コマンドと結果）: npm run test:unit 34 ファイル・428 件通過。npm run check 終了コード 0。npm run build 終了コード 0。実機の全件（npm run test:obs）30 spec・30 件すべて通過（Spec Files: 30 passed, 30 total）。reminders.e2e.ts の新しい 2 場面は 3 回通した。
- 基準とテストの対応: AC1 → reminders.test.ts（@通知）と reminders.e2e.ts の AC1。AC2 → reminders.test.ts（2 つの通知）。AC3 → statusbar.test.ts と reminders.e2e.ts の AC3（移り先は、過ぎたもののうちいちばん古い 1 件）。AC4 → reminders.test.ts・statusbar.test.ts（完了・中止）。AC5 → 既存の reminders・statusbar の単体と E2E が通る。AC6 → 下の節。
- doc の節（AC6）: doc-20『1.3 キーとコマンド』（表に『通知を追加』『リマインドタスクを追加』の 2 行。右クリックの項目の列挙。ソースモードの段落を追加）、『1.7 リマインドと通知』（1 つ目と 2 つ目の箇条）、『A2 依頼とリマインド』の『依頼の流れ』（今の決まりへの注記）。doc-21『3.5』（isSourceMode の行）と『obsidian/』の一覧（source-mode.ts）。
- 仕様から外れた判断: 過ぎた通知の行は、自動で消さない（md を書き換えない）。同じ日に行を足して行番号がずれると、同じ日のうちにもう 1 回知らせることがある（リマインドと同じ制限。直していない）。
- 残っていること: リンクの Ctrl+クリックでパネルが出る件（TASK-55 のお知らせ-001。別の issue の選択肢）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 20:15・M15）

- 判定: 差し戻し（OK でない必須 1 件）
- 見たもの: `git show 26c644d`（src/features/reminders.ts・src/features/statusbar.ts・src/obsidian/notifier.ts・tests/unit/reminders.test.ts・tests/unit/statusbar.test.ts・tests/obs-e2e/reminders.e2e.ts・doc-20・doc-21 の差分）。mywork-md-parser の `notifiesOf`（src/model/notify.ts）と、raw の配下の扱い（src/model/parse.ts:161-211）。`npm run test:unit` 34 ファイル・428 件通過（/tmp/ai-rv15-unit.log）。`npm run check` 終了コード 0（/tmp/ai-rv15-check.log）。実機 `reminders.e2e.ts` 3 件通過（/tmp/ai-obs-rv15-reminders.log）。
- まとめ: AC3・AC4・AC5 は満たす（単体と実機）。AC1 の「1 回だけ」は、行が増えたあとに崩れる（001）。AC2 は単体で満たす。AC6 は doc-20 の 1.3・1.7・A2、doc-21 の 3.5・obsidian/ の一覧を確かめ、今の決まりと合っている。AC7 は、全件 E2E の記録（30/30）と、レビューで実行した単体・check・3 spec で確かめた。build はレビューで実行していない。

#### 001 行がずれたとき、同じ @通知 がその日のうちにもう一度知らされることについて（必須）

- 問題（事実）: `@通知` の id は `<パス>#<タスクの行>@<通知の行>`（src/features/reminders.ts の dueReminders）。知らせた記録は notified に id と時刻で残る（src/obsidian/notifier.ts の check）。同じファイルの上に行が 1 つ増えると、下の `@通知` の id が変わり、notified に一致するものがなくなる。その日の時刻がいま以前なら、次の分の確かめ（最大 1 分後）で、同じ通知がもう一度 Notice と OS 通知で出る。
- 具体例（コードで追った。実行はしていない）: タスク B の 09:00 の `@通知` が、行 5・通知の行 6（id `f#5@6`）で 09:00 に知らされ、notified に入る。10:00 に、B より上のタスク A に「通知を追加」を使うと、markdownEditor の addNotify が A の下に `- @通知:` の行を挿入する。B は行 6・通知は行 7 になり、id は `f#6@7`。notified にないので、10:00 の確かめで、09:00 の通知が再び出る。
- 根拠: AC1 は「その時刻に 1 回だけ知らされる」と書く。plan（doc-24 の M15）の「レビューで見ること」は「`@通知` を、同じものについて 2 回知らせないか」。task の守ること（「同じ id・同じ時刻のものを、2 回知らせない」）。task の場合分けの「直さない」は、この AC と plan に合わない。その場合分けは実装の判断として書かれたもので、オーナーが決めたという根拠は task にない。
- 判定の理由（必須にした）: AC1 の「1 回だけ」に、文字どおり反する。影響は、要配慮ユーザに同じ通知が 2 回出ることで、「通知を追加」「リマインドタスクを追加」（どちらも行を挿入する）という普通の操作で起きる。
- 直し方（案）: `@通知` の id を、行番号に頼らない形にする。例: `<パス>|<タスクの題>|<at>`（同じ題・同じ時刻が 1 ファイルに 2 つあるときの扱いを決める）。題を直したときは、もう一度知らせることになる（この扱いを task に 1 行書く）。単体テストの `a.md#0@1` など、E2E の `notified['通知の確かめ.md#1@2']` を、新しい id に合わせる。
- 注意: `##リマインド`（既存の `<パス>#<行>`）も同じ制限を持つ。守ること「今のリマインドの知らせ方を変えない」の範囲外なので、この issue では直さなくてよい。別 issue にするなら、コミュニケーションに書く。
- どうなれば OK: 同じ @通知 がある索引に、上へ行を 1 つ足しても、同じ日にもう一度 dueReminders で返らないことが単体テストで確かめられる。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

#### 002 E2E の過ぎた通知の日付を 2026-01-01 にしたことについて（任意）

- 問題（場所）: task の E2E の場面 2 は「きのうの日時」。実装は tests/obs-e2e/reminders.e2e.ts の AC3 で 2026-01-01 を使う（fixture の 2026-11-10 より古くして、移り先がこの行になるように）。
- 評価: 数えるのは「今日より前」なので、数える確かめは弱まっていない。移り先の確かめは、むしろ強い（この通知がいちばん古いので、いちばん古い順が正しければこの行へ移る）。ただし、実機では「きのう」の境界を通していない。境界は単体（tests/unit/statusbar.test.ts の 2026-11-16）が見ている。
- 直し方（任意）: 境界も実機で見たいなら、きのうの日付の `@通知` を別の場面で置く。このままにするなら、最終要約に「2026-01-01 にした理由」と「境界は単体で見ている」を 1 行で書く。
- 見送ってよい理由: 確かめの強さは落ちていない。合否に数えない。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

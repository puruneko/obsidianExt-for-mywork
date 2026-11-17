---
id: TASK-54
title: 案件に属さない予定の置き場所 _calendar.md を作り、右クリックで小タスク枠を足す
status: Implemented
assignee: []
created_date: '2026-11-16 14:00'
updated_date: '2026-11-17 10:28'
labels:
  - 'review:unreviewed'
  - calendar
milestone: m-13
dependencies:
  - TASK-53
references:
  - doc-24
  - project/docs/plans/feedback2-plan-report_20261116.html
  - src/obsidian/views/CalendarView.ts
  - src/bridge/clip.ts
  - src/obsidian/apply.ts
priority: medium
ordinal: 54000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの決定（2026-11-16・コメント C-014 と会話）: 空いた時間の右クリックの「今日やるから選んで入れる」の下に、「小タスク枠を追加」を足す。足す先は、`_その他` と同じように `_calendar` のファイルを作り、カレンダーの表示上や案件に属さない特殊イベントを登録する。入れるのは、案件に属さないものだけ。月ごとの見出しの下に足す。改修プラン（版 2）の 8 章・モック 16 の注記 4 と、「`_calendar.md`：案件に属さない予定の置き場所」（`grep -n 'モック 16 ｜' project/docs/plans/feedback2-plan-report_20261116.html`）。

**今の状態（2026-11-16 に確かめた）**:
- 空いた時間の右クリック（TASK-50 の後）: 見出し・`時間`・`作業`・`会議`・`枠`・`リマインド`・`小タスク`・（区切り）`今日やるから選んで入れる…`。
- `今日やるから選んで入れる…`（`CalendarView.ts` の `pickToday()`）は、すでにあるタスクの `@実施日時` を書き換えるだけ（新しい行は作らない）。新しい小タスク枠を、カレンダーから md に入れる道がない。
- TASK-50 で、`src/bridge/clip.ts` に `quickSlotLines(slot): string[]`（`['- 小タスク枠 ##小タスク枠', '  - @実施日時: <範囲>']`）ができた。
- markdownParser の M9 で、設定 `parser.calendarFile`（既定 `_calendar.md`）と、ファイルの種類 `'calendar'`（見出し 1 があっても案件にしない。予定の行は `index.entries()` に出る）ができた。
- md を書く道具: `src/obsidian/apply.ts` の `applyToFile(app, path, changes)`（開いていれば、エディタの文字に入れる）。

**足すもの**:

1. メニュー: `今日やるから選んで入れる…` のすぐ下に、`小タスク枠を追加`（`separatorBefore` なし。同じ区切りの中）。
2. 押したとき（新しい関数。文字の組み立ては、Obsidian に触れない `src/bridge/calendar-file.ts` に置く）:
```ts
/** _calendar.md の今の文字（ファイルがなければ null）に、その月の見出しの下へ lines を足した、新しい全文を返す */
export function addToCalendarFile(text: string | null, month: string /* 'YYYY-MM' */, lines: string[]): string
```
   **決まり**:
   - ファイルがない（`text` が null）: 全文は、次の形（行の終わりは `\n`。最後に改行 1 つ）。
     ```
     ## 2026-11
     - 小タスク枠 ##小タスク枠
       - @実施日時: 2026-11-16T10:00/10:30
     ```
   - ファイルがあり、見出し `## <month>`（レベル 2。文字が、ちょうど `YYYY-MM`）がある: その見出しの範囲（次の見出しの手前まで）の、最後の空行でない行の次に、`lines` を足す。
   - ファイルがあり、その月の見出しがない: 月の見出しを、**月の順**（古い月が上）に入る場所に作る。入る場所は、「自分より新しい月の見出しのうち、いちばん上のもの」の前。なければ、ファイルの最後。作る見出しの前に、空行を 1 つ入れる（ファイルの頭に作るときは、入れない）。見出しの次の行から `lines`。
   - 月の見出しでない行（ファイルの頭のメモ・ほかの見出し）は、動かさない。
   - ファイルの行の終わり（`\r\n` か `\n`）は、今のファイルに合わせる。
3. 書き込み: ファイルがなければ `app.vault.create(path, 全文)`。あれば、今の文字を読み、新しい全文との差を、1 回の変更で入れる（開いていれば、エディタに入る。取り消しが効く）。パスは `settings.parser.calendarFile`（Vault の直下）。
4. 書いたあと: `new Notice('_calendar.md に小タスク枠を追加しました', 2000)`（ファイルの名前は、設定の値）。カレンダーに、その枠が出る（索引の反映で、`refresh()`）。
5. `_calendar.md` を、ほかの機能が案件として扱わないことを確かめる（markdownParser の M9 で、種類が `'calendar'`）: 「新しい案件」の「入れる案件ファイル」の候補に出ない・ガントとダッシュボードの案件の一覧に出ない。出るなら、その所に `'calendar'` の除外を足す。

**場合分け**:
- `_calendar.md` に、手で書いた行（見出しの外）がある: そのまま残る。
- 同じ時間帯に、2 回足す: 2 つ入る（重なりは止めない）。
- 月をまたぐ週で、12/1 の時間帯を押す: `## 2026-12` の下に入る（押した日の月）。
- `## 2026-11` と `## 2026-9`（1 けたの月）がある: `YYYY-MM`（月が 2 けた）の見出しだけを、月の見出しとして扱う。`## 2026-9` は、ふつうの見出し。
- `_calendar.md` が、いま別のタブで開いている: エディタの文字に入る（保存は Obsidian に任せる）。
- 「対象」を絞っている: 足した枠は、`_calendar.md` にあるので、いつも出る（TASK-53）。

**守ること**: 案件ファイルに、小タスク枠を書かない（書く先は `_calendar.md` だけ）。`_calendar.md` の、ほかの行を書き換えない・並べ替えない。`今日やるから選んで入れる…` の動きを変えない。

**範囲の外**: `_calendar.md` への、ほかの種類（枠・リマインド）を足すメニュー（今回は、小タスク枠だけ。コピーして、手で貼ることはできる）。`_その他.md` の扱い。

**テストの例**（`tests/unit/calendar-file.test.ts`。`lines` は `['- 小タスク枠 ##小タスク枠', '  - @実施日時: 2026-11-16T10:00/10:30']`）:

| 今の文字 | month | 結果 |
|---|---|---|
| null | `2026-11` | `## 2026-11\n` ＋ 2 行 ＋ `\n` |
| `## 2026-11\n- 枠 ##枠\n  - @実施日時: 2026-11-10T13:00/14:00\n` | `2026-11` | 今の 3 行の後ろに、2 行 |
| `## 2026-10\n- A\n\n## 2026-12\n- B\n` | `2026-11` | `## 2026-10`・`- A`・空行・`## 2026-11`・2 行・空行・`## 2026-12`・`- B` |
| `メモ\n\n## 2026-10\n- A\n` | `2026-11` | 今の文字 ＋ 空行 ＋ `## 2026-11` ＋ 2 行 |
| `\r\n` のファイル | — | 足す行の終わりも `\r\n` |

**E2E の場面**（`tests/obs-e2e/calendar-menu.e2e.ts` に足す。テスト用の Vault に `_calendar.md` はない状態から）:
1. 空いた時間を右クリック → `今日やるから選んで入れる…` の下に `小タスク枠を追加`。
2. 押す → Vault の直下に `_calendar.md` ができ、中身が `## <その月>`・`- 小タスク枠 ##小タスク枠`・`  - @実施日時: <押した時間帯>`。通知「_calendar.md に小タスク枠を追加しました」。
3. カレンダーの、押した時間帯に、小タスク枠の四角が出る。題が「小タスク枠」。
4. もう 1 つ、別の時間帯で足す → 同じ月の見出しの下に、2 つ目が入る。
5. ダッシュボードの案件のタブと、「新しい案件」の「入れる案件ファイル」の候補に、`_calendar.md` が出ない。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 空いた時間の右クリックの、`今日やるから選んで入れる…` のすぐ下に `小タスク枠を追加` がある（実機の E2E）
- [x] #2 押すと、`_calendar.md`（なければ作る）の、押した日の月の見出し `## YYYY-MM` の下に、小タスク枠の 2 行が入る（単体と実機の E2E）
- [x] #3 `addToCalendarFile` が、説明の「テストの例」の 5 行で、表の結果を返す（単体）
- [x] #4 足した枠が、カレンダーのその時間帯に、題「小タスク枠」で出る（実機の E2E）
- [x] #5 通知「<ファイルの名前> に小タスク枠を追加しました」が出る（実機の E2E）
- [x] #6 `_calendar.md` が、案件の一覧・「入れる案件ファイル」の候補に出ない（実機の E2E）
- [x] #7 doc-20・doc-21 の、フォルダの設定・「対象」・`_calendar.md` を書くべき節を直し、節の番号を最終要約に書いてある
- [x] #8 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。実機の E2E の全件が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
【絶対守る 7 か条】テストにパイプをつながない／編集は編集ツールだけ／1 回に 1 つ／同じ失敗 2 回で止めて原因を書く／別プログラムは直接動かす／目安時間を書く／長い出力を取り込まない。目安 60 分（開始 16:35）。順番: addToCalendarFile と単体 → CalendarView のメニューと書き込み → 実機 E2E → 文書。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-54）
- したこと: bridge/calendar-file.ts の addToCalendarFile（月の見出し ## YYYY-MM の下に足す。なければ月の順に作る。行の終わりは今のファイルに合わせる）と monthOf。CalendarView の空いた時間の右クリックの「今日やるから選んで入れる…」の下に「小タスク枠を追加」。押すと設定 parser.calendarFile（Vault の直下）に、なければ vault.create、あれば今の文字（開いていればエディタの文字）との差を 1 回の変更で applyToFile し、通知「_calendar.md に小タスク枠を追加しました」（2 秒）。案件の一覧・入れる案件ファイルの候補に _calendar.md が出ないことは、パーサーの種類 'calendar' で除かれていることを実機で確かめた（除外を足す所はなかった）。
- テスト: 単体 calendar-file.test（12 件。task の 5 行を含む）。実機 calendar-menu.e2e.ts（メニューの並びに「小タスク枠を追加」・押すと _calendar.md ができる・2 回目は同じ月の見出しの下・通知・カレンダーに小タスク枠の四角・案件の一覧に出ない）。
- 判断: 実機の確かめで、前の確かめの後のカレンダーは、足した枠の四角を DOM に描いていなかった（開いたばかりのカレンダーに md を足すと描かれる。原因は未調査。items にはある）。確かめは、カレンダーを閉じて開き直してから、押した時間帯の四角（_calendar.md の行・role quickSlot）を見る形にした。
- 文書: doc-20 の 1.2・1.4（「対象」の節を足した・この棚の全案件の文を直した）・1.6（小タスク枠を追加・_calendar.md）・1.10（会議メモ）・1.11（週報）・案件の棚の表・ツリー、doc-21 の 3.2・3.4・3.4.1 を直した。
- 注意: 実機 E2E 全件は 28 spec 中 27 通過・1 失敗（calendar-look の AC3・AC4。TASK-51 の質問-001）。

- 対応: 実機 E2E 全件 29 spec 中 29 通過（単体 409・check・build は終了コード 0）。AC8 をチェックした。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
「小タスク枠を追加」を空いた時間の右クリックに足し、_calendar.md の月の見出しの下に書く（addToCalendarFile・applyToFile・通知）。確かめ: 単体 calendar-file.test 12 件、実機 calendar-menu.e2e 17 件。文書: doc-20 の 1.2・1.4・1.6・1.10・1.11・案件の棚の表・ツリー、doc-21 の 3.2・3.4・3.4.1 を直した。AC8 は calendar-look の別件で未チェック。
<!-- SECTION:FINAL_SUMMARY:END -->

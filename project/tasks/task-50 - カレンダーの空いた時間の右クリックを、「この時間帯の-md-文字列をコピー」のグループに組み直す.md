---
id: TASK-50
title: カレンダーの空いた時間の右クリックを、「この時間帯の md 文字列をコピー」のグループに組み直す
status: Done
assignee: []
created_date: '2026-11-16 14:00'
updated_date: '2026-11-17 00:38'
labels:
  - calendar
  - 'review:approved'
milestone: m-12
dependencies:
  - TASK-49
references:
  - doc-24
  - project/docs/plans/feedback2-plan-report_20261116.html
  - src/bridge/clip.ts
  - src/obsidian/views/CalendarView.ts
  - src/obsidian/paste.ts
priority: high
ordinal: 50000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの指摘（2026-11-15）: 「『小タスクの実施』を『小タスク枠』に名称変更して」（C1）。「右クリックのコンテキストメニューについて、『～～を写す』があまり意味が通らないので、『md 文字列をコピー』グループを作成し、そこに作業・会議・枠・リマインド・小タスクを作って」（C8）。決定（2026-11-16・コメント C-005・C-014）: 見出しは「この時間帯の md 文字列をコピー」。いちばん上に、時間の文字だけをコピーする「時間」。「小タスク」は、`##小タスク` のタスク 1 行。改修プラン（版 2）の 8 章・モック 16（`grep -n 'モック 16 ｜' project/docs/plans/feedback2-plan-report_20261116.html`）と注記 1〜3。

**今の状態（2026-11-16 に確かめた）**:
- `src/bridge/clip.ts`: `ClipKind = 'work' | 'meeting' | 'block' | 'remind' | 'quickSlot'`。`clipText(kind, slot)` が、コピーする md の文字を返す（`quickSlot` は `- 小タスクの実施 ##小タスク枠\n  - @実施日時: <範囲>`）。`pasteAdjust()`（貼ったときの字下げ合わせ）も、このファイル。
- `src/obsidian/views/CalendarView.ts` の `menuItems()`（206 行目〜）: 空いた時間（`target.type === 'slot'`）のとき、`作業の行を写す`・`会議の行を写す`・`枠の行を写す`・`リマインドの行を写す`・`小タスク枠の行を写す`・（区切り）`今日やるから選んで入れる…` の 6 つ。
- `copyClip()`（263 行目〜）: `clipText` の文字をクリップボードに入れ、`plugin.lastClip` に覚え、`写しました。貼りたい md の場所で Ctrl+V` を 3 秒出す。
- calendar の M12 で、`MenuItem` に `header?: boolean`（押せない見出しの行）が足された。

**変えた後のメニュー（空いた時間。上から。モック 16 の「改修案」）**:

| 順 | 項目 | 中身 |
|---|---|---|
| 1 | `この時間帯の md 文字列をコピー` | `{ label, header: true, run: () => {} }`（見出しの行。押せない） |
| 2 | `時間` | `icon: 'cal'`。時間の文字だけをコピーする |
| 3 | `作業` | `icon: 'work'` |
| 4 | `会議` | `icon: 'meet'` |
| 5 | `枠` | `icon: 'block'` |
| 6 | `リマインド` | `icon: 'bell'` |
| 7 | `小タスク` | `icon: 'quick'`。`##小タスク` のタスク 1 行をコピーする |
| 8 | `今日やるから選んで入れる…` | `separatorBefore: true`。今のまま |

- 「小タスク枠を追加」は、この issue では足さない（M14 の TASK-54）。「小タスク枠の行を写す」の項目は、なくなる（小タスク枠は、TASK-54 で md に直接足す）。
- 押した時間帯の文字（例 `11/16(月) 10:00〜10:30`）は、今の出し方（カレンダーの部品の `heading`）のまま。

**コピーする文字（`src/bridge/clip.ts`）**: `ClipKind` を `'time' | 'work' | 'meeting' | 'block' | 'remind' | 'quick'` にする（`quickSlot` を外し、`time`・`quick` を足す）。

| kind | 文字（`<範囲>` は `2026-11-16T10:00/10:30`、`<一瞬>` は `2026-11-16T10:00`） |
|---|---|
| `time` | `<範囲>`（1 行。行の記号も `@実施日時:` も付けない） |
| `work` | 今のまま（`- [ ] \n  - @実施日時: <範囲>`） |
| `meeting` | 今のまま |
| `block` | 今のまま |
| `remind` | 今のまま（`<一瞬>`） |
| `quick` | `- [ ]  ##小タスク\n  - @実施日時: <範囲>`（題の場所は、`- [ ] ` の後ろ。会議・リマインドと同じ形） |

- 小タスク枠の文字（`- 小タスク枠 ##小タスク枠\n  - @実施日時: <範囲>`）を作る関数 `quickSlotLines(slot): string[]` を、同じファイルに足す（TASK-54 が使う。**題は `小タスク枠`**。今の `小タスクの実施` をやめる。C1）。
- 貼ったときの字下げ合わせ（`pasteAdjust`）: `time` は、合わせない（1 行の文字なので、ふつうに貼る。`lastClip` に覚えない）。`quick` は、会議・リマインドと同じ（カーソルを、題の位置＝`##` の前の空白の位置に置く）。

**知らせ**: コピーしたあとの文字を、`写しました。貼りたい md の場所で Ctrl+V` から `コピーしました。貼りたい md の場所で Ctrl+V` に変える（3 秒。「写す」という言葉をやめる）。

**場合分け**:
- 日をまたぐ範囲は、カレンダーの空いた時間からは来ない（同じ日の範囲だけ）。
- `時間` を、メタ行 `  - @実施日時: ` の後ろに貼る: `  - @実施日時: 2026-11-16T10:00/10:30` になる（ふつうの貼り付け）。
- 予定の上・今日やるの見出しの右クリック: 今のまま（変えない）。

**守ること**: 作業・会議・枠・リマインドの文字を変えない。`今日やるから選んで入れる…` の動きを変えない。ロックの項目を変えない。

**範囲の外**: 「小タスク枠を追加」（TASK-54）。見出しの行の見た目（calendar の M12）。

**期待が変わる既存のテスト**: `tests/unit/clip.test.ts`（`quickSlot` の期待を消し、`time`・`quick`・`quickSlotLines` を足す）。`tests/obs-e2e/calendar-menu.e2e.ts`（「メニューの 6 項目が出て、『作業の行を写す』で…」→ 新しい 8 行と文字。「空の行に空白 2 つを打って Ctrl+V…」は、`作業` で同じ内容を確かめる）。

**テストの例**（`tests/unit/clip.test.ts`。slot は `{ date: '2026-11-16', start: '10:00', end: '10:30' }`）:
- `clipText('time', slot)` → `2026-11-16T10:00/10:30`
- `clipText('quick', slot)` → `- [ ]  ##小タスク\n  - @実施日時: 2026-11-16T10:00/10:30`
- `quickSlotLines(slot)` → `['- 小タスク枠 ##小タスク枠', '  - @実施日時: 2026-11-16T10:00/10:30']`
- `clipText('work', slot)` → 変える前と同じ

**E2E の場面**（`tests/obs-e2e/calendar-menu.e2e.ts`）:
1. 空いた時間を右クリック → 見出しの行（`cal-menu-group`）の文字が「この時間帯の md 文字列をコピー」。項目（`cal-menu-item`）の文字が、上から `時間`・`作業`・`会議`・`枠`・`リマインド`・`小タスク`・`今日やるから選んで入れる…`。
2. `時間` を押す → クリップボードが `2026-…T…/…` の 1 行。通知「コピーしました。貼りたい md の場所で Ctrl+V」。
3. `小タスク` を押し、md の空の行で Ctrl+V → `- [ ]  ##小タスク` と `  - @実施日時: …` の 2 行が入り、カーソルが題の位置にある。
4. 画面に「写す」「写しました」の文字が 0 個。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 空いた時間の右クリックに、見出し「この時間帯の md 文字列をコピー」と、`時間`・`作業`・`会議`・`枠`・`リマインド`・`小タスク`・`今日やるから選んで入れる…` が、この順で出る（実機の E2E）
- [x] #2 `時間` で、`<日付>T<始まり>/<終わり>` の 1 行だけがコピーされる（単体と実機の E2E）
- [x] #3 `小タスク` で、`- [ ]  ##小タスク` と `@実施日時` の 2 行がコピーされ、貼るとカーソルが題の位置に来る（単体と実機の E2E）
- [x] #4 `quickSlotLines()` の 1 行目が `- 小タスク枠 ##小タスク枠`（単体）。`grep -rn "小タスクの実施" src` が 0 件
- [x] #5 画面と通知に「写す」「写しました」がない（`grep -rn "を写す\|写しました" src` が 0 件）
- [x] #6 作業・会議・枠・リマインドの文字と、貼ったときの字下げ合わせが、変える前と同じ（単体）
- [x] #7 doc-20・doc-21 の、ビューの描き直し・「棚」・「md に貼る」・右クリックの「行を写す」を書いている節を直し、節の番号を最終要約に書いてある
- [ ] #8 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。実機の E2E の全件が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 絶対守る 7 か条（governance-001 のとおり。TASK-47 の --plan に全文）
1. テスト・ビルド・E2E に | をつながない 2. 編集は編集ツールだけ 3. 1 回に 1 つ・関係する 1 件だけ 4. 同じ失敗 2 回で再実行をやめる 5. 別のプログラムは直接動かして確かめる 6. 目安時間 7. 長い出力を取り込まない

目安 60 分（開始 09:23）。
## 計画
clip.ts（ClipKind・time/quick・quickSlotLines・pasteAdjust）→ CalendarView の menuItems・知らせ → clip.test.ts・calendar-menu.e2e.ts → doc-20・doc-21 の節を直す。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-50）
- したこと: src/bridge/clip.ts の ClipKind を time・work・meeting・block・remind・quick にし（quickSlot をやめた）、time（範囲の 1 行だけ）・quick（- [ ]  ##小タスク の 2 行）を足し、quickSlotLines(slot) を足した（題は 小タスク枠。TASK-54 が使う）。src/obsidian/views/CalendarView.ts の空いた時間のメニューを、見出し（header: true）→ 時間・作業・会議・枠・リマインド・小タスク（アイコン cal・work・meet・block・bell・quick）→ 区切りの下に 今日やるから選んで入れる… に組み直した。知らせは コピーしました。貼りたい md の場所で Ctrl+V（3 秒）。time は lastClip に覚えない（字下げ合わせをしない）。pasteAdjust の本体は変えていない（quick は ## の前の空白に置く、今の動きのまま）。
- テスト: 単体 tests/unit/clip.test.ts 15 件通過（time・quick・quickSlotLines・小タスクの字下げ合わせ・time は覚えない・作業/会議/枠/リマインドは前と同じ）。実機 tests/obs-e2e/calendar-menu.e2e.ts 15 件通過（見出し・7 項目の順・時間のコピー・画面に を写す/写しました がない・作業・小タスクを貼ってカーソルが題の位置）。
- AC4・AC5: grep -rn "小タスクの実施" src が 0 件。grep -rn "を写す\|写しました" src が 0 件。
- AC7（文書の直し。節の番号）: doc-20 の 1.4（ビューは作り直さず中身だけを差し替える・ガントの この棚の全案件 の注）・1.6（右クリックのコピー。題を「カレンダーの右クリックでコピーする md の文字」に）・1.8（新しい案件を作成・しまう・自分のファイルにする・分ける・言葉のまとめ）・1.10（会議メモの案件へのリンクの書き方）・1.11（クエリをコピー）・1.2 の表（案件の目安の設定名）。doc-21 の 2 章のツリー（views/・modals/ の説明）と 3.4 の clip.ts（ClipKind・quickSlotLines）。「元の spec から写した節」（5.1.1 以降など）の中の「棚」「md に貼る」「行を写す」は、元の spec のまま写した節なので直していない（1.8 の 言葉 の項で、画面の言葉としては案件ファイルと読み替えると書いた）。
- 判断: メニューのアイコンは、task の表のとおり cal・work・meet・block・bell・quick（MenuItem の icon の型 IconId に合わせた）。
- 注意: M13 の全件の結果（前からの失敗との比べ）は、下の「M13 の全件の結果」に書いた。

## M13 の全件の結果（前からの失敗と比べる。TASK-47〜50 の完了の前に 1 回）
- npm run test:unit: 終了コード 1。失敗 17 件（前 18 件）。増えた失敗は 0 件。1 件減ったのは build.test.ts の styles.css の先頭付近…（E2E のビルドで styles.css ができたため。M13 の変更の効果ではない）。新しく足した単体（views-mount の createInShadow 2 件・clip の増えた分・templates のエラーの文 1 件）は通る。tests/unit/shelf.test.ts は前からファイルごと失敗（動かない）。
- npm run check: 終了コード 2。tsc の error 20 行（前 21 行）。増えた行 0。消えたのは DashboardView.ts の onPasteAsBlock（TASK-49 で直った）。svelte-check は tsc が先に失敗するので動かない（前と同じ）。
- npm run build: 終了コード 0。
- 実機 E2E 全件: 26 spec 中 15 通過・11 失敗（1 回目）。1 回目の失敗のうち、calendar-ops.e2e.ts の 1 件は M13 で増えた失敗（TASK-47 の判断の項。テストの操作を本物のマウスに直して 7 件すべて通る）。残りの 10 spec（dashboard・editor・gantt・index・jump・meeting・new-project・shelf・statusbar・views-look）は、前からの失敗と同じ名前の失敗だけ（new-project・shelf は、名前が新しい文字に変わっただけ）。myview.e2e.ts は前の 2 件の失敗が直って全件通る。直したあとに calendar-ops だけを動かして 7 件通過を確かめた（全件はもう一度動かしていない）。
- 新しく足した・直したテスト: keep-position 4 件・calendar-menu 15 件・myview 8 件・calendar-ops 7 件が通る。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
空いた時間の右クリックを「この時間帯の md 文字列をコピー」の見出し＋時間・作業・会議・枠・リマインド・小タスクに組み直した（clip.ts の time・quick・quickSlotLines、通知はコピーしました）。確かめ方: clip.test 15 件・calendar-menu.e2e 15 件通過。grep の 2 件は 0 件。文書の直し: doc-20 の 1.2・1.4・1.6・1.8・1.10・1.11、doc-21 の 2 章のツリーと 3.4。M13 の全件の比べは実装メモ。AC8 は前からの失敗があるので未チェック。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 09:40・M13）

- 判定: 合格（指摘 0 件）
- 見たもの: `git show 114d8e6`（clip.ts・CalendarView.ts・テスト・doc-20/21・main.js・styles.css）。メニューを、task の表とモック 16 の「改修案」に照合: 見出し「この時間帯の md 文字列をコピー」（header: true・押せない）→ 時間・作業・会議・枠・リマインド・小タスク → 区切りの下に「今日やるから選んで入れる…」。文字・順ともモックと一致。通知「コピーしました。貼りたい md の場所で Ctrl+V」（3 秒）。「小タスク枠の行を写す」は消えた（TASK-54 の分は足していない）。`quickSlotLines` の 1 行目は `- 小タスク枠 ##小タスク枠`。実機 `calendar-menu.e2e.ts` → 15 passing（ログ /tmp/ai-obs-rv13-cm.log）。単体 `clip.test.ts` は `npm run test:unit` の中で通る（失敗 17 件はすべて前からの一覧の中）。
- まとめ: AC1〜7 を満たす。作業・会議・枠・リマインドの文字は変わっていない。time は `lastClip` に覚えない（task のとおり）。判断（アイコン cal・work・meet・block・bell・quick）は task の表のとおり。doc-20 の 1.2・1.4・1.6・1.8・1.10・1.11、doc-21 の 2 章・3.4 の直しは、最終要約の節番号どおり。コミットに main.js・styles.css（ビルドの生成物）が入っているが、コミットの本文に書いてあり、task の md もこの task の分だけ。AC8 は前からの失敗が残るので未チェックのままでよい。
- 実機でしか確かめられないこと: メニューの見た目（見出しの行の灰色・太さ・アイコンの並び・区切り線の位置）。OK とした。手順は最終報告に書く。

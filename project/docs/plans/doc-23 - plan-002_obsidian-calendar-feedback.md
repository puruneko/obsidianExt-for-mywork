---
id: doc-23
title: plan-002_obsidian-calendar-feedback
type: other
created_date: '2026-11-13 04:46'
updated_date: '2026-11-13 04:46'
tags:
  - plan
  - 'plan:active'
---
# obsidianExt の計画（版 2）：カレンダーの見直しの取り込み・タブの対象・ロック・Shadow DOM

- メタ情報: 状態 active ／ 版 1（2026-11-13）／ 前の計画 doc-22（M1〜M8）／ 元の計画 calendar-for-mywork の doc-23（`~/workspace/for-mywork/calendar-for-mywork/project/docs/plans/doc-23 - plan-002_calendar-owner-feedback.md` と、同じ名前の HTML 版。原因・方針・見た目の正のモック）

## 目的と範囲

- オーナーの実機の指摘（2026-11-13）のうち、このリポジトリの分: 右クリックの「～の行を写す」の廃止（#8）・各機能のタブの対象 md の切り替え（N1）・ロックの付け外しと書き換えの止め（N3）・全部のビューを Shadow DOM の中に描く（N2。CSS の上書きを止める。iframe は使わない）・まとめて動かす（#9）・帯の移動（#5）・実機の確認。
- 範囲の外: 各ライブラリの見た目と操作（それぞれのリポジトリの計画）。

## ほかのリポジトリ（着手の前に Done であること）

| このリポジトリのマイルストーン | ほかのリポジトリで Done であること |
|---|---|
| M9 | なし |
| M10 | markdownParser の M8（`@EVENT_LOCK`）、calendar の M11（`lock`・`immovable`・`where`・`MenuItem` の `icon`・`note`） |
| M11 | calendar の M11（`cssText`）、common の M6、ganttchart の M12、kanban の M4、dashboard の M7、markdownEditor の M12 |
| M12 | 上のすべて、designTokens の M3 |

- 確かめ方: そのリポジトリの直下で `backlog milestone list`（例 `cd ~/workspace/for-mywork/calendar-for-mywork && backlog milestone list`）。読むだけ。Done でなければ着手しない（オーナーに知らせて止まる）。

## どのマイルストーンでも（実装する AI へ）

doc-22 の「どのマイルストーンでも」のとおり。使うライブラリの `dist/` が、上の表のマイルストーンの最後の task の更新より新しいか確かめる（古ければ、そのリポジトリの直下で `npm run build` だけを動かしてよい。ほかのファイルは直さない）。見た目の正は calendar の doc-23 の HTML 版の 3 章のモック（いちばん上の行の「対象を切り替える」と、右クリックのロックの項目）。

## マイルストーン

### M9 写すの廃止とタブの対象

- 目的: 空いた時間の右クリックの「～の行を写す」5 つと、使われなくなる処理（写す文字・貼るときの字下げ合わせ）を消す。4 つのビューの対象（開いたときの md・いま開いている md・設定で決めた場所・全体）を、見出しの行のボタンで切り替え、タブごとに覚える。
- issue（この順に実装する）: TASK-27 → TASK-28 → TASK-29
- 難易度: 実装 4 ／ レビュー 5（Claude Haiku 5.5 の effort: medium を 3 とした目安）
- 推奨モデル: 実装 Claude Haiku 5.5（high） ／ レビュー Claude Sonnet 5.5（low）
- 難易度の根拠: 消す作業は機械的。対象は純粋な関数と 4 つのビューへの同じ組み込み。Obsidian の公開の型にない関数（`updateHeader`・設定画面を開く）を 2 つ使うので、実機の E2E で確かめる。
- 前提: doc-22 の M8 が合格している。
- 実装の注意: 書き込みは全体の索引のまま（対象で絞るのは見せるものだけ）。`writeClipboard()` は消さない（ほかで使う）。
- 完了の条件: 3 件の受け入れ基準をすべて満たし、レビューで合格している。全件の単体テストと実機の E2E が通る。
- レビューで見ること: 対象で絞った索引を書き込みに使っていないか。開き直したときに対象が残るか。

### M10 ロック

- 目的: カレンダーにロック・動かせない理由・場所の文字を渡し、右クリックでロックを付け外す（ICS は灰色）。日付を書き換える全部の道（カレンダー・日を選ぶ・予定から外す・今日やるから選んで入れる・ガント）で、ロックの予定を書かない。
- issue（この順に実装する）: TASK-30 → TASK-31
- 難易度: 実装 4 ／ レビュー 5
- 推奨モデル: 実装 Claude Haiku 5.5（high） ／ レビュー Claude Haiku 5.5（high）
- 難易度の根拠: 書き換えの入口が 5 つあるが、判定は `lockedAt()` 1 つ。項目の並びと文字は issue に書いた。
- 前提: M9 が合格している。markdownParser の M8・calendar の M11 が Done。
- 実装の注意: md の文字は markdownParser の `setEventLock` で作る。状態（完了）とかんばんの移動は止めない。
- 完了の条件: 2 件の受け入れ基準をすべて満たし、レビューで合格している。全件の単体テストと実機の E2E が通る。
- レビューで見ること: 日付を書く道で `lockedAt()` を見ていない所が残っていないか。

### M11 Shadow DOM

- 目的: 4 つのビューを Shadow DOM の入れ物（`mountInShadow`）に入れ、Obsidian・テーマの CSS が入らないようにする。カレンダーで先に確かめ（TASK-32）、残りの 3 つ（TASK-33）。ガントの行のロックの印と、ガントの右クリックのロックの付け外し。
- issue（この順に実装する）: TASK-32 → TASK-33
- 難易度: 実装 5 ／ レビュー 6
- 推奨モデル: 実装 Claude Haiku 5.5（high） ／ レビュー Claude Sonnet 5.5（medium）
- 難易度の根拠: 4 つのビューの描き方と CSS のつなぎ方が変わり、実機の E2E の探し方も Shadow DOM の中に直す。キー入力・別ウインドウなど、実機でしか分からないことがある。
- 前提: M10 が合格している。calendar の M11・common の M6・ganttchart の M12・kanban の M4・dashboard の M7・markdownEditor の M12 が Done。
- 実装の注意: iframe は使わない。designTokens の `tokens.css` は document に残す（変数を受け継がせる）。エディタは Shadow DOM にしない。
- 完了の条件: 2 件の受け入れ基準をすべて満たし、レビューで合格している。全件の単体テストと実機の E2E が通る。
- レビューで見ること: 実機で、テーマのボタンの CSS が 4 つのビューに入っていないか（E2E の `box-shadow` と高さ）。入力欄で打った文字が Obsidian のショートカットにならないか。

### M12 まとめて動かす・帯・実機の確認

- 目的: `onMoveMany` をファイルごとに 1 回で書く、帯（`dateRange`）と想定期間の帯を正しい項目に書く、全部を取り込み実機の確認レポートを更新する。
- issue（この順に実装する）: TASK-34 → TASK-35 → TASK-36
- 難易度: 実装 4 ／ レビュー 5
- 推奨モデル: 実装 Claude Haiku 5.5（high） ／ レビュー Claude Haiku 5.5（high）
- 難易度の根拠: 書き込みの組み立ては今の `clearSchedules()`・`planMove()` の形をなぞる。日をまたぐ時刻の範囲の帯だけ、時刻を保つ場合分けがある（表で書いた）。
- 前提: M11 が合格している。上の表のほかのリポジトリのマイルストーンがすべて Done。
- 実装の注意: 想定期間の帯の id は `#plan`。テストを弱めて通さない。
- 完了の条件: 3 件の受け入れ基準をすべて満たし、レビューで合格している。全件の単体テストと実機の E2E が通る。オーナーの実機の確認（TASK-36 の確認依頼-001）。
- レビューで見ること: 同じファイルの複数の移動が、取り消し 1 回で戻るか。想定期間の帯を動かして `@実施日時` を書いていないか。

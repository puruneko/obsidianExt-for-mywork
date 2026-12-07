---
id: TASK-144
title: >-
  include 内の埋め込みエディタを Obsidian の実機 E2E 1
  本で確かめる（行クラス・太字・保存が範囲だけ・ソースモード往復・Ctrl+Z・null の退路・破棄）
status: To Do
assignee: []
created_date: '2026-12-07 16:07'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
  - 'model:sonnet-medium'
milestone: m-47
dependencies:
  - TASK-143
references:
  - doc-34
  - tests/obs-e2e/include-embedded.e2e.ts
  - tests/obs-e2e/include-mode.e2e.ts
  - tests/obs-e2e/include-source.e2e.ts
priority: high
ordinal: 144000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 口の実装（TASK-142・143）が本物の Obsidian で、外と同じ体験を出すことを確かめる。doc-34 の 4 章に挙がった実機の確かめ（外と同じ行クラス・太字の描画・保存が範囲だけを書く・ソースモード往復・Ctrl+Z・破棄時の書き出し）を 1 つの spec にまとめる。`[[` の候補と Tab は、実機で安定して確かめられる範囲だけ入れ、入れなかった分は実装メモに理由を書き、確認手順の候補に挙げる。

**着手の前に確かめること**（違っていたら止めて実装メモに書く）:
- TASK-142・143 が Implemented 以上。editor の `dist` に口がある（`grep -c createEmbeddedEditor ../markdownEditor-for-mywork/dist/host.d.ts` が 1 以上）。
- 見本の補助関数: `grep -n "sourceMode\|setSourceMode\|toggleSource" tests/obs-e2e/include-source.e2e.ts tests/obs-e2e/include-mode.e2e.ts | head`（ソースモード往復・include の中の編集の取り方）。
- `ps -eo args | awk '/[w]dio run/'` が空（動いている E2E が無い）。
- `main.js` を作り直す必要がある（口は新しいコード）。この task の最初に `npm run build` を 1 回だけ動かす（`main.js`・`styles.css` はコミットしない）。

**実装メモ（設計）**: 1 本の spec に `it` を分ける（行クラス・太字／保存の範囲／ソースモード往復／Ctrl+Z／null の退路／破棄）。保存の範囲は、前後の行を持つ md を include し、中で 1 行を書き換えて `vault` のファイルを読み、範囲の外が不変であることを見る。null の退路は、`app.embedRegistry` を `executeObsidian` 内で一時的に `undefined` にして include を作り直し、あとで戻す（戻し忘れると後続の spec に響くので `finally` で戻す）。

**守ること**: 実機 E2E は 1 本ずつ・同時に動かさない。2 回続けて同じ失敗なら原因を 1 行書いてから直す。既存の spec の期待を弱めない。製品の不具合は直さず `## コミュニケーション` に書く。

**範囲の外**: 製品コードの変更（TASK-142・143 の範囲）・全件の実機 E2E（マイルストーンの最後に 1 回）・確認手順の追加。

**読むカード**: governance-005 の T0・T4・T6。
**難易度・モデル**: 実装 4 ／ レビュー 4。推奨 実装 Sonnet 5.5（medium）／ レビュー Sonnet 5.5（low）。理由: 非公開 API が絡む実機の操作と、元ファイルの範囲を見る書き方。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 実機 E2E（`tests/obs-e2e/include-embedded.e2e.ts` 1 本）が 0 failing: include の中の行に外と同じ行クラス（`HyperMD-` で始まるクラス）が付き、太字（`**x**`）が描画（`cm-strong` など）される
- [ ] #2 実機 E2E: 中で文字を打っても、元のファイルが範囲の行だけ書き換わり（前後の行・他の範囲は同じ文字）、埋め込みエディタ自身は元のファイルを全文で書き戻さない（保存の前後で範囲の外の文字が不変）
- [ ] #3 実機 E2E: 外をソースモードに切り替えると、中が md の文字のまま（`is-live-preview` が外れ太字の記号が見える）で、ライブプレビューに戻すと描画に戻る
- [ ] #4 実機 E2E: 中で Ctrl+Z が効く（打った文字が戻る）。口が `null` を返す場面（`embedRegistry` を一時的に外す）では、自前の中のエディタ（`mw-nested` があり `mw-nested-embedded` が無い）になり、中の編集が動く
- [ ] #5 実機 E2E: include を閉じる（破棄）直前に入れかけの変更が元のファイルに書かれる。`ps -eo args | awk '/[w]dio run/'` で同時実行が無いことを確かめてから動かす。製品の不具合を見つけたら直さず `## コミュニケーション` に書く
<!-- AC:END -->

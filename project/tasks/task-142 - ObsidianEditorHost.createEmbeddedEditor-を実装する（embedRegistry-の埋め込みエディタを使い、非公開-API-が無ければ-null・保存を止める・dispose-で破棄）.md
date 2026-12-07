---
id: TASK-142
title: >-
  ObsidianEditorHost.createEmbeddedEditor を実装する（embedRegistry の埋め込みエディタを使い、非公開
  API が無ければ null・保存を止める・dispose で破棄）
status: Done
assignee: []
created_date: '2026-12-07 16:07'
updated_date: '2026-12-07 18:38'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
  - 'model:sonnet-medium'
  - 'review:approved'
milestone: m-47
dependencies: []
references:
  - doc-34
  - src/obsidian/editor-host.ts
  - src/obsidian/embedded-editor.ts
  - tests/unit/editor-host.test.ts
  - >-
    ../markdownEditor-for-mywork/project/docs/development/doc-21 -
    development-001_architecture.md
priority: high
ordinal: 142000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-12-08）「include 内を編集するとき、外と同じ体験ができない。独自実装でなく Obsidian の機能を include 内でも使えるように」。markdownEditor（M86）が口 `EditorHost.createEmbeddedEditor?(container, req)` を持った（`req = { path, text, sourceMode }`、返り値 `{ view, setSourceMode?, dispose }`）。この task で ext 側 `ObsidianEditorHost.createEmbeddedEditor` を実装する。設計は doc-34 の 4 章と、markdownEditor の doc-21 の 3.1（口の契約）・doc-34 の 2 章（実機で測った手順）。

**着手の前に確かめること**（違っていたら止めて実装メモに書く）:
- editor の `dist` に口がある: `grep -c "createEmbeddedEditor" ../markdownEditor-for-mywork/dist/host.d.ts` が 1 以上。**0 なら止める**（editor の再ビルドが先）。
- `grep -c "createEmbeddedEditor\|embedRegistry" src/obsidian/editor-host.ts` が 0（まだ無い）。`grep -n "readSourceMode" src/obsidian/editor-host.ts` が 46 行付近。
- `tests/unit/editor-host.test.ts` の Obsidian のスタブ（`tests/unit/stubs`）で `ObsidianEditorHost` を作れる。

**実装メモ（設計）**:
- `src/obsidian/embedded-editor.ts`（新規）に作る処理を置き、`editor-host.ts` の `createEmbeddedEditor(container, req)` はそこを呼ぶだけにする（unit で Obsidian なしに feature detect を確かめるため）。
- 手順: `const reg = (app as any).embedRegistry?.embedByExtension?.md`。関数でなければ `null` を返す（古い Obsidian・非公開 API が変わったとき。通知は出さない）。あれば `reg({ app, containerEl: container, state: {}, linktext: req.path }, file, '')` で埋め込みを作る（`file` は `vault.getAbstractFileByPath(req.path)` の TFile。無ければ null）。`embed.editable = true` → `await` を使わず同期で作れる範囲まで: `loadFile()` は非同期なので、口が同期で `view` を返す必要がある点を、先に実機の使い捨て確認で確かめる（確かめた結果と取った手段を実装メモに書く）。`embed.showEditor()` → `embed.editMode`。
- **保存を止める**: `embed.requestSave`・`embed.save`・`embed.editMode.save`（`requestSave`）・`writeData` 相当を空関数にする。元のファイルへは markdownEditor の `syncWithSource` だけが範囲を書く。
- 文字を入れる: `editMode.set(req.text)`。`handle.view = editMode.editor.cm`（Obsidian の中の CodeMirror の `EditorView`）。
- `dispose`: 1 回だけ。`embed.unload()`（`containerEl` に付いた DOM を外す）→ `view.destroy()`（markdownEditor の入れかけの書き出しのため。口の契約の「守ること」②）。二度呼ばれても投げない。
- 作る途中で投げたら、`dispose` 相当で後始末して `null` を返す（markdownEditor 自前の中のエディタに戻る）。
- `nestedKeymap`（`src/obsidian/nested-keys.ts`）は口の編集欄には渡されない（markdownEditor 側が足さない）。この task で触らない。

**場合分け**:

| 状況 | 結果 |
|---|---|
| `embedRegistry` なし・`embedByExtension.md` が関数でない | `null`（markdownEditor 自前の中のエディタ） |
| `req.path` の TFile が無い | `null` |
| 作る途中で例外 | 後始末して `null` |
| 正常 | `{ view, setSourceMode, dispose }`。保存は空（元のファイルは変わらない） |
| `dispose` を 2 回 | 2 回目は何もしない |

**守ること**: 既存の `ObsidianEditorHost` の他の関数・`nestedKeymap`・外のエディタの経路を変えない。`main.js`・`styles.css`・`dist/` はコミットしない（`git add` は名前で）。この task では実機 E2E を動かさない（TASK-144）。ビルドしない。

**範囲の外**: ソースモードの切り替え・`readSourceMode` の直し（次の task）・実機 E2E（最後の task）・markdownEditor 側の変更（読むだけ）。

**読むカード**: governance-005 の T0・T2。
**難易度・モデル**: 実装 4 ／ レビュー 4。推奨 実装 Sonnet 5.5（medium）／ レビュー Sonnet 5.5（low）。理由: 非公開 API の同期・非同期の食い違いを実機で確かめる必要がある。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: 非公開 API が無いとき（`embedRegistry` なし・`embedByExtension.md` が関数でない・TFile が無い）に `createEmbeddedEditor` が `null` を返し、投げない
- [x] #2 単体: 作る途中で投げたとき、後始末をして `null` を返す
- [x] #3 単体: `dispose` が `embed.unload` と `view.destroy` を 1 回ずつ呼び、2 回呼んでも投げない
- [x] #4 単体: 埋め込みの `requestSave`・`save` を呼んでも `vault.modify` が呼ばれない（保存が止まっている）
- [x] #5 静的: `npm run check`・`npm run test:unit`（全件）が終了コード 0（件数は着手のときより減らない）。`grep -c createEmbeddedEditor src/obsidian/editor-host.ts` が 1 以上
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 40 分（開始 02:35）
1. 着手前の確認 → 2. 実機の使い捨て確認（同期で作れるか）→ 3. src/obsidian/embedded-editor.ts → 4. editor-host.ts に口 → 5. 単体 → 6. check・単体全件
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手前の確認: editor dist の createEmbeddedEditor=1・editor-host.ts に embedRegistry なし・readSourceMode は 46 行付近。
実機の使い捨て確認（仮定-M94-1。spec を 1 回動かして消した）: app.embedRegistry.embedByExtension.md が関数・showEditor() は同期で editMode と editMode.editor.cm（EditorView）を作る・editMode.set(text) が同期で効く。**loadFile() を後から呼ぶと全文で上書きされるので呼ばない**（これは doc-34 の手順と違う点。口は同期で view を返せる）。元のファイルは set・loadFile のあとも変わらなかった。
単体 624 → 628（+4）・check 0。実機 E2E は TASK-144。
- 仮定: 保存は embed.requestSave・embed.save・editMode.requestSave・editMode.save を空にして止める（作る前に差し替え、set が保存を起こさないように）。
- 仮定: container に付く DOM は embed.unload() が外す（dispose は unload → view.destroy()。2 回目は何もしない）。

- TASK-144 の実機で見つかった直し（loadFile を空に・索引が埋め込みの editor-change を読まない・破棄で本物の destroy・「開く」印を隠す）を TASK-144 のコミットで入れた。詳しくは TASK-144 の実装メモ。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
src/obsidian/embedded-editor.ts に createEmbeddedEditor（embedRegistry の md の埋め込みを showEditor で同期に作り、保存を止め、req.text を入れる。非公開 API・ファイルが無い・作る途中の例外は後始末して null。dispose は 1 回だけ unload → view.destroy）を足し、ObsidianEditorHost.createEmbeddedEditor から呼ぶ。単体 4 件。624 → 628・check 0。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-08 02:10・M94）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: 5807b64 の差分（`src/obsidian/embedded-editor.ts` 新規・`src/obsidian/editor-host.ts`・単体 `embedded-editor.test.ts` 8 passed（単独・終了コード 0））。読んだ: 保存の停止（`embed.save`・`embed.requestSave`・`editMode.save`・`editMode.requestSave` を空に、`embed.loadFile` を空に。元のファイルへの全文の書き戻しはない）。`null` の退路（`embedRegistry`・`embedByExtension.md` が関数でない・TFile でない・作る途中の例外 → 後始末して null。editor-host は null のとき markdownEditor の自前の中のエディタに戻る）。`dispose` は 1 回だけ（unload → 本物の `view.destroy`）。
- 見たもの（activeEditor）: `guardActiveEditor` は、埋め込みの代入を捨てる。解除は main.ts の `releaseActiveEditorGuard`（プラグインを止めるとき）で元に戻す（c4775a6 で追加）。
- まとめ: AC#1〜5 を満たす。合格。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 対象外（合格）
- 確認: 合格のため指摘なし。

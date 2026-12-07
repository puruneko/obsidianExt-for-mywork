---
id: TASK-142
title: >-
  ObsidianEditorHost.createEmbeddedEditor を実装する（embedRegistry の埋め込みエディタを使い、非公開
  API が無ければ null・保存を止める・dispose で破棄）
status: To Do
assignee: []
created_date: '2026-12-07 16:07'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
  - 'model:sonnet-medium'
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
- [ ] #1 単体: 非公開 API が無いとき（`embedRegistry` なし・`embedByExtension.md` が関数でない・TFile が無い）に `createEmbeddedEditor` が `null` を返し、投げない
- [ ] #2 単体: 作る途中で投げたとき、後始末をして `null` を返す
- [ ] #3 単体: `dispose` が `embed.unload` と `view.destroy` を 1 回ずつ呼び、2 回呼んでも投げない
- [ ] #4 単体: 埋め込みの `requestSave`・`save` を呼んでも `vault.modify` が呼ばれない（保存が止まっている）
- [ ] #5 静的: `npm run check`・`npm run test:unit`（全件）が終了コード 0（件数は着手のときより減らない）。`grep -c createEmbeddedEditor src/obsidian/editor-host.ts` が 1 以上
<!-- AC:END -->

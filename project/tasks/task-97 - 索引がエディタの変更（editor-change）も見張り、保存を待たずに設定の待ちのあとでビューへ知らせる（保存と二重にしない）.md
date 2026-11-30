---
id: TASK-97
title: 索引がエディタの変更（editor-change）も見張り、保存を待たずに設定の待ちのあとでビューへ知らせる（保存と二重にしない）
status: Done
assignee: []
created_date: '2026-11-29 15:10'
updated_date: '2026-11-30 01:56'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
  - unit
  - 'review:approved'
milestone: m-31
dependencies:
  - TASK-96
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - src/obsidian/index-service.ts
  - tests/unit/stubs/obsidian.ts
  - project/docs/development/doc-21 - development-001_architecture.md
priority: high
ordinal: 97000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-29「# 全体」）「calendar, gantt のアイテムと md の反映速度が少し遅い」。原因（横断調査の質問-401。コードで確かめた）: 索引（`IndexService`）は `vault.on('modify')` だけを見ている。エディタで開いているファイルは、打った文字も、カレンダー・ガントからの書き込み（`src/obsidian/apply.ts` 47〜50 行目 `cm.dispatch`）も、Obsidian の自動保存（推測: 約 2 秒。確かめは TASK-99）が `modify` を出すまで索引に入らない。そのあと 200ms 待つ。**エディタの変更（`workspace.on('editor-change')`）も見張り、保存を待たずにエディタの文字を索引に入れる**。待ちは TASK-96 の設定 `refreshDelayMs`（既定 150）を毎回読む。

**着手の前に確かめること**: TASK-96 が Done（`grep -c "refreshDelayMs" src/settings/settings.ts` が 3 以上）。`grep -n "DEBOUNCE_MS" src/obsidian/index-service.ts` が 2 件。`grep -n "'editor-change'" node_modules/obsidian/obsidian.d.ts` が 1 件（`on(name: 'editor-change', callback: (editor: Editor, info: MarkdownView | MarkdownFileInfo) => any, ctx?: any): EventRef;`）。`grep -n "this.index?.unwatch()" src/main.ts` が 1 件（`onunload` の中。149 行目付近）。`ls tests/unit/index-service.test.ts` が無い（新しく作る）。

**今の状態（2026-11-29 に確かめた。`src/obsidian/index-service.ts`）**:
- 6 行目 `const DEBOUNCE_MS = 200`。19 行目 `private readonly pending = new Map<string, 'update' | 'remove'>()`。21 行目 `private refs: EventRef[] = []`。
- 52 行目 コメント「変化したパスの一覧を、200ms にまとめて知らせる」。
- 59〜71 行目 `watch()`: `vault.on('create'|'modify'|'delete'|'rename')` → `queue(path, 'update'|'remove')`。
- 73〜78 行目 `unwatch()`: `this.app.vault.offref(ref)`・`clearTimeout`。
- 80〜84 行目 `queue()`: `pending.set` して、タイマーがなければ `setTimeout(flush, DEBOUNCE_MS)`。
- 87〜101 行目 `flush()`: `update` なら `cachedRead` して `setFile`、ほかは `removeFile`。最後に `notify(全部のパス)`。
- 37〜45 行目 `loadAll()`（設定の parser が変わったときも呼ばれる）。
- 索引の変化を受けるもの（`grep -rn "index.onChange" src`）: カレンダー・ガント・かんばん・ダッシュボードのビュー、`statusbar.ts`、`task-query.ts`、`main.ts` の `waitUntilIndexed`（184 行目付近）。どれも `onChange` の知らせで描き直す（この task では触らない）。
- 単体テストの `obsidian` は `tests/unit/stubs/obsidian.ts` の代わり（`TFile` は `path`・`extension` を持つ class。`vitest.config.ts` の alias）。

**すること（`src/obsidian/index-service.ts`）**:
1. 6 行目の `DEBOUNCE_MS` を消す。52 行目のコメントを「変化したパスの一覧を、設定 refreshDelayMs（既定 150ms）の待ちのあとにまとめて知らせる」に直す。
2. 型: `type Pending = 'update' | 'remove' | { text: string }`。`pending` を `new Map<string, Pending>()` にする。エディタから入れた文字の控え `private readonly fromEditor = new Map<string, string>()` と、ワークスペースの見張り `private wsRefs: EventRef[] = []` を足す。
3. `watch()` の最後に足す:
   ```ts
   // エディタの変更（打った文字・カレンダーやガントからの cm.dispatch）は、保存（modify）を待たずに索引へ入れる（TASK-97）
   this.wsRefs.push(
     this.app.workspace.on('editor-change', (editor, info) => {
       const file = info.file
       if (!isMarkdown(file)) return
       this.queue(file.path, { text: editor.getValue() })
     }),
   )
   ```
4. `unwatch()` に `for (const ref of this.wsRefs) this.app.workspace.offref(ref)`・`this.wsRefs = []` を足す。
5. `queue(path, kind: Pending)`: 待ちの表にもうエディタの文字（オブジェクト）があり、新しい `kind` が `'update'` のときは、**表を書き換えない**（エディタの文字の方が新しい）。それ以外（`'remove'`・新しいエディタの文字・初めて）は `pending.set(path, kind)`。タイマーがなければ `setTimeout(() => void this.flush(), this.getSettings().refreshDelayMs)`（待ちの値は毎回読む。設定を変えたら次の待ちから効く）。
6. `flush()` を次の形にする（知らせるのは、索引が本当に変わったパスだけ）:
   ```ts
   const changed: string[] = []
   for (const [path, kind] of batch) {
     if (typeof kind === 'object') {
       // エディタの文字。前に入れた文字と同じなら何もしない
       if (this.fromEditor.get(path) === kind.text) continue
       this.current.setFile(path, kind.text)
       this.fromEditor.set(path, kind.text)
       changed.push(path)
       continue
     }
     const file = this.app.vault.getAbstractFileByPath(path)
     if (kind === 'update' && isMarkdown(file)) {
       const text = await this.app.vault.cachedRead(file)
       // 保存（modify）が、エディタから入れた文字と同じなら、もう索引にある（二重に描き直さない）
       if (this.fromEditor.get(path) === text) continue
       this.current.setFile(path, text)
       this.fromEditor.delete(path)
       changed.push(path)
     } else {
       this.current.removeFile(path)
       this.fromEditor.delete(path)
       changed.push(path)
     }
   }
   if (changed.length > 0) this.notify(changed)
   ```
7. `loadAll()` の最初に `this.fromEditor.clear()` を足す（作り直した索引は Vault の文字で入るため）。
8. doc-21 の 3.3（`onChange` のコメント「200ms にまとめて知らせる」）を「設定 `refreshDelayMs`（既定 150ms）の待ちのあとにまとめて知らせる。Vault の create・modify・delete・rename と、エディタの変更（`editor-change`。保存を待たない）を見張る。保存の文字がエディタから入れた文字と同じなら知らせない」に直す。spec doc-20 の 1.4 の先頭（95 行目「ビューの橋渡し」）の下に 1 行「索引は、エディタの変更を保存を待たずに読み、設定の待ち（`refreshDelayMs`）のあとでビューへ知らせる（2026-11-29 の要望）」を足す。

**データの流れ**:
- 開いているファイルで打つ → Obsidian の `editor-change`（キーごと）→ `queue(path, { text })`（待ちの表で同じパスは最後の文字だけ残る）→ `refreshDelayMs` ミリ秒後に `flush` → `VaultIndex.setFile(path, text)` → `notify([path])` → 各ビューの `refresh()`（カレンダー・ガントは `handle.update` で中身だけ差し替え）。
- その約 2 秒後（推測）、Obsidian の自動保存 → `vault.on('modify')` → `queue(path, 'update')` → `flush` → `cachedRead` の文字がエディタの控えと同じ → 何もしない・知らせない（**二重の描き直しをしない**）。
- エディタで開いていないファイル（カレンダーから `vault.process` で書く・ほかのアプリで書き換える）→ 今までどおり `modify` だけ。

**場合分け**:
- `info.file` が null（保存していない新しいノートなど）・md でない → 何もしない。
- 待ちの間にエディタの文字 → `modify` の順で来た → エディタの文字を残す（`'update'` で上書きしない）。
- 待ちの間にエディタの文字 → `delete`（`'remove'`）→ `'remove'` が勝つ（ファイルを消す）。
- エディタの文字で入れたあと、ほかのアプリで同じファイルを書き換えた → `modify` の文字が控えと違うので `setFile`・知らせる・控えを消す。
- `rename`: 古いパスは `'remove'`（控えも消す）、新しいパスは `'update'`（`cachedRead`）。
- `refreshDelayMs` を 1000 に変えた → 次の `queue` からの待ちが 1000ms（動いている待ちは変えない）。
- 差し込みの中の小さなエディタ（markdownEditor の自前の CodeMirror）は `editor-change` を出さない（推測: Obsidian の Editor ではないため）。差し込み元のファイルは、今までどおり保存（`modify`）のあとに入る（範囲の外）。

**守ること**: `vault.on` の 4 つの見張りと、その動き（作る・消す・名前を変える）を変えない。`onChange` の形（`(paths: string[]) => void`）を変えない。ビュー・`main.ts` は変えない（`onunload` の `unwatch` は既にある）。`npm run build` 以外のほかのリポジトリのビルドを動かさない。

**範囲の外**: 1 分ごとの時刻の更新（TASK-98）。実機での速さの確かめ（TASK-99）。ビューの描き直しの重さの改善。

**計画 AI の仮定**: ①二重の処理は「パスごとにエディタから入れた最後の文字を 1 つだけ控え、保存の文字と比べる」で避ける（Vault 全部の文字を控えない。メモリを増やさない）。②キーごとの `editor.getValue()` は、待ちの表に最後の文字だけを残すので、索引に入れるのは待ちごとに 1 回。③`task-query.ts`（` ```task-query ` の一覧）も、打っている間に待ちごとに描き直されるようになる（今までは保存のあと）。見た目が揺れる不具合が出たら `お知らせ` に書く（この task では直さない）。

**テストの例**（新しい `tests/unit/index-service.test.ts`。`vi.useFakeTimers()`・`await vi.advanceTimersByTimeAsync(<ms>)` で待つ。固定の sleep はしない）:
- 偽の app を作る: `vault` は `on(name, cb)`（`cb` を名前ごとに覚えて `{ name }` を返す）・`offref`・`getMarkdownFiles()`（`[]`）・`cachedRead(f)`（表の文字を返す）・`getAbstractFileByPath(p)`（`Object.assign(new TFile(), { path: p, extension: 'md' })` か null）。`workspace` は `on`・`offref` を同じ形で。`getSettings` は `() => s`（`s = mergeSettings(undefined).settings`）。
- AC1 場面: `watch()` のあと、`editor-change` の cb を `({ getValue: () => '# A\n- [ ] t\n' }, { file: tfile('a.md') })` で呼ぶ → 149ms では `onChange` が呼ばれない → 150ms で 1 回 `['a.md']`、`index.index.doc('a.md')?.text` がその文字。
- AC2 場面: 上のあと、`modify` の cb を `tfile('a.md')` で呼び（`cachedRead` は同じ文字を返す）→ 150ms 進めても `onChange` は 1 回のまま（増えない）。
- 上のあと、`cachedRead` が `'# B\n'` を返すようにして `modify` → 150ms で `onChange` が 2 回目 `['a.md']`、文書が `# B`。
- エディタの文字 → 同じ待ちの中で `modify` → 1 回の `flush` で `cachedRead` が呼ばれない（`vi.fn` の呼ばれた数 0）・文書はエディタの文字。
- エディタの文字 → 同じ待ちの中で `delete` → 文書が null。
- `info.file` が null・`extension: 'txt'` → 何も呼ばれない。
- `s.refreshDelayMs = 1000` にして `editor-change` → 999ms で呼ばれず、1000ms で呼ばれる。
- `unwatch()` のあと、`workspace.offref` が 1 回、`vault.offref` が 4 回呼ばれる。

**読むカード**: governance-005 の T0・T2・T5（失敗したら T6）。

**参照**: plan doc-30 の M48・1 章の 1・2。survey-1129 の質問-401・5.7（M48 反映の速さ）。doc-21 の 3.3。`node_modules/obsidian/obsidian.d.ts` の `'editor-change'`（11098 行目付近）。

**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**難易度**: 実装 4 ／ レビュー 5。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: `editor-change`（md のファイル・文字 `# A\n- [ ] t\n`）のあと、`refreshDelayMs` が 150 のとき 149ms では `onChange` が呼ばれず、150ms で 1 回だけ `['a.md']` で呼ばれ、`index.doc('a.md').text` がその文字（`tests/unit/index-service.test.ts`）
- [x] #2 単体: エディタの文字を入れたあとに同じ文字の `modify` が来ても、`onChange` は増えない（二重の描き直しをしない）。違う文字の `modify` なら 2 回目が呼ばれ、文書がその文字になる
- [x] #3 単体: 同じ待ちの中で「エディタの文字 → modify」の順に来たとき、`cachedRead` は呼ばれず文書はエディタの文字。「エディタの文字 → delete」の順なら文書が null
- [x] #4 単体: `info.file` が null・md でないファイルの `editor-change` では、`onChange` も `setFile` も起きない
- [x] #5 単体: `refreshDelayMs` を 1000 にすると、999ms では呼ばれず 1000ms で呼ばれる（待ちを毎回設定から読む）
- [x] #6 単体: `unwatch()` で `workspace.offref` が 1 回・`vault.offref` が 4 回呼ばれ、そのあとの `editor-change` では何も起きない
- [x] #7 静的: `grep -n "DEBOUNCE_MS\|200ms" src/obsidian/index-service.ts` が 0 件。doc-21 の 3.3 と spec doc-20 の 1.4 に、エディタの変更を保存を待たずに読むこと・`refreshDelayMs` が書いてある
- [x] #8 `npm run check` と `npm run test:unit` が終了コード 0
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 変更: src/obsidian/index-service.ts（DEBOUNCE_MS を消し、Pending 型・pending・fromEditor（パスごとの最後のエディタの文字）・wsRefs・watch に editor-change・unwatch で workspace.offref・queue（待ちはエディタの文字を update で上書きしない・待ちは設定から毎回）・flush（索引が変わったパスだけ知らせる）・loadAll で fromEditor.clear()）。新規 tests/unit/index-service.test.ts（7 件）。doc-21 の 3.3、spec doc-20 の 1.4 に 1 行。
- 静的（AC7）: grep "DEBOUNCE_MS|200ms" が 0 件
- 判断: flush は索引が本当に変わったパスだけ知らせる（同じ文字の保存は知らせない。AC2）。
- 判断（仮定②の訂正）: getValue は editor-change の度に呼ぶ（待ちごとではない）。待ちの表には最後の 1 つだけ残る。大きい md での負荷は TASK-99 で見た。
- 注意（TASK-99 で確かめた）: 打鍵中に保存が来て、保存の文字がエディタの直前の文字と違うと、索引が一瞬保存の文字に戻る可能性がある。実機の確かめでは問題は出ていない（場面 1〜4）。
- テスト: 新 7 件通過。全件の単体: 前 520 通過・1 失敗 → 後 527 通過・1 失敗（build.test.ts は着手時から）。npm run check 0。
- （追記 2026-11-30）AC8: 全件の単体 532/532 通過（終了コード 0）・npm run check 0。build で styles.css が作り直されて build.test も通った。

レビュー-001 合格: 二重の避け方は task どおり（パスごとの fromEditor・modify が同じ文字なら知らせない・違えば更新して控えを消す）。delete・rename（旧パス）で控えを消す。loadAll で控えを空にする。AC1〜6 の単体 7 件を読んで確認。任意: 控えは全 md の文字を保持するので大きな Vault ではメモリが増える（上限を付けるか hash にする案）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
したこと: 索引（IndexService）が、エディタの変更（editor-change）を保存を待たずに読み、設定 refreshDelayMs の待ちのあとでビューへ知らせる。パスごとにエディタの最後の文字を控え、同じ文字の保存（modify）では知らせない（二重にしない）。知らせるのは索引が本当に変わったパスだけ。
確かめ方: 新規の単体 7 件通過（tests/unit/index-service.test.ts）。npm run check 終了コード 0。全件の単体は 527 通過・1 失敗（前 520・1。増えた 7 件は通過。1 失敗は着手時からの build.test.ts）。
基準とテストの対応: AC1〜6 は単体 7 件（場面ごと）、AC7 は grep と doc の文言。
残っていること: AC8 の test:unit の 0 は、build.test.ts（styles.css の古い出力）の既存の失敗のため未達。実機の速さは TASK-99。
<!-- SECTION:FINAL_SUMMARY:END -->

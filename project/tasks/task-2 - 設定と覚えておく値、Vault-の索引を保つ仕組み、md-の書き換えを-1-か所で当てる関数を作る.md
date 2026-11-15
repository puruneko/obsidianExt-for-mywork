---
id: TASK-2
title: 設定と覚えておく値、Vault の索引を保つ仕組み、md の書き換えを 1 か所で当てる関数を作る
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 09:12'
labels:
  - core
  - 'review:approved'
milestone: m-0
dependencies:
  - TASK-1
references:
  - doc-20
  - doc-21
priority: high
type: task
ordinal: 2000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: すべての機能は、Vault 全体の索引（案件・タスク）と、md を書き換える 1 つの入口を使う。書き換えは、開いているファイルならエディタに当てて Ctrl+Z で戻せるようにする（doc-20 の 1.5）。

**今の状態**: TASK-1 で、読み込まれるだけのプラグインがある。

**変える場所**:
- `src/settings/settings.ts`・`src/settings/memory.ts`（新規）：doc-21 の 3.2。`DEFAULT_SETTINGS` の値は doc-20 の 1.2 の表（`parser` は markdownParser の `DEFAULT_SETTINGS` に、表の置き場所・時間の値を入れたもの）。
- `src/obsidian/index-service.ts`（新規）：doc-21 の 3.3。
- `src/obsidian/apply.ts`（新規）：doc-21 の 3.5 の `applyToFile`。開いているエディタは `app.workspace.getLeavesOfType('markdown')` の `view.file.path` で探し、`(view.editor as any).cm`（CodeMirror の `EditorView`）に `dispatch`。
- `src/main.ts`：`loadData` → `mergeSettings` → `IndexService.loadAll` を onload でする。`plugin.index`・`plugin.settings`・`plugin.saveAll()` を持つ。
- テスト（新規）：`tests/unit/settings.test.ts`・`tests/obs-e2e/index.e2e.ts`・`tests/obs-e2e/apply.e2e.ts`。

**範囲の外**: 設定画面（TASK-19）。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-20（spec） の「1.5 md を書き換えるとき」**

- 書き換えは、パーサーの関数が返す `TextChange[]` を当てる（`src/obsidian/apply.ts` の `applyToFile(app, path, changes)`。Obsidian に触れるので `bridge/` ではなく `obsidian/` に置く）。そのファイルがエディタで開いていれば、そのエディタに 1 回の変更として当てる（Ctrl+Z で戻せる）。開いていなければ `vault.process` で当てる。
- 1 つの操作で複数のファイルを変えるとき（優先度の振り直し・しまう）は、ファイルごとに当てる。

**写し：doc-21（構成） の「3.2 settings/settings.ts」**

```ts
import type { ParserSettings, QuickDayPreset, QueryConditions } from 'mywork-md-parser'
import type { TagStyle } from 'mywork-md-editor'
import type { LayoutRulesPatch } from 'mywork-design-tokens'
export interface SavedViewData { name: string; conditions: QueryConditions; builtin: boolean }
export interface MyworkSettings {
  parser: ParserSettings
  weeklyReportFolder: string               // '週報/'
  quickDays: QuickDayPreset[]; dateHintEnabled: boolean; askGoalOnStart: boolean
  shelfOpenLimit: number                   // 10
  templateFolder: string                   // ''
  projectTemplateFile: string              // ''
  tagStyles: TagStyle[]
  layoutRules: LayoutRulesPatch            // {}
  notifications: boolean                   // true
  ics: { mode: 'manual' | 'url'; folder: string; url: string }   // { 'manual', '外部予定/', '' }
  gantt: { writeTarget: 'plan' | 'schedule'; scale: 'day' | 'halfDay' | 'threeHours' | 'hour' }
  dashboard: { sortMode: 'priority' | 'nextMilestone' | 'standard'; views: SavedViewData[]; currentView: string }
  recentShelves: string[]
}
export const DEFAULT_SETTINGS: Readonly<MyworkSettings>
export function mergeSettings(saved: unknown): { settings: MyworkSettings; errors: string[] }
//   保存された値を既定にかぶせる。型の違う項目は既定のまま（errors に入れる）。知らない項目は捨てる
```

プラグインのデータの形：`{ settings: MyworkSettings; remember: Record<string, unknown>; notified: Record<string, string> }`。

**写し：doc-20（spec） の「1.2 設定（`MyworkSettings`。doc-21 の 3.2）」**

| まとまり | 項目 | 既定 | 元の spec |
|---|---|---|---|
| 置き場所 | 案件の棚のフォルダ | `案件/` | 5.1.1 |
| 置き場所 | 案件でないもののファイル | `_その他.md` | 8 章 |
| 置き場所 | 会議フォルダ | `会議/` | B1 の 3 |
| 置き場所 | 週報のフォルダ | `週報/` | 8 章（週報の書き出し） |
| 時間 | 営業時間・昼休み | 9:00〜19:00・12:00〜13:00 | A5 の 8 |
| 時間 | 会社の休み（日付の一覧） | なし | パーサーの spec の 1.5 |
| 時間 | 作業の長さの初期値 | 30 分 | S3 の表 |
| 入力 | すぐ選べる日（6 つまで） | 今日・明日・5 営業日後・10 営業日後 | S3 の 4 |
| 入力 | 日時らしい入力の候補 | ON | S3 の 13 |
| 入力 | 作業中にしたらゴールを聞く | ON | A3 の 6 |
| 状態 | 状態を回す順と組 | まだ → 作業中 → 待ち → 完了 → 後回し → 中止 → 計画中 | A2 |
| 案件 | 棚の開いている案件の目安 | 10 件 | 5.1.1 |
| 案件 | 所属の行に出さない見出し | `タスク` | S1 の 7 |
| テンプレート | テンプレートのフォルダ | なし（空） | A3 の 10 |
| テンプレート | 案件のテンプレートのファイル | なし（空。元の spec の A3 の形を使う） | A3 の 8 |
| 見た目 | タグの見た目（表） | `#MTGメモ`・`#メモ` | C1 |
| 見た目 | 上級：表示の決まり（`LayoutRules` の上書き。たたんで置く） | なし | 6.3 ⑤ |
| 通知 | 通知（リマインド以外） | ON | A2 のリマインドの 1 |
| 外部予定 | 取り込み方（手動／URL） | 手動 | A4 の 3 |
| 外部予定 | ICS のフォルダ | `外部予定/` | A4 の 3 |
| 外部予定 | URL | 空（未実装） | A4 の 4 |

**写し：doc-21（構成） の「3.3 obsidian/index-service.ts」**

```ts
export class IndexService {
  constructor(app: App, getSettings: () => MyworkSettings)
  readonly index: VaultIndex
  async loadAll(): Promise<void>                      // 全部の md を cachedRead して setFile
  onChange(cb: (paths: string[]) => void): () => void // 変化したパスの一覧（200ms にまとめて知らせる）
  // Vault の create・modify・delete・rename を見張り、index を直す（設定の置き場所が変わったら作り直す）
}
```

**写し：doc-21（構成） の「3.5 obsidian/apply.ts・editor-host.ts」**

```ts
export async function applyToFile(app: App, path: string, changes: TextChange[]): Promise<boolean>
//   その path を開いている MarkdownView があれば、その editor の CodeMirror に 1 回の変更として当てる（editor.cm.dispatch）。なければ vault.process
export class ObsidianEditorHost implements EditorHost {
  constructor(plugin: MyworkPlugin)
  getPath(state?: EditorState): string     // state.field(editorInfoField, false)?.file?.path ?? ''
  // getClock：PC の今の時刻（地方時）。markdownParser の Clock の形で返す：{ today: 'YYYY-MM-DD', now: 'YYYY-MM-DDTHH:MM' }（now は日付つき。'HH:MM' だけを入れると、parser は now.slice(11, 16) で時刻を読めず、過ぎた判定が黙って狂う）
  // getSettings：設定から作る（EditorSettings。dateHintPatterns は MyworkSettings にないので DEFAULT_EDITOR_SETTINGS.dateHintPatterns をそのまま使う）・getIndex：IndexService.index
  // readFile／writeFile：Vault の cachedRead／modify・onFileChanged：Vault の modify・openFile：workspace.openLinkText と行へ移る・notify：Notice・remember：プラグインのデータ
}
```

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 2 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `mergeSettings(undefined)` が `DEFAULT_SETTINGS` と同じ値、`mergeSettings({ parser: { projectFolder: 3 } })` が既定の `案件/` と errors 1 件、`mergeSettings({ foo: 1 })` が既定と errors 0 件を返す（単体 `tests/unit/settings.test.ts`）
- [x] #2 Obsidian でプラグインを読むと、テスト用の Vault の 4 つの md が索引に入り、`plugin.index.index.projects().length` が 3 になる。テストの中で `案件/新しい棚.md` を中身 `# 新しい案件\n## タスク\n- [ ] 最初のタスク\n` で作ると、1 秒以内に案件が 4 つになり、消すと 3 に戻る（Obsidian 実機 `tests/obs-e2e/index.e2e.ts`。200ms のまとめと Vault の知らせの遅れがあるので、100ms ごとに最大 1 秒まで見る）
- [x] #3 `applyToFile` で、開いていないファイル（`_その他.md`）に `setState` の変更を当てると、ファイルの `[ ]` が `[x]` になる。開いているファイル（`案件/社内システム.md`）に当てると、エディタの文字が変わり、Ctrl+Z 1 回で戻る（Obsidian 実機 `tests/obs-e2e/apply.e2e.ts`）
- [x] #4 設定を変えて保存し、プラグインを読み直すと、変えた値が残っている（Obsidian 実機）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 90 分（開始 17:47）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。見えなかった部分はログを読む（再実行しない）。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、最初のエラー行から原因を 1 行で書いて直す。3 周で止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画
1. markdownParser・markdownEditor・designTokens の公開 API（ParserSettings・DEFAULT_SETTINGS・VaultIndex・TextChange・setState・TagStyle・LayoutRulesPatch）を dist/*.d.ts で確かめる
2. src/settings/settings.ts（DEFAULT_SETTINGS・mergeSettings）と tests/unit/settings.test.ts（AC1）
3. src/settings/memory.ts
4. src/obsidian/index-service.ts と tests/obs-e2e/index.e2e.ts（AC2）
5. src/obsidian/apply.ts と tests/obs-e2e/apply.e2e.ts（AC3）
6. src/main.ts（loadData → mergeSettings → loadAll、plugin.index・settings・saveAll）と保存の確かめ（AC4）
7. 全件 → AC・final-summary
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/settings/settings.ts：MyworkSettings・DEFAULT_SETTINGS（parser は markdownParser の既定。quickDays・tagStyles などは markdownEditor の DEFAULT_EDITOR_SETTINGS の値）・mergeSettings（型違いは既定のまま errors・知らない項目は捨てる・決まった値だけの項目と配列の中身も検証）。
- src/settings/memory.ts：Memory（get/set。変えたら保存を呼ぶ）。src/types.ts：PluginData。
- src/obsidian/index-service.ts：IndexService（loadAll・200ms にまとめる onChange・create/modify/delete/rename の見張り・parser の設定が変わったら作り直す applySettingsChange）。
- src/obsidian/apply.ts：applyToFile（開いていれば editor.cm に 1 回の dispatch、なければ vault.process。無いファイルは false）。
- src/main.ts：loadData → mergeSettings → IndexService.loadAll → watch。plugin.settings・plugin.index・plugin.memory・plugin.saveAll()・plugin.applyToFile()。

## 確かめ方（結果）
- tests/unit/settings.test.ts：8 passed
- Obsidian 実機：index.e2e.ts 2 passing（案件 3 → 作ると 4 → 消すと 3。1 秒以内）／apply.e2e.ts 3 passing（開いていない _その他.md が [x]・開いている 案件/社内システム.md が [x] になり editor.undo() 1 回で元に戻る・無いファイルは false）／settings.e2e.ts 2 passing（設定と memory を保存し、プラグインを入れ直しても残る）
- 全件：npm run test:unit 4 ファイル 28 passed／npm run check 終了コード 0（エラー 0）／npm run build 終了コード 0／npm run test:obs 全件 終了コード 0（smoke 2・index 2・apply 3・settings 2）。テスト用 Vault の 4 つの md は E2E のあとも git の差分なし。

## 基準とテストの対応
- AC1: settings.test.ts ／ AC2: index.e2e.ts ／ AC3: apply.e2e.ts ／ AC4: settings.e2e.ts

## 判断
- IndexService.index は読み取り専用の getter にし、設定の parser が変わったときの作り直しで別の VaultIndex に差し替える（使う側は持ち続けずに plugin.index.index から読む）。
- apply.e2e.ts は、パーサーの parseDocument・setState をテストの側（Node）で動かして TextChange[] を作り、プラグインの applyToFile に渡す。
- Obsidian の Plugin 型が settings を持つので、main.ts は declare settings で型を付けた。

## 残っていること
- applyToFile は、索引（保存済みの文字）から作った TextChange の位置を、開いているエディタにそのまま当てる。エディタに未保存の編集があると位置がずれる恐れがある（保存は Obsidian が約 2 秒ごと）。位置のずれの確認は、状態を変える操作の task（TASK-8 など）で必要なら足す。
- 設定画面（TASK-19）・ObsidianEditorHost（TASK-3）は範囲の外。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-11 18:11・M1）

- 判定: 合格（指摘なし）
- 見たもの: 最終要約まで。`src/settings/settings.ts`・`src/settings/memory.ts`・`src/obsidian/index-service.ts`・`src/obsidian/apply.ts`・`src/main.ts`。`npx vitest run tests/unit/settings.test.ts`（ほかの M1 の単体と一緒に）→ 34 passed。`npm run test:obs -- --spec tests/obs-e2e/apply.e2e.ts` → 3 passing。
- まとめ: AC1〜AC4 を満たす。plan の「レビューで見ること」の Ctrl+Z は、`applyToFile` が開いているファイルに `cm.dispatch` を 1 回だけ当て、apply.e2e.ts がエディタの取り消し 1 回で元に戻ることを確かめている（`editor.undo()` は Ctrl+Z と同じ取り消しの命令）。判断（`index` を getter にする・TextChange をテストの側で作る・`declare settings`）は妥当。未保存の編集で位置がずれる恐れは、お知らせ-001 で TASK-8 以降に送ってあり、範囲の外として受け入れる。コミットの件名は TASK-1 の 001 に書いた。

## コミュニケーション

### お知らせ-001 開いているファイルへの書き換えは、エディタの未保存の編集があると位置がずれる恐れがあります

- 背景: `applyToFile` は、索引（保存済みの文字）から作った変更の位置を、開いているエディタにそのまま当てます。エディタに保存前の編集があるあいだ（Obsidian の保存は約 2 秒ごと）に当てると、位置がずれる恐れがあります。`推測:` 通常の操作では、書き換えの直前に索引が更新されているので起きにくいと考えています。確かめるのは、状態を変える操作の task（TASK-8 など）です。
- 仮定: この task では何も足していません。TASK-8 以降で、ずれが確かめられたら対処を足します。

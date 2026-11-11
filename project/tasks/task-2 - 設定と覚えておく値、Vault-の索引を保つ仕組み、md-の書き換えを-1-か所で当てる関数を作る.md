---
id: TASK-2
title: 設定と覚えておく値、Vault の索引を保つ仕組み、md の書き換えを 1 か所で当てる関数を作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-09 13:11'
labels:
  - 'review:unreviewed'
  - core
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
- [ ] #1 `mergeSettings(undefined)` が `DEFAULT_SETTINGS` と同じ値、`mergeSettings({ parser: { projectFolder: 3 } })` が既定の `案件/` と errors 1 件、`mergeSettings({ foo: 1 })` が既定と errors 0 件を返す（単体 `tests/unit/settings.test.ts`）
- [ ] #2 Obsidian でプラグインを読むと、テスト用の Vault の 4 つの md が索引に入り、`plugin.index.index.projects().length` が 3 になる。テストの中で `案件/新しい棚.md` を中身 `# 新しい案件\n## タスク\n- [ ] 最初のタスク\n` で作ると、1 秒以内に案件が 4 つになり、消すと 3 に戻る（Obsidian 実機 `tests/obs-e2e/index.e2e.ts`。200ms のまとめと Vault の知らせの遅れがあるので、100ms ごとに最大 1 秒まで見る）
- [ ] #3 `applyToFile` で、開いていないファイル（`_その他.md`）に `setState` の変更を当てると、ファイルの `[ ]` が `[x]` になる。開いているファイル（`案件/社内システム.md`）に当てると、エディタの文字が変わり、Ctrl+Z 1 回で戻る（Obsidian 実機 `tests/obs-e2e/apply.e2e.ts`）
- [ ] #4 設定を変えて保存し、プラグインを読み直すと、変えた値が残っている（Obsidian 実機）
<!-- AC:END -->

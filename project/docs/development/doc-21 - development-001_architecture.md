---
id: doc-21
title: development-001_architecture
type: guide
created_date: '2026-11-09 12:22'
updated_date: '2026-11-09 13:12'
tags:
  - development
  - 'development:active'
---
# obsidianExt の構成とつなぎ方（開発の手引き）

- メタ情報: 状態 active ／ 版 1（2026-11-09）／ 仕様は doc-20 ／ 計画は doc-22

## 1. 方針

- **Obsidian に触れる部分を薄くする**。Obsidian の API を呼ぶのは `src/obsidian/`（プラグインの入口・ビュー・コマンド・設定画面・Vault）だけ。変換・判断は `src/bridge/`・`src/features/` の純粋な関数にして、単体テスト（vitest）で確かめる。Obsidian の中の動きは、Obsidian 実機の E2E（WebdriverIO と `wdio-obsidian-service`）で確かめる。
- **md を独自に解析しない**（markdownParser）。**エディタの部品・ビューの中身を作らない**（markdownEditor・各ビュー）。ここは「つなぐ」だけ。
- **書き換えは 1 か所**（`src/obsidian/apply.ts` の `applyToFile`。doc-20 の 1.5）。
- Obsidian の中の CodeMirror 6 を使う：esbuild で `@codemirror/*`・`@lezer/*`・`obsidian`・`electron` を external にする（Obsidian が持っているものを使う）。`svelte` はバンドルに入れる（1 つだけ）。

## 2. パッケージとフォルダ

- `package.json`：`name: 'mywork-obsidian-ext'`・`private: true`・`scripts`（`build: node esbuild.config.mjs production && node scripts/build-styles.mjs`・`dev: node esbuild.config.mjs`・`check: tsc --noEmit -p tsconfig.json && svelte-check --tsconfig ./tsconfig.json`・`test:unit: vitest run`・`test:obs: npm run build && wdio run wdio.conf.mts`）・`dependencies`（`mywork-design-tokens`・`mywork-md-parser`・`mywork-md-editor`・`svelte-calendar-lib`・`svelte-gantt-lib`・`svelte-kanban-lib`・`svelte-dashboard-lib` を `file:../<リポジトリ>`・`svelte`）・`devDependencies`（`obsidian`・`@codemirror/state`・`@codemirror/view`・`esbuild`・`esbuild-svelte`・`typescript`・`svelte-check`・`vitest`・`jsdom`・`@types/node`・`@wdio/cli`・`@wdio/local-runner`・`@wdio/mocha-framework`・`wdio-obsidian-service`・`wdio-obsidian-reporter`・`builtin-modules`）。版は `~/workspace/for-mywork/markdownEditor-for-mywork/legacy/package.json.old`（markdownEditor の M1 で作られる）にあるものと同じ版にする。
- `esbuild.config.mjs`：`legacy/esbuild.config.mjs`（markdownEditor の M1 の後の場所）を元にする。入口 `src/main.ts`・出口 `main.js`・`format: 'cjs'`・`external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*', ...builtinModules]`・`plugins: [esbuildSvelte({ compilerOptions: { css: 'injected' } })]`。
  - 2026-11-11 に足した（TASK-24）：`svelte`・`svelte/*`・`mywork-design-tokens`・`mywork-md-parser` を、このリポジトリの `node_modules` から解決させる解決のプラグイン（`dedupe`）を足す。`file:` の依存の先は、それぞれのリポジトリの `node_modules/svelte` を持っているので、そのままだと Svelte が 5 つ入り、ビューが mount できない。`svelte` の版は、5 つのライブラリと同じ `5.57.3` に固定する（`^` を付けない）。`metafile` を `.build/meta.json` に書き、単体テストで Svelte が 1 つだけ入っていることを確かめる。
  - ビューに渡す props は、各ライブラリが公開している `CalendarProps`・`GanttProps`・`KanbanProps`・`DashboardProps` で型を付ける（`satisfies`）。ビューの部品そのものには props の型がつかない（dist に部品の `.d.ts` がない）ため、付けないと間違った props でも `npm run check` が通る。
- `scripts/build-styles.mjs`：`styles.css` を作る（designTokens の `tokens.css` ＋ markdownEditor の `styles.css` ＋ 4 つのビューの `styles.css` ＋ `src/styles.css` をこの順につなぐ）。
- `wdio.conf.mts`：`legacy/wdio.conf.mts`（markdownEditor）を元にする。`specs: ['./tests/obs-e2e/**/*.e2e.ts']`・`plugins: [path.resolve(__dirname, '.')]`・`vault: path.resolve(__dirname, 'tests/obs-e2e/vault')`・`cacheDir: '.obsidian-cache'`（2026-11-11 に変えた：TASK-24 で `path.resolve(__dirname, '../markdownEditor-for-mywork/.obsidian-cache')` にする。Obsidian の本体はもうそこにある）。

```text
src/
├── main.ts                    プラグインの入口（onload：設定 → 索引 → エディタ → ビュー → コマンド → ステータスバー → 通知 → ICS）
├── styles.css                 このリポジトリの部品（設定画面・小さな画面）の CSS（色は --mw- の変数だけ）
├── settings/
│   ├── settings.ts            3.2 MyworkSettings・DEFAULT_SETTINGS・mergeSettings（純粋）
│   └── memory.ts              覚えておく値（get/set。プラグインのデータの remember の下）
├── bridge/                    純粋な関数（Obsidian に触れない。単体テスト）
│   ├── calendar.ts            3.4
│   ├── gantt.ts               3.4
│   ├── kanban.ts              3.4
│   ├── dashboard.ts           3.4
│   ├── clip.ts                3.4 カレンダーの右クリックでコピーする文字・貼ったときの判定
│   └── time.ts                TimeValue と各ビューの時間の形の変換
├── features/                  純粋な関数（単体テスト）
│   ├── reminders.ts           知らせる対象を選ぶ
│   ├── meeting.ts             会議メモの文字・@EVENT の ID
│   ├── templates.ts           プリセットとテンプレートの文字
│   ├── shelf.ts               しまう・自分のファイルにする・分ける の変更の組み立て
│   ├── include-rename.ts      名前の変更に追従する変更の組み立て
│   └── statusbar.ts           ステータスバーの文字
├── ics/                       3.6 ICS（純粋な関数だけ）
│   ├── parse.ts  timezones.ts  expand.ts  index.ts
├── obsidian/                  Obsidian の API に触れる部分
│   ├── index-service.ts       3.3 VaultIndex を Vault の変化に合わせて保つ
│   ├── apply.ts               3.5 applyToFile
│   ├── editor-host.ts         3.5 ObsidianEditorHost
│   ├── commands.ts            コマンド・キー・右クリック
│   ├── views/                 CalendarView.ts・GanttView.ts・KanbanView.ts・DashboardView.ts（ItemView に Svelte の部品を、開いたとき 1 回だけ作る。`createInShadow` で `createGantt` などを呼び、md の変更・操作のたびに `refresh()` → `handle.update(props)` で中身だけを差し替える。作り直さない。TASK-47）
│   ├── modals/                新しい案件（入れる案件ファイルを選ぶ）・案件ジャンプ・書き留める・書き方をそろえる・日を選ぶ・確かめ
│   ├── setting-tab.ts         設定画面
│   ├── statusbar.ts  notifier.ts  ics-import.ts  task-query.ts  meeting.ts  shelf-ops.ts  paste.ts
│   ├── now-tick.ts            現在時刻の線を 1 分ごとに動かす（NOW_TICK_MS = 60 秒。分の境目＋0.5 秒にそろえる。TASK-98）
└── types.ts
tests/
├── unit/                      bridge・features・ics・settings の単体テスト
└── obs-e2e/
    ├── vault/                 テスト用の Vault（3.7）
    ├── helpers/               Obsidian を操作する関数（legacy/tests/obs-e2e/helpers を元に作る）
    └── *.e2e.ts
```

## 3. 型と関数

### 3.1 types.ts

```ts
export interface TaskId { path: string; line: number; title: string }   // 行が動いても探し直せるように題も持つ
export function taskKey(t: TaskId): string                              // `${path}#${line}`
```

### 3.2 settings/settings.ts

```ts
import type { ParserSettings, QuickDayPreset, QueryConditions } from 'mywork-md-parser'
import type { TagStyle } from 'mywork-md-editor'
import type { LayoutRulesPatch } from 'mywork-design-tokens'
export interface SavedViewData { name: string; conditions: QueryConditions; builtin: boolean }
export interface MyworkSettings {
  parser: ParserSettings
  // 案件・会議・週報のフォルダは設定にしない（M14）。作るときに選び、plugin.memory の folder.project・folder.meeting・folder.weekly に覚える
  quickDays: QuickDayPreset[]; askGoalOnStart: boolean
  shelfOpenLimit: number                   // 10
  templateFolder: string                   // ''
  projectTemplateFile: string              // ''
  tagStyles: TagStyle[]
  layoutRules: LayoutRulesPatch            // {}
  notifications: boolean                   // true
  ics: { mode: 'manual' | 'url'; folder: string; url: string }   // { 'manual', '外部予定/', '' }
  gantt: { writeTarget: 'plan' | 'schedule'; scale: 'day' | 'halfDay' | 'threeHours' | 'hour'; look: { rowPx?: number; fontPx?: number; indentPx?: number } }   // look は {}（M16 の TASK-58。範囲 20〜40・10〜16・8〜32 の数だけ残す）
  calendar: { showWeekend: boolean; showLineTime: boolean }        // { true, false }（M16 の TASK-59）
  dashboard: { sortMode: 'priority' | 'nextMilestone' | 'standard'; views: SavedViewData[]; currentView: string; groupByFolder: boolean }   // groupByFolder は false（M16 の TASK-60）
  recentShelves: string[]
}
export const DEFAULT_SETTINGS: Readonly<MyworkSettings>
export function mergeSettings(saved: unknown): { settings: MyworkSettings; errors: string[] }
//   保存された値を既定にかぶせる。型の違う項目は既定のまま（errors に入れる）。知らない項目は捨てる
```

**設定の値は `plugin.settings` の 1 か所だけが持つ**（M16）。ガントの「表示」の小窓・カレンダーの「設定」の小窓や「土日」ボタン・ダッシュボードの「見え方」と、Obsidian の設定ページは、同じ値を読み書きする（小窓のための写しを作らない）。小窓で変えたら `settings` を書き換えて保存し、`refresh()` で描き直す。設定ページは開いたときに `settings` から描く。カレンダーの小窓の 5 行と、小窓の値を設定に入れる変換は `src/bridge/calendar-settings.ts`（`calendarSettingItems`・`applyCalendarSetting`）。

プラグインのデータの形：`{ settings: MyworkSettings; remember: Record<string, unknown>; notified: Record<string, string> }`。

### 3.3 obsidian/index-service.ts

```ts
export class IndexService {
  constructor(app: App, getSettings: () => MyworkSettings)
  readonly index: VaultIndex
  async loadAll(): Promise<void>                      // 全部の md を cachedRead して setFile
  onChange(cb: (paths: string[]) => void): () => void // 変化したパスの一覧（設定 refreshDelayMs・既定 150ms の待ちのあとにまとめて知らせる。索引が本当に変わったパスだけ）
  // Vault の create・modify・delete・rename を見張り、index を直す（設定の置き場所が変わったら作り直す）
  // エディタの変更（editor-change）も見張り、保存（modify）を待たずに索引へ入れる。保存の文字がエディタの直前の文字と同じなら、二重にしない（TASK-97）
}
```

### 3.4 bridge/*.ts（純粋）

```ts
// calendar.ts
export function toCalendarItems(index: VaultIndex, range: { from: string; to: string }, clock: Clock, ics: IcsEvent[], settings: MyworkSettings): CalendarItem[]
export function calendarMoveToChanges(index: VaultIndex, id: string, to: MoveTarget): { path: string; changes: TextChange[] } | null
// calendar-settings.ts（M16 の TASK-59。小窓の 5 行：営業時間・昼休み・線の予定に時刻を出す・今日やるに出す行の数・月の表示の 1 日に出す行の数）
export function calendarSettingItems(s: MyworkSettings): CalendarSettingItem[]
export function applyCalendarSetting(s: MyworkSettings, key: string, value: unknown): void   // 知らない key・型の違う値・範囲の外は何もしない
// （toCalendarItems は md の予定に headingDepth＝属す見出しのレベルを入れる。見出しなし・ICS は入れない）
// gantt.ts（どのモードでも、案件ごとにいちばん上に isProject の行。plan は案件の @想定期間。中の行は深さ 1 から）
export function toGanttRows(index: VaultIndex, mode: { type: 'project'; project: ProjectNode } | { type: 'shelf'; path: string }, clock: Clock): GanttRow[]
export function ganttSpanToChanges(index: VaultIndex, id: string, target: 'plan' | 'schedule', span: GanttSpan): { path: string; changes: TextChange[] } | null
// kanban.ts
export function toKanbanCards(index: VaultIndex, clock: Clock): KanbanCard[]
// dashboard.ts（M16 の TASK-60：案件の VM に location・folder、nextMilestone.text は言葉つき）
export function nextMilestoneText(date: string, today: string): string   // 次の区切り 11/20 ・ あと 4 日／あした／今日／3 日超過
export function folderOf(path: string): string                            // 最後の '/' より前。Vault の直下は ''
export function orderByFolder<T extends { folder?: string }>(projects: readonly T[]): T[]   // フォルダの名前の順（'' が最初）。同じフォルダの中は元の順
export function toBoardVM(index: VaultIndex, clock: Clock, settings: MyworkSettings): BoardVM
export function toNowVM(index: VaultIndex, clock: Clock): NowVM
export function toMyViewVM(index: VaultIndex, clock: Clock, settings: MyworkSettings, current: string, conditions: QueryConditions): MyViewVM
export function toWeeklyVM(index: VaultIndex, clock: Clock): WeeklyVM
export function conditionsFromVM(c: ConditionVM[]): QueryConditions
// clip.ts
export type ClipKind = 'time' | 'work' | 'meeting' | 'block' | 'remind' | 'quick'
export function clipText(kind: ClipKind, slot: { date: string; start: string; end: string }): string   // doc-20 の 1.6 の表
export function quickSlotLines(slot: { date: string; start: string; end: string }): string[]   // 小タスク枠の 2 行（題は「小タスク枠」。M14 の TASK-54 が使う）
export function pasteAdjust(pasted: string, lastClip: string | null, lineIndent: string): { text: string; cursorOffset: number } | null
// scope-apply.ts（M14 の TASK-53。「対象」の範囲を、各ビューの結果へ当てる。vault のときは呼ばない）
export function narrowCalendarItems(items: CalendarItem[], index: VaultIndex, scope: Scope | null, clock: Clock, alwaysPaths: string[]): CalendarItem[]
export function narrowKanbanCards(cards: KanbanCard[], index: VaultIndex, scope: Scope | null, clock: Clock): KanbanCard[]
export function narrowBoardVM / narrowNowVM / narrowMyViewVM / narrowWeeklyVM(vm, index: VaultIndex, scope: Scope | null, clock: Clock)
// calendar-file.ts（M14 の TASK-54。_calendar.md への書き足し）
export function addToCalendarFile(text: string | null, month: string /* 'YYYY-MM' */, lines: string[]): string
// time.ts
export function toCalTime(v: TimeValue, role: CalRole): CalTime
export function fromMoveTarget(t: MoveTarget): TimeValue
export function toGanttSpan(v: TimeValue): GanttSpan
export function fromGanttSpan(s: GanttSpan): TimeValue
```

- id の決め方：`CalendarItem.id`・`GanttRow.id`・`KanbanCard.id`・`TaskVM.id` は `taskKey`（`<path>#<line>`）。期限の予定（`deadline`・`deadlineChip`）は `<path>#<line>#due`。繰り返しの回は `<path>#<line>#<日付>`。会議メモの見出し 1 の予定は、見出しの行の番号で `<path>#<line>`。ICS の予定は `ics:<UID>#<始まり>`。`line` はいつも 0 始まり。
- 書き換えるときは、id のパスと行で項目を探し、その行の題が `TaskId.title` と違えば（行がずれた）、同じファイルの中で同じ題のタスクを探し直す（なければ「タスクが見つかりませんでした」を出して何もしない）。

### 3.4.1 features/*.ts（純粋。どれも Obsidian に触れない）

```ts
// scope.ts（M14 の TASK-52・53。「対象」の覚え方。doc-20 の 1.4）
export type SavedScope = { type: 'vault' } | { type: 'folder'; path: string } | { type: 'query'; name: string } | { type: 'file' } | { type: 'project' }
export function defaultScope(view: ViewName): SavedScope; export function parseSavedScope(v: unknown, view: ViewName): SavedScope
export function resolveScope(saved: SavedScope, ctx: ScopeContext): Scope | null   // parser の Scope にする
export function scopeKeys(index: VaultIndex, scope: Scope | null, clock: Clock, alwaysPaths: string[]): { tasks: Set<string>; projects: Set<string>; paths: Set<string> | null }
// folders.ts（M14 の TASK-51。作るときに選ぶフォルダ。鍵 folder.project・folder.meeting・folder.weekly）
// statusbar.ts
export function statusText(index: VaultIndex, clock: Clock): { main: string; reminders: number }   // main '超過 1 ・ 今日 1'
// reminders.ts（TASK-9 の説明に決まり）
export interface DueReminder { id: string; title: string; at: string }
export function dueReminders(index: VaultIndex, clock: Clock, notified: Record<string, string>): DueReminder[]
export function markNotified(notified: Record<string, string>, list: DueReminder[]): Record<string, string>
export function pruneNotified(notified: Record<string, string>, today: string): Record<string, string>
// templates.ts
export function projectTemplate(name: string, templateText?: string): string
export const PRESETS: readonly { name: '案件' | '区切り' | '依頼' | 'リマインド' | '会議の見出し'; text: string }[]
// shelf.ts
export function planArchive(index: VaultIndex, p: ProjectNode, settings: ParserSettings): { removeFrom: { path: string; changes: TextChange[] }; appendTo: { path: string; text: string }; links: { path: string; changes: TextChange[] }[] }
export function planSplitOut(index: VaultIndex, p: ProjectNode, settings: ParserSettings): { removeFrom: { path: string; changes: TextChange[] }; newFile: { path: string; text: string } }
// meeting.ts
export function meetingNoteText(o: { title: string; schedule: string; people: string[]; event: string | null; projectLink: string | null }): string
export function newEventId(now: string, rand: () => number): string
export function meetingFileName(date: string, title: string, exists: (p: string) => boolean, folder: string): string
// jump.ts
export function searchProjects(rows: BoardRow[], query: string): BoardRow[]
// include-rename.ts
export function planIncludeRename(index: VaultIndex, from: string, to: string): { path: string; changes: TextChange[] }[]
```

### 3.5 obsidian/apply.ts・editor-host.ts

```ts
export async function applyToFile(app: App, path: string, changes: TextChange[]): Promise<boolean>
//   その path を開いている MarkdownView があれば、その editor の CodeMirror に 1 回の変更として当てる（editor.cm.dispatch）。なければ vault.process
export class ObsidianEditorHost implements EditorHost {
  constructor(plugin: MyworkPlugin)
  getPath(state?: EditorState): string     // state.field(editorInfoField, false)?.file?.path ?? ''
  readSourceMode(state: EditorState): boolean  // 部品が取引のたびに呼ぶ。持ち主（editorInfoField）が MarkdownView でなければ false（差し込みの小さなエディタ）。そうでなければ !(state.field(editorLivePreviewField, false) ?? true)。Obsidian の公開の値を読むので、押し込み（setSourceMode）は使わない（TASK-65）
  isSourceMode(state?: EditorState): boolean  // readSourceMode を返す（readSourceMode のない部品の読み方）。state がなければ false
  // getClock：PC の今の時刻（地方時）。markdownParser の Clock の形で返す：{ today: 'YYYY-MM-DD', now: 'YYYY-MM-DDTHH:MM' }（now は日付つき。'HH:MM' だけを入れると、parser は now.slice(11, 16) で時刻を読めず、過ぎた判定が黙って狂う）
  // getSettings：設定から作る（EditorSettings。dateHintEnabled・dateHintPatterns は MyworkSettings にない（M22 で消した。部品の型に残るが使われない）ので DEFAULT_EDITOR_SETTINGS の値をそのまま使う）・getIndex：IndexService.index
  // readFile／writeFile：Vault の cachedRead／modify・onFileChanged：Vault の modify・openFile：workspace.openLinkText と行へ移る・notify：Notice・remember：プラグインのデータ
}
// 時刻の形（2026-11-11 に足した）：Clock は上のとおり日付つき。ビューの props の now は時刻だけ（CalendarProps・GanttProps の now は 'HH:MM'。clock.now.slice(11, 16) を渡す）。today はどれも 'YYYY-MM-DD'。
```

#### 埋め込みエディタでのコマンドの作用先（2026-12-09。M94・M96。`obsidian/embedded-editor.ts`・`embedded-commands.ts`）

- 原因：Obsidian のエディタのコマンド（`editor:toggle-checklist-status` ＝ 既定の Ctrl+L など）は `workspace.activeEditor`（外のメモの葉）に作用する。差し込みの中は Obsidian の埋め込みエディタで、`guardActiveEditor`（M94）が埋め込みに `activeEditor` を取らせないので、中にフォーカスがあっても外が相手になっていた。
- 採った案：`app.commands.executeCommand` を差し替える（`installEmbeddedCommandRouter`）。押された時点の `document.activeElement` が埋め込みの中なら、`editorCheckCallback`／`editorCallback` を中の Editor と editMode で呼ぶ（`createEmbeddedEditor` が `rememberEmbeddedTarget` で相手を覚える）。`mywork:` のコマンド（すでに `commandTarget` で中を相手にする）・エディタのコマンドでないもの・外のフォーカスは元のまま。中で使えない（`checking` が false の）コマンドは外へ回さない。
- 採らなかった案 A：中にフォーカスがあるあいだ `activeEditor` を中にする（ガントを外す）。コマンドは中に効くが、`getActiveFile()` が差し込み元のファイルになり、コマンド・ジャンプ・保存が元のファイルへ向く（M94 でガードを入れた理由）。
- 既知の制限：(1) 自前の中のエディタ（埋め込みでないフォールバック）には効かない（Obsidian のコマンドを受けない作り。キーは `nestedKeymap`）。(2) コマンドパレット（Ctrl+P）から選んだときはフォーカスが入力欄なので外が相手（ホットキーだけが対象）。

#### ファイル名の案件（2026-12-09。parser M97・M99。`features/project-owner.ts`・`bridge/dashboard.ts`・`bridge/gantt.ts`）

- 仕組み：parser の `ProjectNode` は `heading: number | null`・`file: boolean`。H1 のないファイルは、ファイル名が案件（`file` true・`heading` null・`line` 0）。見出し・メタ行の引きは `projectHead(doc, p)`、書き込みの持ち主は `projectOwnerOf(p)`（`{ file: true }` か `{ heading }`）。
- 橋渡し：ダッシュボードの案件のプロパティの表・ガントの想定期間は `projectHead`。ガントの境目は `p.file` で分ける（ファイル名の案件は 0 行目から中身）。緊急度の書き込みは `projectOwnerOf`。
- 断りの出る操作：移す・分ける（`planMove`・`planSplitOut` は throw。メニュー・一覧には出さない）・区切りを足す（`milestoneHeadingOf` が断りの文を返し、書かない）。閉じる・自分のファイルにするは出さない。
- 対象外：ピックアップのドラッグ（先頭のメタ行は持ち主なし）。writeGoal はパネルを開かず 0 行目へ移るだけ。
- fixture（`tests/obs-e2e/vault`）では、案件/社内システム.md の H1 より前（社内システム）と 無題.md（無題）が案件に加わる。

### 3.6 ics/（純粋）

```ts
export interface IcsEvent { uid: string; title: string; start: string; end: string | null; allDay: boolean; location: string; attendees: string[]; sourceFile: string; sourceTime: number }
//   start・end は 'YYYY-MM-DDTHH:MM'（PC のタイムゾーンの時刻）か、終日なら 'YYYY-MM-DD'（end は含む日）
export interface IcsProblem { title: string; reason: string }
export function parseIcs(text: string, opts: { localZone: string; range: { from: string; to: string }; sourceFile: string; sourceTime: number }): { events: IcsEvent[]; problems: IcsProblem[] }
export function mergeIcs(results: { events: IcsEvent[] }[]): IcsEvent[]   // 同じ uid＋start は sourceTime の新しい方
export const WINDOWS_TO_IANA: Readonly<Record<string, string>>
```

`WINDOWS_TO_IANA`（少なくともこれだけ）：Tokyo Standard Time → Asia/Tokyo／UTC → UTC／GMT Standard Time → Europe/London／W. Europe Standard Time → Europe/Berlin／Romance Standard Time → Europe/Paris／Central Europe Standard Time → Europe/Budapest／Eastern Standard Time → America/New_York／Central Standard Time → America/Chicago／Mountain Standard Time → America/Denver／Pacific Standard Time → America/Los_Angeles／China Standard Time → Asia/Shanghai／Taipei Standard Time → Asia/Taipei／Korea Standard Time → Asia/Seoul／Singapore Standard Time → Asia/Singapore／SE Asia Standard Time → Asia/Bangkok／India Standard Time → Asia/Kolkata／AUS Eastern Standard Time → Australia/Sydney。

- 繰り返し（RRULE）の展開は、markdownParser の `parseRRule`・`expandOccurrences` を使う。渡す前に `normalizeRRule(rrule, localZone)`（`expand.ts`）で、`UNTIL` の日時の形（`YYYYMMDDTHHMMSSZ`）を `localZone` の日付（`YYYYMMDD`）にし、`WKST` を取り除く（parser は `UNTIL=YYYYMMDD` だけを読み、知らない項目で null を返すため）。EXDATE の日時は除き、RECURRENCE-ID のある VEVENT は、その回を置き換える。STATUS:CANCELLED は出さない（problems にも入れない）。
- タイムゾーンの変換は `Intl.DateTimeFormat` だけを使う（ライブラリを足さない）。

### 3.7 テスト用の Vault（tests/obs-e2e/vault/）

- `案件/社内システム.md`・`_その他.md`・`会議/2026-11-12 仕様すり合わせ.md`・`無題.md`：markdownParser の `tests/fixtures/` の 4 つと同じ文字。
- `外部予定/sample.ics`：手で作った ICS（Outlook の形。`X-WR-TIMEZONE`・`VTIMEZONE` の `TZID:Tokyo Standard Time`・繰り返し 1 つ・EXDATE・RECURRENCE-ID・CANCELLED を 1 つずつ含む。M8 の task で作る）。
- `.obsidian/` は wdio-obsidian-service が作る（git に入れない）。

## 4. テストの決まり

- 単体（`tests/unit/`）：bridge・features・ics・settings を、markdownParser の fixture と同じ md で確かめる。日付は 2026-11-10 10:40 に固定。
- Obsidian 実機（`tests/obs-e2e/`）：プラグインが読み込まれる・コマンドが動く・md が書き換わる・ビューが開く、を確かめる。見た目の細かいところは、各ライブラリの E2E が受け持つ（ここでは「出ている」「md が変わった」まで）。1 つのファイルは 3 件前後の `it` まで（governance-103 の 14 章）。

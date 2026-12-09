---
id: TASK-145
title: ビルドのたびに manifest.json の description の末尾にビルド日時を入れる
status: Done
assignee: []
created_date: '2026-12-09 04:20'
updated_date: '2026-12-09 14:07'
labels:
  - 'implementationDifficulty:2'
  - 'reviewDifficulty:3'
  - obsidianExt
  - build
  - 'model:haiku-medium'
  - 'review:approved'
milestone: m-48
dependencies: []
references:
  - doc-35
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261209/改修プランレポート_20261209.html
  - ~/workspace/for-mywork/__workspace/project/docs/specs/20261209/要望.txt
  - manifest.json
  - package.json
  - scripts/build-styles.mjs
  - tests/unit/build.test.ts
priority: high
ordinal: 145000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの要望（2026-12-09）「obsidianExt のビルドの際に、マニフェストの説明文にビルドの日時を入れるようにして。バージョン番号に入れるのでも可」。どのビルドが Obsidian に入っているかを、設定 → コミュニティプラグインの説明の行で分かるようにする。**推奨は説明文（`description`）**（仮定-X-M1）: `manifest.json` の `version` は Obsidian が更新の判定に使う（BRAT などが `version` と GitHub のリリースを比べる）ので、ビルドごとに変えない。`description` は表示だけで、更新の判定に使われない。設計は doc-35 の 1・2 章。

**着手の前に確かめること**:
- `cat manifest.json` が、`"description": "Markdown のタスク・案件・会議を、カレンダー・ガント・かんばん・ダッシュボードで扱う。"`（8 行目付近）・`"version": "0.1.0"`。末尾は改行 1 つ（`tail -c 3 manifest.json | od -c`）。
- `grep -n '"build"' package.json` が `"build": "node esbuild.config.mjs production && node scripts/build-styles.mjs"`（9 行目付近）。`ls scripts` が `build-styles.mjs`・`deploy-obsidian-ext.sh`。
- `git ls-files manifest.json main.js styles.css` が 3 件（出力は git に入っている。**オーナーの `scripts/deploy-obsidian-ext.sh`（未コミット）が `git add main.js styles.css manifest.json` してコミットする**。この task もそのスクリプトは触らない）。
- `grep -n "manifest" tests/unit/build.test.ts` が 9〜10 行（`manifest.json の id が mywork`）。`ls tests/unit/stubs` がある。`grep -n '"include"' -A6 tsconfig.json` が `tests/**/*.ts` を含む（`.mjs` を import するテストには型の宣言が要る。下記）。
- `ps -eo args | awk '/[w]dio run/'` が空（実機 E2E が動いていない）。

**作るもの**:
1. `scripts/stamp-manifest.mjs`（新規。import は `node:fs/promises`・`node:url` だけ）:
   ```js
   import { readFile, writeFile } from 'node:fs/promises'
   import { fileURLToPath, pathToFileURL } from 'node:url'
   import { resolve, dirname } from 'node:path'

   /** description の末尾に付ける印。付け直しのとき消すために、形を 1 つに決める（例: （ビルド 2026-12-09 15:30）） */
   export const BUILD_SUFFIX_RE = /\s*（ビルド \d{4}-\d{2}-\d{2} \d{2}:\d{2}）$/
   /** 日時を 'YYYY-MM-DD HH:MM'（実行した計算機の地方時。0 埋め）にする */
   export function formatBuildTime(date) {
     const p = (n) => String(n).padStart(2, '0')
     return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}`
   }
   /** 説明文の末尾の印を（あれば）消してから、今の印を付ける。何回やっても印は 1 つ */
   export function stampDescription(description, date) {
     const base = description.replace(BUILD_SUFFIX_RE, '')
     return `${base}（ビルド ${formatBuildTime(date)}）`
   }
   // 直接動かしたときだけ、manifest.json を書き換える（import されたときは何もしない）
   if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
     const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
     const file = resolve(root, 'manifest.json')
     const manifest = JSON.parse(await readFile(file, 'utf8'))
     const at = process.env.MYWORK_BUILD_TIME ? new Date(process.env.MYWORK_BUILD_TIME) : new Date()
     manifest.description = stampDescription(manifest.description, at)
     await writeFile(file, JSON.stringify(manifest, null, 2) + '\n')
     console.log(`manifest.json の description にビルド日時を入れました: ${manifest.description}`)
   }
   ```
   （`version`・`id`・ほかのキーと順は変えない。`JSON.stringify(…, null, 2)` は今の整形と同じ 2 スペース。`MYWORK_BUILD_TIME` は確かめ用に日時を決める環境変数で、ふだんは使わない。）
2. `scripts/stamp-manifest.d.mts`（新規。型の宣言）: `export declare const BUILD_SUFFIX_RE: RegExp` / `export declare function formatBuildTime(date: Date): string` / `export declare function stampDescription(description: string, date: Date): string`。
3. `package.json` の `build`: 前 `"build": "node esbuild.config.mjs production && node scripts/build-styles.mjs"` → 後 `"build": "node esbuild.config.mjs production && node scripts/build-styles.mjs && node scripts/stamp-manifest.mjs"`（最後に付ける。ビルドが失敗したら印は付かない）。`dev`（`node esbuild.config.mjs`）・`test:obs`（`npm run build && wdio run …`）は変えない（`test:obs` はビルドを通るので印が付く）。
4. `tests/unit/stamp-manifest.test.ts`（新規。`import { describe, it, expect } from 'vitest'` と `import { BUILD_SUFFIX_RE, formatBuildTime, stampDescription } from '../../scripts/stamp-manifest.mjs'`）:
   - `formatBuildTime(new Date(2026, 11, 9, 5, 7))` → `'2026-12-09 05:07'`（`new Date(年, 月-1, 日, 時, 分)` は地方時なので、実行環境の時差に依らない）。
   - `stampDescription('説明。', new Date(2026, 11, 9, 15, 30))` → `'説明。（ビルド 2026-12-09 15:30）'`。
   - 付け直し: その結果にもう一度 `stampDescription(…, new Date(2026, 11, 10, 8, 0))` → `'説明。（ビルド 2026-12-10 08:00）'`（印が 1 つ。`(結果.match(/ビルド/g) ?? []).length` が 1）。
   - 説明が空文字 → `'（ビルド 2026-12-09 15:30）'`。末尾に空白のある説明 `'説明。  '` → 印の前の空白は消えない（`'説明。  （ビルド …）'`）。印に似た文字が途中にある `'（ビルド 2026-01-01 00:00）の説明。'` → 末尾でないので消さない（先頭の印は残り、末尾に新しい印）。
   - `BUILD_SUFFIX_RE.test('x（ビルド 2026-12-09 15:30）')` が true・`'x（ビルド 2026-12-09）'` が false。
5. `tests/unit/build.test.ts` の `describe('ビルドの出力…')` に 1 件足す: `it('manifest.json の description の末尾にビルド日時の印が 1 つあり、version は変わっていない', …)`: `read('manifest.json')` を JSON にして、`description` が `BUILD_SUFFIX_RE` に合う・`version` が `package.json` の `version` と同じ `0.1.0`（`manifest.version` が `/^\d+\.\d+\.\d+$/`）。
6. 実機（`tests/obs-e2e/manifest.e2e.ts` を新規。見本の import は `import { browser, expect } from '@wdio/globals'`）: `it('設定のプラグイン一覧に出る manifest の description の末尾に、24 時間以内のビルド日時がある', …)`: `browser.execute(() => (window as any).app.plugins.manifests['mywork'].description)` が `/（ビルド (\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})）$/` に合い、その日時（`new Date(y, m-1, d, h, mi)`）が `Date.now()` の 24 時間以内。`browser.execute` の中ではなく、取った文字列をテスト側で解析する。

**データの流れ**: `npm run build` → esbuild（main.js）→ build-styles（styles.css）→ `node scripts/stamp-manifest.mjs` が `manifest.json` を読み、`description` の末尾の印を消して今の地方時の印を付け、書き戻す → Obsidian はプラグインのフォルダの `manifest.json` を読み、説明に印が出る。`version` は変えない。

**場合分け**: 印が付いていない（初回）・付いている（付け直し。1 つのまま）・ビルドを同じ分に 2 回（同じ文字。差分が出ない）・`MYWORK_BUILD_TIME` が不正な文字（`new Date('x')` が Invalid Date → `formatBuildTime` が `NaN` を含む。**この場合は書かずに止める**: `isNaN(at.getTime())` なら `console.error` して `process.exit(1)`）。`manifest.json` がない・壊れている → 例外のまま終了コード 1（ビルドが失敗として見える）。

**コミットの決まり（足す）**: ビルドすると `manifest.json` が変わる。**`manifest.json` はコミットに入れない**（`main.js`・`styles.css`・`dist/` と同じ。オーナーの `scripts/deploy-obsidian-ext.sh` が入れる）。この task の変更のうち、コミットに入れるのは `scripts/stamp-manifest.mjs`・`scripts/stamp-manifest.d.mts`・`package.json`・`tests/unit/stamp-manifest.test.ts`・`tests/unit/build.test.ts`・`tests/obs-e2e/manifest.e2e.ts` と task の md（名前で `git add`）。`manifest.json` が `git status` に出たら入れない・戻さない（`git checkout` 禁止。オーナーの作業に影響するため。そのままにする）。**AGENTS.md の「入れない」の一覧に `manifest.json` を足すかはレビュー AI が確かめ、足りなければ AGENTS.md ではなく task の実装メモに書く**（AGENTS.md はこの task で直さない）。

**テスト**: `timeout 300 npx vitest run tests/unit/stamp-manifest.test.ts > /tmp/ai-stamp.log 2>&1`（1 件ずつ）→ `build.test.ts`（先に `npm run build` が必要。`timeout 600 npm run build > /tmp/ai-build.log 2>&1`）→ `npm run check`（0 error）→ 実機 `timeout 900 npm run test:obs -- --spec tests/obs-e2e/manifest.e2e.ts > /tmp/ai-obs.log 2>&1`（1 本。動かす前に `ps -eo args | awk '/[w]dio run/'` が空）。

**範囲の外**: `version` の変更・リリースの仕組み・`scripts/deploy-obsidian-ext.sh`（オーナーのもの。触らない）・main.js の中身。

**読むカード**: governance-005 の T0・T2・T4（実機）。**難易度・モデル**: 実装 2 ／ レビュー 3。推奨 実装 Haiku 5.5（medium）／ レビュー Haiku 5.5（high）（Nemotron でも可。コードは本文に書いてある）。理由: 小さなスクリプト 1 つとテスト。判断は仮定-X-M1 で済んでいる。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: stampDescription が説明の末尾に「（ビルド YYYY-MM-DD HH:MM）」を 1 つだけ付け、付け直しでも 1 つのまま（古い印を消す）。formatBuildTime は 0 埋め。空の説明・末尾の空白・途中の似た文字も場合分けどおり
- [x] #2 結合: npm run build の最後に scripts/stamp-manifest.mjs が動き、manifest.json の description の末尾にビルド日時が入る。version・id・ほかのキーと順は変わらない（build.test.ts の新しい 1 件）。MYWORK_BUILD_TIME が不正なら書かず終了コード 1
- [x] #3 実機 E2E: Obsidian の app.plugins.manifests['mywork'].description の末尾が（ビルド YYYY-MM-DD HH:MM）の形で、24 時間以内（tests/obs-e2e/manifest.e2e.ts）
- [x] #4 静的: manifest.json をコミットに入れていない。scripts/deploy-obsidian-ext.sh を触っていない。npm run check が 0 error
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 30 分（開始 18:00）
1. 着手前の確認 → 2. scripts/stamp-manifest.mjs・.d.mts → 3. package.json の build → 4. 単体・build.test → 5. 実機 manifest.e2e.ts
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手前の確認: manifest.json の description・version 0.1.0・末尾の改行 1 つ・build の行・wdio は動いていない（0）。
単体: stamp-manifest.test.ts 7 件・build.test.ts 9 件（新しい 1 件）。MYWORK_BUILD_TIME=x は書かずに終了コード 1。実機 manifest.e2e.ts 1 passing。
- manifest.json はビルドで変わる（description に印）。コミットに入れていない（オーナーの deploy スクリプトの担当）。
- npm run check は 6 件の型エラー（src/bridge/dashboard.ts・gantt.ts・features/shelf.ts ほか）。原因は parser の dist 更新（M97。Project.heading が number | null・file の追加）で、この task のファイルではない（M99 の TASK-155〜157 で直す）。この task のファイルのエラーは 0。AC#4 の「npm run check が 0 error」は、この task の範囲では満たせない（M99 のあとに 0 になる）。
- 仮定: AGENTS.md の「入れない」の一覧への manifest.json の追記は、この task では直さない（レビュー AI が確かめる）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
scripts/stamp-manifest.mjs（印の付け直しは 1 つのまま・不正な日時は終了コード 1）と型の宣言を足し、npm run build の最後に付けた。単体 7 件・build.test 1 件・実機 manifest.e2e.ts を足した。manifest.json・main.js はコミットに入れていない。check の型エラー 6 件は parser dist 更新の影響で、M99 で直す。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-09 23:06・obsidianExt 12/09）

- 判定: 合格（必須の指摘なし）
- 見たもの: コミット c0b4640（署名 Co-Authored-By: Claude Opus 5.5 を確認。manifest.json・main.js・scripts/deploy-obsidian-ext.sh は含まない）。scripts/stamp-manifest.mjs。単体 stamp-manifest 7 件・build 9 件を一件ずつ動かし合格。`npm run check` 終了 0、`npm run test:unit` 45 ファイル 667 件合格。
- 実機: AC#3（manifest.e2e.ts）は読むだけ。実装メモの記録を確認。
- まとめ: AC#1〜#4 を満たす。AC#4 は、コミットと deploy script の確認で満たしたので、チェックを付けた。

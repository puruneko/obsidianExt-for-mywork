---
id: TASK-19
title: 設定画面（置き場所・時間・入力・状態・案件・テンプレート・タグの見た目・上級の表示の決まり・通知・外部予定）を作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - settings
milestone: m-6
dependencies:
  - TASK-18
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-9-light.png
  - project/docs/specs/mocks/mock-15-light.png
priority: high
type: task
ordinal: 19000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 設定はこの画面だけに集める（元の spec の各節の「設定で変えられる」）。タグの見た目は CSS を書かずに決められ、細かいことは CSS で決められる（C1）。

**今の状態**: M6 まで。

**変える場所**:
- `src/obsidian/setting-tab.ts`（新規。`PluginSettingTab`）。スニペットのフォルダは `app.vault.configDir + '/snippets'`（なければ作る）を `app.openWithDefaultApp` で開く。
- テスト（新規）：`tests/obs-e2e/settings.e2e.ts`。

**範囲の外**: ICS の結果の表示（TASK-22）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Obsidian の設定のこのプラグインの画面に、doc-20 の 1.2 の表のまとまりの順に、すべての項目が出る。ON／OFF は「言葉 → スイッチ → ON／OFF の文字」の順（元の spec の 2 章）（Obsidian 実機 `tests/obs-e2e/settings.e2e.ts`）
- [ ] #2 タグの見た目の表（タグ名・配下にも・線の色（種類の 6 色）・背景・たたむ）で行を足して保存すると、エディタの見た目がすぐ変わる。表の下に「CSS で細かく決める（スニペットのフォルダを開く）」のリンクと、使える属性（`data-md-tags`・`data-md-scope`・`data-md-kind`）と見本の 1 行（コピーできる）が出る（Obsidian 実機）
- [ ] #3 「上級：表示の決まり」はたたんであり、開くと `LayoutRules` の項目が出る。正しくない値を入れると、その欄の下に `mergeLayoutRules` の文が出て、保存しない。「既定に戻す」で既定に戻る（Obsidian 実機）
- [ ] #4 外部予定の「取り込み方」を URL にすると、欄の下に「URL からの取り込みは未実装です。手動に戻してください」が出る（Obsidian 実機）
<!-- AC:END -->

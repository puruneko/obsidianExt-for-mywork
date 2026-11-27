# obsidianExt-for-mywork

for-mywork の Obsidian 拡張。エディタの部品・4 つのビュー・データの決めごとを Obsidian の中でつなぐ。

- AI の入口: `AGENTS.md`
- 仕様: `project/docs/specs/`（Backlog.md の doc）

## 利用者と媒体

| 配布物 | 利用者 | 媒体 | 実機 E2E |
|---|---|---|---|
| `main.js`・`manifest.json`・`styles.css`（`npm run build` の出力） | Obsidian でこのプラグインを使う人 | Obsidian（governance-105 の 8.3。テスト用の Vault だけを使う） | `tests/obs-e2e/`（WebdriverIO・`wdio-obsidian-service`）。合成の操作が多く、4 つの条件を満たすかは未確認（次のテストの task で確かめる） |

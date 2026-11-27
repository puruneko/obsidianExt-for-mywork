# obsidianExt-for-mywork

for-mywork の Obsidian 拡張（プラグイン）。コマンド・キー・右クリック・設定、Vault の索引、エディタの部品（markdownEditor）の組み込み、4 つのビュー（calendar・ganttchart・kanban・dashboard）の表示とデータの橋渡し、依頼のボタン、リマインドと通知、テンプレート、会議メモ、案件ジャンプ、差し込みのファイルの読み書き、ICS の取り込み（`src/ics/` の別のモジュール）を持つ。

## 最初にすること（毎回、この順）

1. governance-001（`project/docs/governance/*governance-001_start-here.md`）だけを読む。そこに、今の作業で読む governance が書いてある。governance を全部読まない。
2. 001 の先頭の「絶対守る 7 か条」を、最初に着手する issue の `--plan` の先頭にそのまま写す。
3. 直下に `README.md` があれば読み、「利用者と媒体」の節（配布物・利用者・媒体・実機 E2E）を確かめる。テストは、その媒体で行う（governance-105 の 8 章）。節がなければ、テストを書く前に作る。

## 絶対守る 7 か条（governance-001 と同じ。これだけは守る）

1. **テスト・ビルド・E2E のコマンドに、`|`（パイプ）をつながない。** `| tail`・`| head`・`| grep` を付けない。ログのファイルに出し、終了コードを見て、ログの要約の行だけを読む。**見えなかった部分を見るために、テストをもう一度動かさない**（ログのファイルを読む）。
   - pytest・vitest・ビルド: `timeout 300 <コマンド> > /tmp/ai-<名前>.log 2>&1; echo "終了コード $?"; grep -E "^(FAILED|ERROR)|passed|failed" /tmp/ai-<名前>.log | tail -20`
   - E2E: `project/tools/e2e.sh <spec>` だけ。外側の `timeout`・パイプ・環境変数・生の `npx playwright test` を使わない。
2. **ファイルの編集は、編集ツール（edit / write）だけ。** `python3 - <<…`・`sed -i`・`cat > ファイル` で書き換えない。編集と検証（ビルド・テスト）を 1 つのコマンドにしない。
3. **1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。** 全件は完了の前に 1 回。変えずに同じコマンドをもう一度動かさない。
4. **同じ失敗が 2 回続いたら、再実行をやめる。** ログの最初のエラー行を読み、原因を 1 行で書いてから直す。3 周で直らなければ、止まりの報告を書いて止まる（governance-104 の 8.3）。
5. **別のプログラム（実行器・CLI・API）が絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。** 動いたものが狙いのものか、名前・ID・パスで確かめる。
6. **実装を始めるとき `date '+%H:%M'` を確かめ、`--plan` の先頭に「目安 <n> 分（開始 HH:MM）」を書く。** 目安の 2 倍を過ぎたら、止まりの報告を書いて止まる。
7. **長い出力を、そのまま取り込まない**（git・grep・ls など。テスト・ビルドは 1 のとおり）。`git status --short | head -20`・`git diff --stat`・`grep -l`・`grep -c` を使う。会話には「したこと → 次にすること」の 1 行だけを書く。

```text
悪い例: uv run pytest -q 2>&1 | grep -E "passed|failed" | tail -3     （失敗の名前が切れる。終了コードが隠れる。固まっても気づかない）
良い例: timeout 300 uv run pytest -q > /tmp/ai-pytest.log 2>&1; echo "終了コード $?"; grep -E "^(FAILED|ERROR)|passed|failed" /tmp/ai-pytest.log | tail -20
```

## ターミナルへの出力言語

- **ターミナル（会話）への出力はすべて日本語で行う。**
- 英語のエラーメッセージ・ログ・コマンド出力をそのまま貼り付けるときは、要点を日本語で要約してから貼る（貼る場合も最小限に）。
- 変数名・関数名・ファイル名・技術用語は英語のままでもよいが、説明文は日本語にする。

## テスト時の外部アクセス

- テスト・動作確認で一時的に Web サイトへアクセスするときは、**`google.com` または `localhost`（ローカルサーバー）のみを使う**。
- `example.com`・`sample.com`・`test.com` などの予約済みドメインは使わない（第三者に取得されて悪意あるサイトになっている可能性があるため）。
- 外部 API への接続テストが必要な場合は、モックサーバー（`msw`・`nock` など）をローカルで立てて行う。

## 利用量制限・残クレジットの確認

利用量制限または残クレジットを確認するときは、使っている AI ツールに応じて次のスクリプトを実行する。

- **claudecode** を使っている場合: `~/.claude/scripts/usage-check.py`
- **opencode** を使っている場合: `~/.opencode/scripts/usage-check.py`

## 文書と issue（Backlog.md で管理）

`backlog.config.yml` の `backlog_directory` は `project`。`project/` の md はすべて Backlog.md の管理対象。

| 何 | どこ |
|---|---|
| ルール（governance） | `project/docs/governance/`（`doc-<n> - governance-<NNN>_<内容>.md`） |
| 要件・仕様 | doc-20 `project/docs/specs/doc-20 - spec-001_obsidian-integration.md`（モックの画像は `project/docs/specs/mocks/`） |
| 開発の手引き（構成・型・つなぎ方） | doc-21 `project/docs/development/doc-21 - development-001_architecture.md` |
| 計画（マイルストーンの定義） | doc-22 `project/docs/plans/doc-22 - plan-001_obsidian-rebuild.md` |
| issue | `project/tasks/` |
| 全体の計画（8 つのリポジトリの順番。読むだけ） | `~/workspace/for-mywork/__workspace/project/project/docs/plans/doc-22 - plan-001_rebuild-roadmap.md` |
| 元の要件（全リポジトリ共通。版 5・確定。読むだけ） | `~/workspace/for-mywork/__workspace/project/project/docs/specs/doc-20 - spec-001_mywork-requirements.md`（モックの見本は同じ名前の `.html`） |

## テスト

| 何を | コマンド（実行する場所） |
|---|---|
| 全件（単体） | `npm run test:unit`（直下） |
| 1 ファイル | `npx vitest run <ファイル>` |
| 名前で絞る | `npx vitest run -t "<名前>"` |
| Obsidian 実機の E2E | 下の 2 つのコマンド（表の中に書くと `|` が崩れるため） |
| 型・静的検査 | `npm run check` |
| ビルド | `npm run build`（`main.js`・`manifest.json`・`styles.css` を作る） |

Obsidian 実機の E2E（1 ファイル）:

```bash
timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20
```

Obsidian 実機の E2E（全件。完了の前に 1 回）:

```bash
timeout 1800 npm run test:obs > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20
```

- Obsidian 実機の E2E は WebdriverIO と `wdio-obsidian-service`（`tests/obs-e2e/`。テスト用の Vault は `tests/obs-e2e/vault/`）。Playwright ではないので `project/tools/e2e.sh` は使わない。上の形（ログのファイル・終了コード・要約の行）で動かす。
- 単体テストは、Obsidian の API に触れない部分（橋渡しの変換・ICS・設定の検証など）を、Obsidian なしで確かめる（doc-21 の 1 章：Obsidian に触れる部分を薄くする）。
- 上のコマンドは、M1 の最初の task（立ち上げ）が終わるまで動かない（`package.json` がまだない）。

## コミット

- コミット: **許可**（2026-11-09 のオーナーの回答。__workspace の doc-22 の質問-001）
- 作業ブランチ: `work`（許可するときだけ使う。オーナーが作る）

「許可」のとき、AI は `work` だけで作業し、issue 1 件ごとに 1 コミットする。`main` には触れない。規則の全文は governance-102 の 13 章。push と `main` への取り込みはオーナーだけが行う。

## このリポジトリ固有の約束

- このリポジトリは 2026-11-09 に新しく作った（初期コミットはオーナーが済ませた）。今の Obsidian 拡張（`~/workspace/for-mywork/markdownEditor-for-mywork/legacy/`。markdownEditor の M1 の後の場所）は、task に書かれたときだけ参考に読む。コピーしない（決まりが変わっている）。
- md の決まりは markdownParser-for-mywork、エディタの部品は markdownEditor-for-mywork、画面は 4 つのビューのライブラリ、見た目の値は designTokens-for-mywork を使う（どれも `package.json` の `file:../<リポジトリ>`）。このリポジトリで md を独自に解析しない・エディタの部品やビューの中身を作らない。
- ほかのリポジトリのファイルは読むだけ（直さない）。足りない・おかしいところを見つけたら、自分の task の `## コミュニケーション` に書き、仮定で進める。
- オーナーの Vault（`/mnt/c/Users/progp/workspace/obsidian/` の下）を読まない・書かない。実機で試すのは `tests/obs-e2e/vault/` だけ。オーナーの Vault へ入れる（コピーする）のはオーナーが行う。
- 外部への送信をしない（ICS の URL の取り込みは「未実装」のまま。spec の A4）。
- ライブラリは、task に書いてあるものだけを `npm install` する（governance-102 の 6 章）。
- 画面の文字・通知・テストの名前・コメントは日本語。識別子は英語。

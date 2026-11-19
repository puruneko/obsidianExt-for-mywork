---
id: doc-15
title: governance-108_backlog-md-details
type: guide
created_date: '2026-10-24 00:00'
updated_date: '2026-11-19 10:50'
tags:
  - governance
  - 'governance:active'
---
# Backlog.md の運用（詳細ルール）

- メタ情報: 状態 active ／ 詳細ルール ／ 基本ルール governance-008 ／ 共通の文書（`~/scripts/rules/pm/templates/project/docs/governance/` が原本。内容を直すときは原本を直し、写しを合わせる）

> **詳細ルール。通して読まない。** ふだんは基本ルール governance-008 だけを読み、ここは、基本ルールや入口（governance-001）に指された章だけを読む。基本ルールとこの文書が食い違ったら、この文書に従い、食い違いをオーナーに報告する。

このリポジトリで issue と文書を Backlog.md で管理するときの約束。新しく作る手順と、既存のリポジトリを合わせる手順は、`~/scripts/rules/pm/` の `SETUP-new-repo.md` と `ALIGN-existing-repo.md` にある。ここに書いた CLI の挙動は 1.53.0 で実測したもの。

## 1. 置き場所と設定

- リポジトリの直下に `backlog.config.yml` を置く（`backlog/config.yml`・`.backlog/config.yml` は使わない）。
- 主な値:

  | 項目（ファイルの中の名前） | 値 |
  |---|---|
  | `backlog_directory` | `"project"`（`project/` の md はすべて Backlog.md の管理対象） |
  | `task_prefix` | `"task"`（issue の ID は `TASK-<n>`） |
  | `statuses` | `["To Do", "In Progress", "Implemented", "Done", "Cancelled"]`（レビューの状態は、別の軸のラベル `review:unreviewed`・`review:reviewing`・`review:changes-requested`・`review:approved`。意味と遷移は governance-102 の 11 章。実装難易度・レビュー難易度は `implementationDifficulty:<整数>`・`reviewDifficulty:<整数>` のラベルで管理。基準は governance-103 の 11.5） |
  | `filesystem_only` | `true` |
  | `auto_commit` | `false` |
  | `remote_operations` / `check_active_branches` / `auto_open_browser` | `false` |

- 値は `backlog config set <キー> <値>` で変える。**キーは CLI では camelCase**（例: ファイルの `filesystem_only` は `backlog config set filesystemOnly true`）。リスト（`statuses` など）は CLI では変えられないので、設定ファイルを直接直す。
- `project/` の形（直下には Backlog.md の標準フォルダと、pm の道具の `tools/` だけを置く）:

  ```text
  project/
  ├── tasks/                # issue
  ├── drafts/               # ドラフト
  ├── docs/
  │   ├── governance/       # 種類 governance（AI 向けのルール）
  │   ├── specs/            # 種類 spec（仕様）
  │   ├── decisions/        # 種類 decision（決定記録）
  │   ├── plans/            # 種類 plan（計画）
  │   ├── draft-plans/      # 種類 draft-plan（ドラフトの実装方針）
  │   ├── knowledge/        # 種類 knowledge（手引き・調査結果）
  │   └── development/      # 種類 development（構成・開発手順）
  ├── completed/  archive/  milestones/   # Backlog.md が必要に応じて作る
  ├── tools/                # pm の道具（Backlog.md の管理対象外）。e2e.sh（E2E を上限付きで動かす。governance-102 の 5.3）
  └── decisions/            # `backlog init` が作る。使わない（6 章）
  ```

## 2. 編集のしかた（共通）

- **作る・直すのは CLI で行う**（`backlog task create/edit`・`backlog draft ...`・`backlog doc create/update`・`backlog milestone ...`）。ID・ファイル名・`ordinal`・日付・管理用のコメント（`<!-- SECTION:...:BEGIN -->` など）を手で作らない。
- CLI が扱わない節（`## コミュニケーション`・`## 関係範囲`・`## Actions` など、本文の末尾に手で足した節）だけは、ファイルを直接書く。CLI で更新しても、手で足した節は残る。
- `**対応:**` の下とチェック欄の印は人間だけが書く場所。AI は書き換えない。
- シェルで複数行の本文を渡すときは、引用符付きのヒアドキュメント（`<<'EOF'`）を使う。引用符のない `<<EOF` では、本文の `` ` `` がコマンドとして実行され、文字が消える。
- 直した後は `backlog doctor` で、ID の重複・依存の循環・不正なファイルがないことを確かめる。

```text
悪い例: sed -i で issue の md の front matter（status・ordinal・日付）を書き換える。ID やファイル名を手で決めて md を新しく作る。
        backlog task edit … --notes "$(cat <<EOF … `date` …EOF)"   （引用符なしの EOF は、本文の ` がコマンドとして実行される）
良い例: backlog task edit TASK-<n> -s "In Progress" --plan "…" のように CLI で直す。
        複数行の本文は <<'EOF' で渡す。CLI が扱わない節（## コミュニケーション）だけ、ファイルを直接書く。
```

## 3. 作業を進めるコマンド

```text
backlog task list --ready --plain            # 着手できる issue
backlog task view TASK-<n> --plain           # 説明・受け入れ基準・依存・参照
backlog task edit <n> -s "In Progress" --plan "<計画>"
backlog task edit <n> --append-notes "<実装メモ>"
backlog task edit <n> --check-ac <番号>      # 受け入れ基準のチェック
backlog task edit <n> --final-summary "<最終要約>" -s Implemented   # 実装 AI（review:unreviewed のまま）。Done と review:approved はレビュー AI
backlog milestone list                       # マイルストーンと進み具合（M3 … (2/3 done)）
backlog task list --plain -m "M<n> <内容>"   # マイルストーンの issue
```

- 詳しい使い方は `backlog instructions task-execution` で読める。

## 4. issue（task）

- 書き方・進め方は governance-103 と governance-102 の 11 章に従う。要点:
  - 作る前に `backlog search` と `backlog task list` で、同じ作業がないか探す。
  - 作るときは「なぜ・何を・どこまで」（説明・受け入れ基準・参照・依存・優先度・ラベル・マイルストーン）だけを書く。実装計画（`--plan`）は着手した AI が、現状を調べてから書く。
- **ファイル名**: CLI が `task-<n> - <タイトルを整えたもの>.md` で作る。整え方は、`< > : " / \ | ? *` を `-` に、`' ( ) , ! @ # $ % ^ & + = [ ] { } ;` を削除、空白の並びを `-` に、`-` の連続を 1 つに、先頭と末尾の `-` を削除。全角の文字（`（）`・`、`・`「」` など）はそのまま残る。
- **issue のタイトルを変えても、ファイル名は変わらない**。タイトルを変えたら、上の整え方でファイル名を手で付け直し、ファイル名とタイトルを合わせる。
- 参照には、doc の ID（`doc-<n>`）・ファイルのパス・URL を書く。作るときは `--ref`。**既存の issue で `task edit --ref` を使うと、参照がすべて置き換わる**。足すときは `--add-ref`、消すときは `--remove-ref` を使う。
- 人間に確認したいこと・頼みたいこと・知らせたいことは、issue の本文の末尾の `## コミュニケーション` に、governance-107 の書式で書く。
- レビューの記録は、`## コミュニケーション` の直前の `## レビュー` に書く（governance-106）。CLI の管理外の節なので、ファイルを直接編集して書く。CLI で `--plan`・`--append-notes`・`--final-summary`・`--check-ac` を実行しても消えず、CLI が足す節はこの節より前に入る（1.53.0 で確かめた）。
- **ほかのリポジトリの issue との連携**: issue は各リポジトリで別々に管理し、別々に採番する。ほかのリポジトリの issue とつながりがあってよい。
  - 本文: 「calendar-app の TASK-12」のように、リポジトリ名を付けて書く（ID だけではどのリポジトリか分からない）。
  - 参照: 相手の issue のファイルのパス（`~` 始まり）を `--add-ref` で足す。フォルダのパスだけを書かない（フォルダのパスは「そのリポジトリ向けの issue」の意味になる）。
  - Backlog.md の依存（`--dep`）は同じ Backlog の中だけ。ほかのリポジトリの issue を待つときは、本文と参照に書き、受け入れ基準に「calendar-app の TASK-12 が Done」のように書く。
- **Backlog のないリポジトリ向けの issue**: 作業の Backlog に起票し、参照（`--ref`）にそのリポジトリのフォルダのパス（`~` 始まり）、ラベルにそのフォルダ名を付ける。
- マイルストーンは、plan の doc に定義した `M<n>` に 1 つずつ対応させ、タイトルを `M<n> <内容>` にする。`M<n>` はプロジェクト全体の通し番号。Backlog.md の ID（`m-<n>`。`m-0` から自動で振られる）は `M<n>` と番号が合わないので、本文では `M<n>` で書く（governance-103 の 11 章）。

## 5. ドラフトと doc

### 5.1 ドラフト

- 思いつき・要望は、まずドラフトにする（`backlog draft create`）。方針がまとまったら issue に昇格する（`backlog draft promote`）。
- ドラフトの ID は、アーカイブや昇格の後に再利用される。ドラフトを ID で長く参照しない。
- ドラフトのタイトルを変えると、ファイル名も付け直される（issue と違う）。
- ドラフトがどのリポジトリにかかわるかを示したいときは、本文の末尾の手書きの節 `## 関係範囲` に書く（front matter には書かない）。昇格した issue にも引き継ぐ。

  ```markdown
  ## 関係範囲

  - 指定: 個別
  - ~/workspace/example/app-a
  - ~/workspace/example/app-b
  ```

  指定は「自身と下位フォルダ」（既定。節がなければこれ）か「個別」。「個別」のときは、対象のフォルダのパス（`~` 始まり）を 1 行ずつ書く。

### 5.2 doc の種類

`project/` の、Backlog.md の標準フォルダ以外の文書は、すべて doc として `docs/<種類>/` に置く。

| 種類（タグ） | フォルダ | `-t` | タイトル | 例 |
|---|---|---|---|---|
| `plan` | `docs/plans/` | `other` | `plan-<NNN>_<対象>-<内容>` | `plan-001_app-initial-build` |
| `draft-plan` | `docs/draft-plans/` | `other` | `draft-plan-<NNN>_<DRAFT-n>-<内容>` | `draft-plan-001_DRAFT-3-week-view` |
| `spec` | `docs/specs/` | `specification` | `spec-<NNN>_<内容>` | `spec-001_requirements` |
| `decision` | `docs/decisions/` | `other` | `decision-<NNN>_<内容>` | `decision-001_database-choice` |
| `governance` | `docs/governance/` | `guide` | `governance-<NNN>_<内容>` | `governance-004_implementation-rules` |
| `knowledge` | `docs/knowledge/` | `guide` | `knowledge-<NNN>_<内容>` | `knowledge-001_testing-tips` |
| `development` | `docs/development/` | `guide` | `development-<NNN>_<内容>` | `development-001_setup` |

- 種類を増やすときは、先にこの表に足してから使う。
- `<NNN>`: 種類ごとに独立した 3 桁の通し番号（`001` から）。governance だけは原本（pm）で番号を決める（入口 `001`、基本ルール `002`〜、その詳細ルールは基本ルールの番号に 100 を足した番号）。`doc-<n>` の番号とは関係ない。同じ種類の doc のタイトルから最大の番号を探して 1 を足す。欠番は埋めず、番号は再利用しない。
- `<内容>`: 英語の kebab-case を基本とする（日本語も可）。`<対象>`（plan だけ）は、リポジトリ名。複数のリポジトリにまたがる場合は `all`。
- タイトルは `<種類>-<NNN>_<内容>`。番号と内容は `_` で区切る（括弧は CLI がファイル名から除くため使わない）。

### 5.2.1 種類ごとの立ち位置と使い方

**doc は、種類ごとに役割と、作る・直す条件が違う。種類と使い方が分からないときは、推測で作ったり直したりせず、`## コミュニケーション` で聞く。** 「とりあえず doc にまとめる」「説明のために governance を足す」ことはしない。

| 種類 | 立ち位置 | 作る・直すとき | してはいけないこと |
|---|---|---|---|
| `governance` | **特殊な doc。** AI が必ず守る、ルールと指針の原本。数は最小限にする | **オーナーの指示（または承認した提案）があるときだけ** 加筆・修正・追加する | AI の判断での加筆・修正・追加。リポジトリ固有の手順や説明の追加（`AGENTS.md` か `development`・`knowledge` に書く）。写しだけの修正（共通の原本を先に直す） |
| `spec` | 何を作るか（WHAT）。正しさの順位の最上位（governance-102 の 10 章） | オーナーの承認を得た仕様の変更のとき。版と変更履歴を書く | 実装の都合で、黙って直す。誤りと思ったら質問する |
| `decision` | なぜそう決めたか（WHY）の記録 | 方針を決めたとき 1 件ずつ作る | 決めた内容の書き換え。変えるときは新しい decision を作り、古いものを `dropped` にする |
| `plan` | 複数の issue にまたがる段階と順序。マイルストーン `M<n>` の定義（実装・レビューの難易度と推奨モデルを含む。103 の 11.5） | **issue を 2 件以上まとめて作るとき（必ず。governance-103 の 11 章）** | 1 つの issue の手順を書く（それは `--plan`） |
| `draft-plan` | ドラフト 1 件を issue にする前の、実装方針と質問 | ドラフトを issue にする間だけ | issue になった後に書き足す（必要なら issue を直す） |
| `knowledge` | 失敗の記録・やり方・調べた結果。仕様ではない | 後で読み返す価値のある知見ができたとき | 仕様や決定を上書きする内容を書く |
| `development` | 構成・環境構築・開発手順の説明 | 現状が変わったとき（コードと食い違ったら直す） | 将来の予定や要望を書く（それは issue・plan） |

### 5.2.2 状態を「閉じる」必要はない

- 状態は「今も有効か」を表す。**`active` のまま使い続けるのがふつう** で、用が済んでも、`active` の doc を `done` や `dropped` にして閉じる必要はない。
- 状態を変えるのは、次のときだけ。
  - `draft` → `active`: 確認や承認が済んで、有効になったとき。
  - `active` → `dropped`: 廃止した、またはほかの doc に置き換えたとき。
  - `done`: `plan`・`draft-plan` の作業がすべて終わったとき（この 2 種類だけ）。
- `governance`・`spec`・`decision`・`knowledge`・`development` に `done` は使わない。古くなったように見えても、オーナーの指示なしに `dropped` にしない。

### 5.3 doc のファイル名と作り方

- ファイル名は CLI が `doc-<n> - <タイトル>.md` で付ける。ID とタイトルの間の ` - ` は変えられない。
- **doc は保存のたびにファイル名が付け直される**。ファイル名を手で変えない。
- **タイトルは作成後に変えない**（ファイル名が変わり、パスで書いた参照が切れる）。
- 作り方:

  ```text
  backlog doc create "<種類>-<NNN>_<内容>" -p <フォルダ名> -t <-t の値>
  backlog doc update <doc-id> --tags <種類>,<種類>:<状態>
  backlog doc update <doc-id> --content "$(cat 本文.md)"
  ```

  - `doc create` にはタグのオプションがない。作った後に `doc update --tags` で付ける。`--tags` は置き換えなので、種類と状態の 2 つを毎回一緒に渡す。
  - `--content` に `\n` と書くと、改行ではなく文字のまま保存される。本文はファイルから渡す。

### 5.4 タグと状態

すべての doc に、種類のタグ `<種類>` と、状態のタグ `<種類>:<状態>`（1 つだけ）を付ける。

| 状態 | 意味 |
|---|---|
| `draft` | 作成中・確認中（質問や承認を待っている） |
| `active` | 確定し、有効・実行中 |
| `done` | 完了 |
| `dropped` | 中止・廃止 |

| 種類 | 使う状態 |
|---|---|
| `plan` / `draft-plan` | draft / active / done / dropped |
| `spec` / `decision` | draft / active / dropped |
| `governance` / `knowledge` / `development` | active / dropped（確認中のものは draft でもよい） |

- どの状態をいつ使うかは 5.2.2 に従う。`active` のまま閉じなくてよい。

### 5.5 front matter と本文

- front matter は Backlog.md が使う項目（`id` / `title` / `type` / `tags` / `created_date` / `updated_date`）だけにする。**CLI で更新すると、それ以外の項目は消える**。
- 独自の項目（状態・担当・関連 issue・関連する決定・日付など）は、本文の H1 の直後に 1 行で書く:

  ```markdown
  # <見出し>

  - メタ情報: 状態 active ／ 担当 human ／ 関連 issue TASK-12 ／ 関連する仕様 doc-3（spec-001_requirements）
  ```

- ほかの doc を本文や issue から参照するときは、**パスではなく ID で書く**。読む人のために、括弧でタイトルを添えてよい（例 `doc-4（spec-002_server）`）。
- 人間に確認したいこと・頼みたいこと・知らせたいことは、その doc の末尾の `## コミュニケーション` に書く（governance-107）。

### 5.6 HTML 版と、md 以外が本体の文書

- 説明用の HTML 版を作るときは、元の md と同じフォルダに、同じファイル名で拡張子だけ `.html` にして置く。原本は md で、HTML 版は派生物。
- **md を直したら、同じ作業の中で HTML 版も作り直す。** HTML 版の冒頭に「doc-<n> の HTML 版」であることと、元にした md の更新日時を書く。
- Backlog.md は .html を読まないので、一覧・検索・`backlog doctor` に影響しない。

**md 以外が本体の文書（HTML のレポートなど）**

- **Backlog.md に doc として登録できるのは md だけ。** HTML・PDF・xlsx などを doc として残したいときは、まず案内だけを書いた**ダミーの md を doc として作り**、本体のファイルを、その md と同じフォルダに**同じファイル名で拡張子だけ変えて**置く（例: `doc-12 - knowledge-001_report.md` に対する `doc-12 - knowledge-001_report.html`）。Backlog.md にはダミーの md だけを登録し、本体のファイルは登録しない。
- ダミーの md には、本体を写さず、案内だけを書く（本体と食い違わないようにするため）。形:

  ```markdown
  # <タイトル>

  - メタ情報: 状態 active ／ 本体 `<同じ名前>.<拡張子>`

  この doc の本体は、同じフォルダの `<同じ名前>.<拡張子>` です。内容はそちらを見てください。
  ```

- ダミーの md も、ほかの doc と同じく `docs/<種類>/` に置き、タイトル `<種類>-<NNN>_<内容>` と、種類・状態のタグを付ける。
- 本体を直したら、ダミーの md の案内（本体のファイル名）が合っていることを確かめる。ダミーの md のファイル名が変わったら（タイトルを変えると CLI が付け直す）、本体のファイル名も同じにする。

### 5.7 計画と issue の分担

| 粒度 | 書く場所 |
|---|---|
| フェーズ・複数の issue にまたがる計画（目的・範囲・issue の分け方と順序） | plan の doc |
| 1 回の作業で続けて実装し、まとめてレビューする issue のまとまり | マイルストーン `M<n>`（plan の `## マイルストーン` に定義し、issue に `-m` で付ける） |
| issue 1 件の実装手順 | その issue の `--plan`（着手した AI が書く） |

## 6. 使わない機能

- **Backlog.md の decision 機能（`backlog decision`、`project/decisions/`）は使わない。** 更新のコマンドがなく、見出しも固定されているため。決定記録は種類 `decision` の doc にする。`backlog init` が作る空の `project/decisions/` は、そのまま置いてよい（中身を入れない）。
- `backlog_directory` を `project` 以外（`project/issues`・`project/backlog` など）にしない。

## 7. 入口のファイル（AGENTS.md）

AI のモデル・ツールは 1 つに決まっていないので、AI への入口は、ツールを問わない `AGENTS.md`（リポジトリの直下）にする。ひな形は `~/scripts/rules/pm/templates/AGENTS.md.template`。

- `AGENTS.md` に書くのは、次の **このリポジトリ固有のこと** だけ。共通のルールは書き写さず、「最初に governance-001（入口）を読む」とだけ書く（読む量を減らすため。governance-001 は、今の作業で読む governance を案内する短い doc）。
  - Backlog.md の設定（`backlog_directory` は `project`）と、主な doc の表（何の文書か・`doc-<n>`・パス）
  - このリポジトリのテストの道具とコマンドの表（governance-105 の 3.3）
  - このリポジトリ固有の約束
- `AGENTS.md` を自動で読まないツールには、そのツールの入口のファイルに、`AGENTS.md` を指す数行だけを書く。ルールを書き写さない（食い違いのもとになるため）。
  - Claude Code: 直下の `CLAUDE.md`。**どの AI ツールを使うかにかかわらず、`AGENTS.md` と `CLAUDE.md` の両方を必ず作る。** `CLAUDE.md` の内容は `@AGENTS.md` の 1 行だけで、全リポジトリで同じにする（ひな形 `~/scripts/rules/pm/templates/CLAUDE.md.template`）。
  - ほかのツール: そのツールが読むファイル（例: `GEMINI.md`）に、「最初に `AGENTS.md` を読む」と書く。

## 8. claude-dashboard と合わせるための約束（使っている場合）

claude-dashboard は、この運用のリポジトリを iPhone から扱う。使っているなら、次を守る。

- **分類**: フォルダの直下に `.git/` と `README.md` があれば「リポジトリ」、そうでなく `project/` と `backlog.config.yml` があれば「ワークスペース」。直下に `backlog.config.yml` があるものが Backlog。
- **コミュニケーション画面**: issue・doc の `## コミュニケーション` の未対応を集めて出す（ドラフトからは読まない）。書式を崩さない（governance-107）。
- **管理 issue**: ドラフト 1 件の「方針 → 承認 → 起票 → 実装」の進み具合を記録する issue には、ラベル `flow` を付ける。ラベル `flow` の issue は実装しない。
- **アクション**: md の本文の末尾の手書きの節 `## Actions` は、ダッシュボードが画面にボタンを出すための節。中身を勝手に書き換えない。
- 関係範囲（5.1）・doc のタグ（5.4）も、ダッシュボードが読む。書式を崩さない。

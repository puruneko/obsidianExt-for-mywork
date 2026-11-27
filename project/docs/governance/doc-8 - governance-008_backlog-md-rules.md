---
id: doc-8
title: governance-008_backlog-md-rules
type: guide
created_date: '2026-10-24 00:00'
updated_date: '2026-11-27 00:41'
tags:
  - governance
  - 'governance:active'
---
# Backlog.md の運用ルール（基本ルール）

- メタ情報: 状態 active ／ 基本ルール ／ 対象 Backlog.md CLI 1.53.0 を操作する AI ／ 詳細 governance-108

Backlog.md を操作する・doc を作るときに読む。詳しくは governance-108 の、指した章だけを読む。

## 1. 共通（108 の 1・2 章）

- 設定は直下の `backlog.config.yml`、管理フォルダは `project/`。
- **作る・直すのは CLI で行う**。ID・ファイル名・日付・`<!-- SECTION:... -->` を手で作らない。手で書くのは、CLI が扱わない節（`## コミュニケーション`・`## レビュー`・`## 関係範囲`・`## Actions`）だけ。
- 複数行の本文は、引用符付きのヒアドキュメント（`<<'EOF'`）か、ファイルから渡す。
- 直したら `backlog doctor` で確かめる。

## 2. よく使うコマンド（108 の 3・4 章）

```text
backlog task list --ready --plain
backlog task view TASK-<n> --plain
backlog task edit <n> -s "In Progress" --plan "<計画>"
backlog task edit <n> --append-notes "<実装メモ>"
backlog task edit <n> --check-ac <番号>
backlog task edit <n> --final-summary "<最終要約>"
backlog milestone list
backlog task list --plain -m "M<n> <内容>"
```

- 既存の issue の参照は `--add-ref` で足す（`--ref` はすべて置き換える）。
- issue のタイトルを変えても、ファイル名は変わらない。変えたら付け直す（108 の 4 章）。
- マイルストーンのタイトルは `M<n> <内容>`。Backlog.md の ID（`m-0` から）とは番号が違うので、本文では `M<n>` で書く。

## 3. doc（108 の 5 章）

- doc は `docs/<種類>/` に置く。タイトル `<種類>-<NNN>_<内容>`（作成後に変えない）。タグは `<種類>` と `<種類>:<状態>` の 2 つ。
- 種類: `plan`・`draft-plan`・`spec`・`decision`・`governance`・`knowledge`・`development`。使い方は 108 の 5.2.1。分からなければ作らずに質問する。
- `governance` は、オーナーの指示があるときだけ直す・足す。
- 作り方:

```text
backlog doc create "<種類>-<NNN>_<内容>" -p <フォルダ名> -t <guide|specification|other>
backlog doc update <doc-id> --tags <種類>,<種類>:<状態>
backlog doc update <doc-id> --content "$(cat 本文.md)"
```

- 本文から doc を指すときは、パスではなく `doc-<n>` で書く。
- Backlog.md に doc として登録できるのは md だけ。HTML のレポートなど md 以外の文書を残したいときは、同じ名前で拡張子だけ `.md` にしたダミーの md を作って登録し、本文に「本体は同じフォルダの `<同じ名前>.<拡張子>` を見る」と案内を書く（108 の 5.6）。
- Backlog.md の decision 機能（`backlog decision`）は使わない（108 の 6 章）。

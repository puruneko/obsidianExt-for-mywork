#!/usr/bin/env bash
# 導入済み（doc-ID の調整が済んだ）リポジトリの governance を、pm の原本の最新に上書きする。
#
# 使い方: update-governance.sh [--check] [<リポジトリ>]    （リポジトリを省略すると、今のフォルダが属する git の最上位）
#   --check … 何も変えず、変わる内容だけを表示する。
# 原本の場所: 環境変数 ORIGINAL_AI_RULES_DOCUMENT_PATH（未設定のときは ~/scripts/rules/pm）。
#
# やること: 原本の governance（doc-N の番号のまま）で、対象の project/docs/governance/ の同じ番号のファイルを置き換える。
# やらないこと: コミット、governance 以外の doc の変更、原本（pm）の変更、番号の振り直し。
# 番号が調整されていないリポジトリ（governance 以外の doc が、原本の governance の番号を使っている）は、何も変えずに止まる。
set -euo pipefail

check=0
[ "${1:-}" = "--check" ] && { check=1; shift; }
orig="${ORIGINAL_AI_RULES_DOCUMENT_PATH:-$HOME/scripts/rules/pm}"
# 引用符つきで "~/…" と設定されると ~ が展開されないので、ここで展開する
case "$orig" in "~"|"~/"*) orig="$HOME${orig#\~}";; esac
src="$orig/templates/project/docs/governance"
[ -d "$src" ] || { echo "原本が見つかりません: $src（環境変数 ORIGINAL_AI_RULES_DOCUMENT_PATH を確かめる）" >&2; exit 1; }

repo="${1:-$(git rev-parse --show-toplevel 2>/dev/null || pwd)}"
repo="$(cd "$repo" && pwd)"
[ -f "$repo/backlog.config.yml" ] || { echo "backlog.config.yml がありません: $repo" >&2; exit 1; }
bd="$(sed -n 's/^backlog_directory:[[:space:]]*"\{0,1\}\([^"[:space:]]*\)"\{0,1\}.*/\1/p' "$repo/backlog.config.yml" | head -1)"
docs="$repo/${bd:-project}/docs"
gov="$docs/governance"
[ -d "$gov" ] || { echo "governance フォルダがありません: $gov（新規導入は pm の SETUP-new-repo.md / ALIGN-existing-repo.md）" >&2; exit 1; }
[ -n "$(find "$gov" -maxdepth 1 -name 'doc-1 - governance-001_*.md' -print -quit)" ] \
  || { echo "doc-ID の調整が済んでいません（governance の doc-1 が governance-001 ではない）。何も変えずに止まります。" >&2; exit 1; }

# 原本の番号（doc-N）を、governance 以外の doc が使っていたら止まる
conflict=0
for f in "$src"/doc-*.md; do
  n="$(basename "$f" | sed 's/^doc-\([0-9]*\) - .*/\1/')"
  while IFS= read -r other; do
    [ "$(dirname "$other")" = "$gov" ] && continue
    echo "番号の衝突: doc-$n を governance 以外が使っています: ${other#$repo/}" >&2; conflict=1
  done < <(find "$docs" -name "doc-$n - *.md")
done
[ "$conflict" = 0 ] || { echo "番号が調整されていません。何も変えずに止まります。" >&2; exit 1; }

new=0; upd=0; same=0
for f in "$src"/doc-*.md; do
  base="$(basename "$f")"; n="$(echo "$base" | sed 's/^doc-\([0-9]*\) - .*/\1/')"
  if [ -f "$gov/$base" ] && cmp -s "$f" "$gov/$base"; then same=$((same+1)); continue; fi
  if [ -n "$(find "$gov" -maxdepth 1 -name "doc-$n - *.md" -print -quit)" ]; then upd=$((upd+1)); echo "更新: $base"; else new=$((new+1)); echo "追加: $base"; fi
  [ "$check" = 1 ] && continue
  find "$gov" -maxdepth 1 -name "doc-$n - *.md" -delete
  cp -p "$f" "$gov/$base"
done

# 原本にない番号のファイルは、触らず知らせる
for g in "$gov"/doc-*.md; do
  [ -e "$g" ] || continue
  [ -e "$src/$(basename "$g")" ] || echo "原本にないファイル（触らない）: $(basename "$g")"
done

[ "$check" = 1 ] && echo "確認のみ: 更新 $upd / 追加 $new / 変更なし $same" || echo "完了: 更新 $upd / 追加 $new / 変更なし $same"
if [ "$check" = 0 ] && command -v backlog >/dev/null 2>&1; then (cd "$repo" && backlog doctor 2>&1 | tail -1); fi

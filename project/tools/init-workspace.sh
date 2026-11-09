#!/usr/bin/env bash
# pm 準拠のワークスペースを、空のフォルダに立ち上げる（オーナーが実行する）。
# 原本: ~/scripts/rules/pm/templates/project/tools/init-workspace.sh（原本の場所は環境変数 ORIGINAL_AI_RULES_DOCUMENT_PATH。未設定なら ~/scripts/rules/pm）
#
# 使い方: init-workspace.sh [--check] [--no-commit] <フォルダ>
#   --check      何も変えず、下の 10 項目が対応済みか未対応かだけを出す
#   --no-commit  AGENTS.md の「コミット」節を「許可しない」にする（既定は「許可」）
#
# 約束（all-or-nothing）:
#   ・10 項目のうち 1 つでも対応済みなら、一切作業をせず、対応済み／未対応の一覧を出して終わる（終了コード 1）
#     （すでに使っているリポジトリは ALIGN-existing-repo.md / UPDATE-applied-repo.md の手順）
#   ・すべて未対応のときだけ、全項目を行い、完了した項目の一覧を出す（終了コード 0）
#   ・途中で失敗したら、そこまでの一覧と失敗した項目を出して止まる（終了コード 2）。再実行は「対応済みあり」で止まるので、残りは手で行う
#
# 10 項目:
#   1 git リポジトリ（.git）  2 README.md  3 Backlog（backlog.config.yml と project/、filesystemOnly）
#   4 governance（project/docs/governance/ の doc-1〜19）  5 道具（project/tools/ の e2e.sh ほか）
#   6 AGENTS.md  7 CLAUDE.md（@AGENTS.md の 1 行）  8 .gitignore の追記
#   9 初期コミットと work ブランチ（main ではなく work で作業する）  10 git フック（core.hooksPath）
set -euo pipefail

check=0; commit_allow=1; dir=""
while [ $# -gt 0 ]; do
  case "$1" in
    --check) check=1 ;;
    --no-commit) commit_allow=0 ;;
    -h|--help) sed -n 2,20p "$0"; exit 0 ;;
    -*) echo "不明な引数: $1" >&2; exit 2 ;;
    *) dir="$1" ;;
  esac
  shift
done
[ -n "$dir" ] || { echo "使い方: init-workspace.sh [--check] [--no-commit] <フォルダ>" >&2; exit 2; }

orig="${ORIGINAL_AI_RULES_DOCUMENT_PATH:-$HOME/scripts/rules/pm}"
case "$orig" in "~"|"~/"*) orig="$HOME${orig#\~}";; esac
tpl="$orig/templates"
[ -d "$tpl/project/docs/governance" ] || { echo "原本が見つかりません: $tpl（環境変数 ORIGINAL_AI_RULES_DOCUMENT_PATH を確かめる）" >&2; exit 2; }

mkdir -p "$dir"
repo="$(cd "$dir" && pwd)"
name="$(basename "$repo")"
work="${WORK_BRANCH:-work}"

# ---------- 状態の確認 ----------
labels=(
  "1 git リポジトリ（.git）"
  "2 README.md"
  "3 Backlog（backlog.config.yml と project/）"
  "4 governance（project/docs/governance/）"
  "5 道具（project/tools/e2e.sh ほか）"
  "6 AGENTS.md"
  "7 CLAUDE.md"
  "8 .gitignore（.e2e/ など）"
  "9 $work ブランチ"
  "10 git フック（core.hooksPath）"
)
status() { # 各項目の対応済み(1)/未対応(0)
  local s=()
  [ -e "$repo/.git" ] && s+=(1) || s+=(0)
  [ -e "$repo/README.md" ] && s+=(1) || s+=(0)
  { [ -e "$repo/backlog.config.yml" ] || [ -d "$repo/project" ]; } && s+=(1) || s+=(0)
  compgen -G "$repo/project/docs/governance/doc-*" > /dev/null && s+=(1) || s+=(0)
  { [ -e "$repo/project/tools/e2e.sh" ] || [ -e "$repo/project/tools/update-governance.sh" ]; } && s+=(1) || s+=(0)
  [ -e "$repo/AGENTS.md" ] && s+=(1) || s+=(0)
  [ -e "$repo/CLAUDE.md" ] && s+=(1) || s+=(0)
  { [ -e "$repo/.gitignore" ] && grep -q '^\.e2e/' "$repo/.gitignore"; } && s+=(1) || s+=(0)
  { [ -e "$repo/.git" ] && git -C "$repo" show-ref --verify --quiet "refs/heads/$work"; } && s+=(1) || s+=(0)
  { [ -e "$repo/.git" ] && [ -n "$(git -C "$repo" config --get core.hooksPath || true)" ]; } && s+=(1) || s+=(0)
  echo "${s[*]}"
}
read -r -a st <<< "$(status)"
done_n=0; for v in "${st[@]}"; do [ "$v" = 1 ] && done_n=$((done_n + 1)); done

print_status() {
  echo "対象: $repo"
  for i in "${!labels[@]}"; do
    if [ "${st[$i]}" = 1 ]; then echo "  [対応済み] ${labels[$i]}"; else echo "  [未対応]   ${labels[$i]}"; fi
  done
}

if [ "$check" = 1 ] || [ "$done_n" -gt 0 ]; then
  print_status
  if [ "$done_n" -gt 0 ]; then
    echo "→ 対応済みが ${done_n} 項目あるため、何も変更していません。すでに使っているリポジトリは ALIGN-existing-repo.md / UPDATE-applied-repo.md の手順で合わせてください。"
    exit 1
  fi
  echo "→ すべて未対応です（--check のため変更していません）"
  exit 0
fi

# ---------- 事前の確認（途中で止まらないように、先に調べる） ----------
fail_pre() { echo "開始できません: $1" >&2; exit 2; }
command -v git > /dev/null || fail_pre "git がありません"
command -v backlog > /dev/null || fail_pre "backlog コマンドがありません（Backlog.md 1.53.0）"
command -v python3 > /dev/null || fail_pre "python3 がありません（AGENTS.md の生成に使う）"
git config --get user.name > /dev/null && git config --get user.email > /dev/null \
  || fail_pre "git の user.name / user.email が未設定です（git config --global で設定してから再実行）"
[ "$(backlog --version 2>/dev/null | head -1)" = "1.53.0" ] || echo "注意: backlog のバージョンが 1.53.0 ではありません（$(backlog --version 2>/dev/null | head -1)）" >&2

# ---------- 実行 ----------
completed=()
step() { # step <番号> <説明> <コマンド...>
  local n="$1" msg="$2"; shift 2
  if "$@"; then completed+=("$n $msg"); else
    echo "失敗: 項目 $n（$msg）" >&2
    finish 2
  fi
}
finish() {
  echo "対象: $repo"
  if [ "${#completed[@]}" -gt 0 ]; then echo "完了した作業:"; for c in "${completed[@]}"; do echo "  [完了] $c"; done; fi
  [ "$1" -ne 0 ] && echo "→ ここで止まりました。再実行は「対応済みあり」で止まるため、残りは手で行ってください。"
  exit "$1"
}

cd "$repo"

do_git() { git init -q -b main; }
do_readme() {
  printf '# %s\n\n<このリポジトリの説明を 1 行以上書く>\n' "$name" > README.md
}
do_backlog() {
  backlog init "$name" --defaults --backlog-dir project --config-location root \
    --integration-mode none --auto-open-browser false --check-branches false --include-remote false > /dev/null
  backlog config set filesystemOnly true > /dev/null
}
do_governance() {
  mkdir -p project/docs/governance
  cp "$tpl"/project/docs/governance/*.md project/docs/governance/
  [ "$(ls project/docs/governance | wc -l)" -ge 19 ]
}
do_tools() {
  mkdir -p project/tools
  cp -rp "$tpl"/project/tools/* project/tools/
  [ -e project/tools/e2e.conf ] || cp -p project/tools/e2e.conf.example project/tools/e2e.conf
}
do_agents() {
  python3 - "$repo" "$tpl/AGENTS.md.template" "$name" "$commit_allow" "$work" <<'PY'
import re, sys, glob, os
repo, tpl, name, allow, work = sys.argv[1:6]
t = open(tpl, encoding='utf-8').read()
t = re.sub(r'<!--.*?-->\n*', '', t, flags=re.S)
desc = ''
for line in open(os.path.join(repo, 'README.md'), encoding='utf-8'):
    line = line.strip()
    if line and not line.startswith(('#', '!', '<', '[', '|', '>', '```')):
        desc = line; break
t = t.replace('# <リポジトリ名>', '# ' + name)
t = t.replace('<このリポジトリが何かを 1〜2 行で。>', desc or '<未確認: このリポジトリの説明を 1〜2 行で書く>')
t = re.sub(r'\| 要件・仕様 \|.*\|', '| 要件・仕様 | 未作成 |', t)
t = re.sub(r'\| 計画（マイルストーンの定義） \|.*\|', '| 計画（マイルストーンの定義） | 未作成 |', t)
# テストの表: 分からない項目は <未確認>
i = t.index('## テスト'); j = t.index('## コミット')
sec = t[i:j]
sec = re.sub(r'`<コマンド>`（`<場所>`）', '`<未確認>`', sec)
sec = sec.replace('`<コマンド>`', '`<未確認>`')
# E2E の説明: playwright.config がなければ消す
has_pw = any(glob.glob(os.path.join(repo, d, 'playwright.config.*')) for d in ('.', 'web', 'e2e', 'frontend', 'tests'))
if not has_pw:
    k = sec.find('- 画面のテストの道具')
    if k >= 0: sec = sec[:k].rstrip('\n') + '\n\n'
t = t[:i] + sec + t[j:]
# コミット節
t = t.replace('- コミット: **許可しない**（<許可するなら「許可」に書き換える>）', '- コミット: **許可**' if allow == '1' else '- コミット: **許可しない**（許可するなら「許可」に書き換える）')
t = t.replace('作業ブランチ: `work`', 'コミット先の作業ブランチ: `%s`' % work).replace('- コミット先の作業ブランチ', '- 作業ブランチ')
# 固有の約束の節（空）を消す
t = re.sub(r'\n## このリポジトリ固有の約束\n+- <あればここに足す。なければ節ごと消す。>\n*', '\n', t)
open(os.path.join(repo, 'AGENTS.md'), 'w', encoding='utf-8').write(t.rstrip('\n') + '\n')
PY
}
do_claude() { cp "$tpl/CLAUDE.md.template" CLAUDE.md; }
do_gitignore() {
  touch .gitignore
  for l in 'project/tools/e2e.local.conf' '.e2e/' 'test-results/'; do
    grep -qxF "$l" .gitignore || echo "$l" >> .gitignore
  done
}
do_commit_branch() {
  git add -A
  git commit -q -m "初期構成（pm 準拠: Backlog・governance・道具・AGENTS.md）"
  git branch "$work"
  git switch -q "$work"
}
do_hooks() { git config core.hooksPath project/tools/git-hooks; }

step 1 "git リポジトリを作成（初期ブランチ main）" do_git
step 2 "README.md を作成（説明は <…> のまま。オーナーが書く）" do_readme
step 3 "Backlog を作成（project/、filesystemOnly=true）" do_backlog
step 4 "governance を導入（project/docs/governance/ の doc-1〜19）" do_governance
step 5 "道具を導入（project/tools/: e2e.sh・update-governance.sh・git-hooks など。e2e.conf は e2e.conf.example から作成）" do_tools
step 6 "AGENTS.md を作成（コミット: $([ "$commit_allow" = 1 ] && echo 許可 || echo 許可しない)。テストの表は <未確認> のまま）" do_agents
step 7 "CLAUDE.md を作成（@AGENTS.md の 1 行）" do_claude
step 8 ".gitignore を追記（e2e.local.conf・.e2e/・test-results/）" do_gitignore
step 9 "初期コミット（main）と $work ブランチの作成・切り替え" do_commit_branch
step 10 "git フックを有効化（core.hooksPath = project/tools/git-hooks）" do_hooks

backlog doctor > /dev/null 2>&1 && completed+=("確認 backlog doctor: 問題なし") || completed+=("確認 backlog doctor: 要確認（手で実行してください）")
echo "オーナーが残りにすること: README.md の説明、AGENTS.md の <未確認>（テストのコマンド）を埋める。コミットは $work で行う。"
finish 0

#!/usr/bin/env bash
# E2E（Playwright）を、止まらない形で動かす入口。生の `npx playwright test` の代わりに、これを使う。
# 原本: ~/scripts/rules/pm/templates/project/tools/e2e.sh（対象リポジトリの project/tools/ に写す）。ルール: governance-102 の 5.3・governance-105 の 3.2。
#
# 使い方: project/tools/e2e.sh [playwright test の引数...]
#   例) project/tools/e2e.sh tests/e2e/foo.spec.ts   /  project/tools/e2e.sh -g "AC2"  /  project/tools/e2e.sh --last-failed
#
# 設定（上が優先）: 環境変数 E2E_<KEY> ＞ project/tools/e2e.local.conf（個人用・git に入れない）＞ project/tools/e2e.conf（リポジトリ共通）＞ 自動検出
#   e2e.conf は、同じフォルダの e2e.conf.example をコピーして作る（e2e.conf は pm からコピーされず、上書きされない）
#   dir            Playwright の設定があるフォルダ（リポジトリ直下から）。空なら playwright.config.* を探す（直下・web・e2e・frontend・tests）
#   build          テストの前に動かすビルド（例: npm run build）。空ならビルドしない
#   port           固定のポート。空なら、リポジトリごとに空きポートを割り当てる。どちらも環境変数 E2E_PORT として Playwright に渡す
#   timeout        テスト全体の上限（秒。既定 300）
#   build_timeout  ビルドの上限（秒。既定 180）
#   max_slots      全リポジトリを通して、同時に動かす E2E の数（既定 2。E2E_SLOT_DIR の下のロックで数える）
#   queue_wait     空きスロットを待つ上限（秒。既定 300）
# ログとロックは <dir>/.e2e/ に置く（Playwright は実行のたびに test-results/ を空にするため、そこには置かない。.gitignore に .e2e/ を足す）
#
# 約束: ① ビルドが失敗したら、テストを動かさない ② 全体に上限（timeout）を付ける ③ 全文はログに残し、画面には要約だけ出す
#       ④ 同じリポジトリでは同時に 2 つ動かさない ⑤ 別のリポジトリとは、ポートが重ならず、同時数を max_slots までにする ⑥ 終了コードを隠さない
set -euo pipefail

root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
tools="$root/project/tools"

# --- 設定の読み込み（source せず、決まったキーだけを読む） ---
declare -A cfg
load_conf() {
  [ -f "$1" ] || return 0
  local k v
  while IFS='=' read -r k v; do
    k="${k//[[:space:]]/}"
    case "$k" in dir|build|port|timeout|build_timeout|max_slots|queue_wait) ;; *) continue ;; esac
    v="${v#"${v%%[![:space:]]*}"}"; v="${v%"${v##*[![:space:]]}"}"
    v="${v#\"}"; v="${v%\"}"; v="${v#\'}"; v="${v%\'}"
    cfg[$k]="$v"
  done < <(grep -E '^[[:space:]]*[a-z_]+[[:space:]]*=' "$1" || true)
}
load_conf "$tools/e2e.conf"
load_conf "$tools/e2e.local.conf"
get() { # get <key> <既定値>: 環境変数 E2E_<KEY> ＞ 設定ファイル ＞ 既定値
  local env_name="E2E_${1^^}"
  if [ -n "${!env_name:-}" ]; then printf '%s' "${!env_name}"; else printf '%s' "${cfg[$1]:-$2}"; fi
}

dir_rel="$(get dir '')"
if [ -z "$dir_rel" ]; then
  for d in . web e2e frontend tests; do
    if compgen -G "$root/$d/playwright.config.*" > /dev/null; then dir_rel="$d"; break; fi
  done
fi
[ -n "$dir_rel" ] || { echo "e2e: playwright.config.* が見つかりません。project/tools/e2e.conf の dir を設定してください" >&2; exit 4; }
dir="$root/$dir_rel"
build_cmd="$(get build '')"
test_timeout="$(get timeout 300)"
build_timeout="$(get build_timeout 180)"
max_slots="$(get max_slots 2)"
queue_wait="$(get queue_wait 300)"
out="$dir/.e2e"

cd "$dir"
mkdir -p "$out"

# --- ④ 同じリポジトリで同時に動かさない（テスト用データを取り合うため。待たずに止まる） ---
exec 9>"$out/lock"
flock -n 9 || { echo "e2e: このリポジトリで別の E2E が実行中です（$out/lock）。終わるまで待ってください" >&2; exit 2; }

# --- ⑤ 全リポジトリ共通の同時数の制限（空きスロットが出るまで待つ） ---
slot_dir="${E2E_SLOT_DIR:-${XDG_RUNTIME_DIR:-/tmp}/pm-e2e-$(id -u)}"
mkdir -p "$slot_dir"
got=""; waited=0
while [ -z "$got" ]; do
  for i in $(seq 1 "$max_slots"); do
    exec 8>"$slot_dir/slot-$i"
    if flock -n 8; then got="$i"; break; fi
  done
  [ -n "$got" ] && break
  if [ "$waited" -ge "$queue_wait" ]; then
    echo "e2e: 他のリポジトリの E2E が ${max_slots} 件動いていて、${queue_wait}s 待っても空きません（$slot_dir）" >&2
    exit 5
  fi
  [ "$waited" -eq 0 ] && echo "e2e: 他のリポジトリの E2E が ${max_slots} 件実行中。空くまで待ちます（上限 ${queue_wait}s）"
  sleep 2; waited=$((waited + 2))
done

# --- ポート: 固定が設定されていればそれを、なければリポジトリのパスから決めた空きポートを使う ---
port_busy() { ss -ltn "sport = :$1" 2>/dev/null | grep -q LISTEN; }
port="$(get port '')"
if [ -n "$port" ]; then
  if port_busy "$port"; then
    echo "e2e: ポート $port が使用中です。動かしません（前回の中断で残ったサーバなら、自分が起動したものか確かめて PID で止める）" >&2
    ss -ltnp "sport = :$port" >&2 || true
    exit 3
  fi
else
  port=$((20000 + $(printf '%s' "$root" | cksum | cut -d' ' -f1) % 20000))
  tries=0
  while port_busy "$port" && [ "$tries" -lt 50 ]; do port=$((port + 1)); tries=$((tries + 1)); done
fi
export E2E_PORT="$port"

# ビルドが未設定なのに、dir に build スクリプトがあるとき: 古い成果物をテストしていないか、1 行だけ知らせる（止めない）
if [ -z "$build_cmd" ] && [ -f package.json ] && grep -q '"build"[[:space:]]*:' package.json; then
  echo "e2e: 注意: build が未設定です（$tools/e2e.conf）。実サーバや成果物をテストするなら、build を設定してください。古い画面をテストしていないか確かめること" >&2
fi

# --- ① ビルド。失敗したら、古い成果物でテストしないように、ここで止まる ---
if [ -n "$build_cmd" ]; then
  echo "e2e: ビルド（上限 ${build_timeout}s）: $build_cmd"
  set +e
  timeout --kill-after=10 "$build_timeout" bash -c "$build_cmd" > "$out/build.log" 2>&1
  rc=$?
  set -e
  if [ "$rc" -ne 0 ]; then
    [ "$rc" -eq 124 ] && echo "e2e: ビルドが ${build_timeout}s で終わりませんでした" >&2
    echo "e2e: ビルド失敗（終了コード $rc）。末尾 20 行（全文: $out/build.log）" >&2
    tail -n 20 "$out/build.log" >&2
    exit "$rc"
  fi
fi

# --- ②③ テスト。全文はログへ、画面には要約だけ ---
echo "e2e: テスト（上限 ${test_timeout}s、E2E_PORT=$E2E_PORT、スロット $got/$max_slots）: npx playwright test $*"
set +e
timeout --kill-after=10 "$test_timeout" npx playwright test "$@" > "$out/run.log" 2>&1
rc=$?
set -e

if [ "$rc" -eq 124 ] || [ "$rc" -eq 137 ]; then
  echo "e2e: ${test_timeout}s の上限で中断しました。同じ方法で繰り返さず、governance-105 の 5 章の順に切り分けてください" >&2
  echo "e2e: 残っているプロセスの確認: ps -eo pid,ppid,etime,pcpu,cmd | grep -E 'playwright|vite|uvicorn|node' | grep -v grep" >&2
fi

# 要約（通った・失敗した件数と、失敗した名前）。長いログは貼らない
grep -E '^\s+[0-9]+ (passed|failed|flaky|skipped|did not run)|^\s+\[.*\] ›|^\s+[0-9]+\) ' "$out/run.log" | head -n 30 || true
echo "e2e: 終了コード $rc（全文: $out/run.log）"
exit "$rc"

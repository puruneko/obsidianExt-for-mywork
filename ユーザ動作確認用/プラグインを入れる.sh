#!/usr/bin/env bash
# 確認用の Vault に、このリポジトリのプラグイン（main.js・manifest.json・styles.css）を入れる。
# 使い方：  ./プラグインを入れる.sh <確認用 Vault のフォルダ>
#   例：    ./プラグインを入れる.sh /mnt/c/Users/<あなた>/obsidian-check/vault
# ・入れ先は、引数で渡したフォルダの .obsidian/plugins/mywork/ だけ。ほかは触らない。
# ・自分の本物の Vault は渡さない（確認用に複製したフォルダだけ）。
# ・main.js がなければ、先に リポジトリの直下で `npm run build` を動かす。
set -euo pipefail

if [ $# -ne 1 ]; then
  echo "使い方: $0 <確認用 Vault のフォルダ>" >&2
  exit 1
fi

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd "$here/.." && pwd)"
vault="$1"

if [ ! -d "$vault" ]; then
  echo "フォルダがありません: $vault" >&2
  exit 1
fi
for f in main.js manifest.json styles.css; do
  if [ ! -f "$repo/$f" ]; then
    echo "$repo/$f がありません。先に npm run build を動かしてください。" >&2
    exit 1
  fi
done

dest="$vault/.obsidian/plugins/mywork"
mkdir -p "$dest"
cp "$repo/main.js" "$repo/manifest.json" "$repo/styles.css" "$dest/"
echo "入れました: $dest"
echo "Obsidian でこのフォルダを Vault として開き、設定 → コミュニティプラグイン → mywork を有効にしてください。"

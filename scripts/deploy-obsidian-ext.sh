#!/bin/bash
# Obsidian拡張機能のビルド・コミット・プッシュスクリプト
# workブランチで実行し、Obsidian拡張機能に必要なファイルのみコミットする

set -e

REPO_DIR="/home/progp/workspace/for-mywork/obsidianExt-for-mywork"
cd "$REPO_DIR"

echo "=== 現在のブランチ確認 ==="
current_branch=$(git branch --show-current)
if [ "$current_branch" != "work" ]; then
    echo "エラー: workブランチで実行してください (現在: $current_branch)"
    exit 1
fi
echo "ブランチ: $current_branch"

echo ""
echo "=== npm run build 実行 ==="
npm run build

echo ""
echo "=== Obsidian拡張機能に必要なファイルをステージング ==="
# Obsidian拡張機能に必要なファイル
# - main.js: コンパイル済みJavaScript
# - styles.css: コンパイル済みCSS
# - manifest.json: プラグインマニフェスト
git add main.js styles.css manifest.json

echo ""
echo "=== ステージングされたファイル確認 ==="
git status --short

echo ""
echo "=== コミット実行 ==="
git commit -m "user commit: main.js"

echo ""
echo "=== リモートにプッシュ ==="
git push origin work

echo ""
echo "=== 完了 ==="
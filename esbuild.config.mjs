import esbuild from 'esbuild'
import process from 'process'
import builtins from 'builtin-modules'
import esbuildSvelte from 'esbuild-svelte'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const prod = process.argv[2] === 'production'

/**
 * Svelte と自前のパッケージを、このリポジトリの node_modules の 1 つに解決させる。
 * `file:` の依存の先（各リポジトリの node_modules/svelte）から読むと Svelte が 5 つ入り、
 * 4 つのビューがどれも mount できない（2026-11-11 の品質レポート 致命-1）。
 * pluginData.deduped を付けるのは、build.resolve が同じプラグインをもう一度呼んで止まらなくなるのを防ぐため。
 */
const dedupe = {
  name: 'dedupe',
  setup(build) {
    build.onResolve({ filter: /^(svelte|mywork-design-tokens|mywork-md-parser)(\/|$)/ }, (args) => {
      if (args.pluginData?.deduped) return undefined
      return build.resolve(args.path, {
        kind: args.kind,
        resolveDir: __dirname,
        pluginData: { deduped: true },
      })
    })
  },
}

/**
 * ライブラリの dist/index.js は `import './styles.css'` を持つ。styles.css は
 * scripts/build-styles.mjs が 1 つにつなぐので、esbuild には CSS を出させない（main.css を作らない）。
 */
const ignoreCss = {
  name: 'ignore-css',
  setup(build) {
    build.onLoad({ filter: /\.css$/ }, () => ({ contents: '', loader: 'js' }))
  },
}

// Obsidian 本体が持つものはバンドルに入れない（@codemirror/* は Obsidian のものを使う）
const context = await esbuild.context({
  entryPoints: ['src/main.ts'],
  bundle: true,
  external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*', ...builtins],
  plugins: [dedupe, ignoreCss, esbuildSvelte({ compilerOptions: { css: 'injected' } })],
  format: 'cjs',
  target: 'es2020',
  logLevel: 'info',
  sourcemap: prod ? false : 'inline',
  treeShaking: true,
  outfile: 'main.js',
  minify: prod,
  metafile: true,
})

if (prod) {
  const result = await context.rebuild()
  // 何がバンドルに入ったかを、単体テスト（tests/unit/bundle.test.ts）が読む
  await mkdir(resolve(__dirname, '.build'), { recursive: true })
  await writeFile(resolve(__dirname, '.build/meta.json'), JSON.stringify(result.metafile))
  await context.dispose()
} else {
  await context.watch()
}

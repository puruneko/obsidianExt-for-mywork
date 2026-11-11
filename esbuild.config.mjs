import esbuild from 'esbuild'
import process from 'process'
import builtins from 'builtin-modules'
import esbuildSvelte from 'esbuild-svelte'

const prod = process.argv[2] === 'production'

// Obsidian 本体が持つものはバンドルに入れない（@codemirror/* は Obsidian のものを使う）
const context = await esbuild.context({
  entryPoints: ['src/main.ts'],
  bundle: true,
  external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*', ...builtins],
  plugins: [esbuildSvelte({ compilerOptions: { css: 'injected' } })],
  format: 'cjs',
  target: 'es2020',
  logLevel: 'info',
  sourcemap: prod ? false : 'inline',
  treeShaking: true,
  outfile: 'main.js',
  minify: prod,
})

if (prod) {
  await context.rebuild()
  await context.dispose()
} else {
  await context.watch()
}

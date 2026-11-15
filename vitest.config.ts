import { defineConfig } from 'vitest/config'
import { resolve } from 'node:path'

// 単体テスト：Obsidian の API に触れない部分だけを確かめる（obs-e2e は wdio が動かす）。
// ビューの mount は jsdom で確かめるので、Svelte をブラウザの形で読み、1 つに解決させる。
export default defineConfig({
  resolve: {
    // obsidian は Obsidian の中にしかない。単体テストでは代わりの小さな部品を使う
    alias: { obsidian: resolve(__dirname, 'tests/unit/stubs/obsidian.ts') },
    dedupe: ['svelte', 'mywork-design-tokens', 'mywork-md-parser'],
    conditions: ['browser'],
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'jsdom',
  },
})

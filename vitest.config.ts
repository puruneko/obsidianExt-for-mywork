import { defineConfig } from 'vitest/config'

// 単体テスト：Obsidian の API に触れない部分だけを確かめる（obs-e2e は wdio が動かす）
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
})

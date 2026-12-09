import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { BUILD_SUFFIX_RE } from '../../scripts/stamp-manifest.mjs'

const root = resolve(__dirname, '../..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('ビルドの出力（npm run build のあとに確かめる）', () => {
  it('manifest.json の id が mywork', () => {
    expect(JSON.parse(read('manifest.json')).id).toBe('mywork')
  })

  it('manifest.json の description の末尾にビルド日時の印が 1 つあり、version は変わっていない（TASK-145）', () => {
    const manifest = JSON.parse(read('manifest.json'))
    expect(BUILD_SUFFIX_RE.test(manifest.description)).toBe(true)
    expect((manifest.description.match(/ビルド/g) ?? []).length).toBe(1)
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/)
    expect(manifest.version).toBe(JSON.parse(read('package.json')).version)
  })

  it('main.js ができていて、プラグインの入口が入っている', () => {
    expect(read('main.js')).toContain('mywork: loaded')
  })

  it('styles.css の先頭付近に designTokens の tokens.css の中身（--mw-bg）がある', () => {
    const css = read('styles.css')
    expect(css.slice(0, 2000)).toContain('--mw-bg')
    expect(css).toContain(read('../designTokens-for-mywork/dist/tokens.css'))
  })

  it('main.js に @codemirror/view の実装（class EditorView）が入っていない', () => {
    expect(read('main.js')).not.toContain('class EditorView')
  })
})

describe('テスト用の Vault の md が markdownParser の fixture と同じ', () => {
  const pairs: [string, string][] = [
    ['案件/社内システム.md', 'shelf-system.md'],
    ['_その他.md', 'other.md'],
    ['会議/2026-11-12 仕様すり合わせ.md', 'meeting.md'],
    ['無題.md', 'untitled.md'],
  ]
  for (const [vaultPath, fixture] of pairs) {
    it(`${vaultPath} は fixtures/${fixture} と 1 文字も違わない`, () => {
      const a = readFileSync(resolve(root, 'tests/obs-e2e/vault', vaultPath))
      const b = readFileSync(resolve(root, '../markdownParser-for-mywork/tests/fixtures', fixture))
      expect(a.equals(b)).toBe(true)
    })
  }
})

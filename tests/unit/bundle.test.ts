import { describe, it, expect } from 'vitest'
import { readFileSync, realpathSync } from 'node:fs'
import { resolve } from 'node:path'

// npm run build のあとに確かめる。.build/meta.json は esbuild の production のビルドが書く。
const root = resolve(__dirname, '../..')
const meta = JSON.parse(readFileSync(resolve(root, '.build/meta.json'), 'utf8')) as {
  inputs: Record<string, unknown>
}
const inputPaths = Object.keys(meta.inputs)

/** 入力のパスから、`<マーカー>` を含む部分の手前までのフォルダを集める（例：…/node_modules/svelte/） */
function foldersBefore(marker: string): Set<string> {
  const found = new Set<string>()
  for (const p of inputPaths) {
    const i = p.indexOf(marker)
    if (i >= 0) found.add(p.slice(0, i + marker.length))
  }
  return found
}

describe('バンドルに入ったパッケージの数', () => {
  it('Svelte のフォルダが 1 つだけで、このリポジトリの node_modules/svelte（5.57.3）', () => {
    const folders = foldersBefore('node_modules/svelte/')
    expect([...folders]).toEqual(['node_modules/svelte/'])
    const pkg = JSON.parse(readFileSync(resolve(root, 'node_modules/svelte/package.json'), 'utf8'))
    expect(pkg.version).toBe('5.57.3')
  })

  it('Svelte が実際にバンドルに入っている（ビューの部品が取り込まれている）', () => {
    expect(inputPaths.some((p) => p.startsWith('node_modules/svelte/src/internal/client/'))).toBe(true)
  })

  it('4 つのビューの dist がバンドルに入っている', () => {
    for (const lib of ['calendar', 'ganttchart', 'kanban', 'dashboard']) {
      expect(inputPaths.some((p) => p.includes(`${lib}-for-mywork/dist/`))).toBe(true)
    }
  })

  it('mywork-md-parser の dist/ は、入っているなら 1 か所からだけ', () => {
    // 今の main.ts はエディタの部品を取り込まないので 0 か所でもよい。TASK-3 で入るとき 1 か所であることを守る
    const parserDist = realpathSync(resolve(root, 'node_modules/mywork-md-parser')) + '/dist/'
    const rel = parserDist.slice(resolve(root, '..').length + 1)
    const folders = new Set<string>()
    for (const p of inputPaths) {
      const i = p.indexOf('markdownParser-for-mywork/dist/')
      if (i >= 0) folders.add(p.slice(i, i + 'markdownParser-for-mywork/dist/'.length))
    }
    expect(folders.size).toBeLessThanOrEqual(1)
    for (const f of folders) expect(rel).toBe(f)
  })

  it('mywork-design-tokens の dist/ は 1 か所からだけ', () => {
    const folders = new Set<string>()
    for (const p of inputPaths) {
      const i = p.indexOf('designTokens-for-mywork/dist/')
      if (i >= 0) folders.add(p.slice(i, i + 'designTokens-for-mywork/dist/'.length))
    }
    expect(folders.size).toBe(1)
  })
})

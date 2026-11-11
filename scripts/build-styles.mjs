// styles.css を作る：designTokens の tokens.css → markdownEditor → 4 つのビュー → このリポジトリの src/styles.css の順につなぐ
import { readFile, writeFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const SOURCES = [
  '../designTokens-for-mywork/dist/tokens.css',
  '../markdownEditor-for-mywork/dist/styles.css',
  '../calendar-for-mywork/dist/styles.css',
  '../ganttchart-for-mywork/dist/styles.css',
  '../kanban-for-mywork/dist/styles.css',
  '../dashboard-for-mywork/dist/styles.css',
  'src/styles.css',
]

const parts = []
for (const rel of SOURCES) {
  // 元のファイルがなければ、黙って飛ばさず失敗させる（ライブラリの dist を先にビルドする）
  parts.push(await readFile(resolve(root, rel), 'utf8'))
}
await writeFile(resolve(root, 'styles.css'), parts.join('\n'))
console.log(`styles.css を作りました（${SOURCES.length} 個をつないだ）`)

import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolve, dirname } from 'node:path'

/** description の末尾に付ける印。付け直しのとき消すために、形を 1 つに決める（例: （ビルド 2026-12-09 15:30）） */
export const BUILD_SUFFIX_RE = /\s*（ビルド \d{4}-\d{2}-\d{2} \d{2}:\d{2}）$/

/** 日時を 'YYYY-MM-DD HH:MM'（実行した計算機の地方時。0 埋め）にする */
export function formatBuildTime(date) {
  const p = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}`
}

/** 説明文の末尾の印を（あれば）消してから、今の印を付ける。何回やっても印は 1 つ */
export function stampDescription(description, date) {
  const base = description.replace(BUILD_SUFFIX_RE, '')
  return `${base}（ビルド ${formatBuildTime(date)}）`
}

// 直接動かしたときだけ、manifest.json を書き換える（import されたときは何もしない）
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const file = resolve(root, 'manifest.json')
  const manifest = JSON.parse(await readFile(file, 'utf8'))
  const at = process.env.MYWORK_BUILD_TIME ? new Date(process.env.MYWORK_BUILD_TIME) : new Date()
  if (Number.isNaN(at.getTime())) {
    console.error(`MYWORK_BUILD_TIME が日時として読めません: ${process.env.MYWORK_BUILD_TIME}`)
    process.exit(1)
  }
  manifest.description = stampDescription(manifest.description, at)
  await writeFile(file, JSON.stringify(manifest, null, 2) + '\n')
  console.log(`manifest.json の description にビルド日時を入れました: ${manifest.description}`)
}

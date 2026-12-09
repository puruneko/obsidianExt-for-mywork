import { browser, expect } from '@wdio/globals'
import { writeVaultFile, deleteVaultFile } from './helpers/obsidian-helpers'

/** 索引の案件の数（プラグイン mywork の plugin.index.index.projects().length） */
async function projectCount(): Promise<number> {
  return browser.execute(() => {
    const plugin = (window as any).app.plugins.plugins['mywork']
    return plugin.index.index.projects().length as number
  })
}

/** 100ms ごとに最大 1 秒まで、案件の数が n になるのを待つ（200ms のまとめと Vault の知らせの遅れがあるため） */
async function waitProjectCount(n: number): Promise<void> {
  await browser.waitUntil(async () => (await projectCount()) === n, {
    timeout: 1000,
    interval: 100,
    timeoutMsg: `1 秒以内に案件が ${n} 件にならなかった（今 ${await projectCount()} 件）`,
  })
}

describe('Vault の索引', () => {
  // フォルダで決めなくなった（M14）ので、どのフォルダの md でも見出し 1 は案件。古い書き方.md の「旧案件」も数える
  // 置き換え（TASK-157。parser M97）：H1 のないファイルはファイル名が案件。前は案件 4 つ（新基幹システム導入・勤怠システムの更新・古い案件・旧案件）→ 今は 6 つ（＋社内システム＝案件/社内システム.md の H1 より前・無題＝無題.md）
  it('読み込むとテスト用の Vault の 4 つの md が索引に入り、案件が 6 つ（新基幹システム導入・勤怠システムの更新・古い案件・旧案件・ファイル名の案件 社内システム・無題）', async () => {
    // 読み込みの完了を待つ（loadAll は onload の中で await される）
    await browser.waitUntil(async () => (await projectCount()) === 6, { timeout: 5000, interval: 100 })
    const paths = await browser.execute(() => {
      const plugin = (window as any).app.plugins.plugins['mywork']
      return plugin.index.index.paths() as string[]
    })
    expect(paths).toEqual(
      expect.arrayContaining(['_その他.md', '案件/社内システム.md', '会議/2026-11-12 仕様すり合わせ.md', '無題.md']),
    )
    expect(await projectCount()).toBe(6)
    const names = await browser.execute(() => ((window as any).app.plugins.plugins['mywork'].index.index.projects() as any[]).map((p) => p.name as string).sort())
    expect(names).toEqual(['勤怠システムの更新', '古い案件', '新基幹システム導入', '旧案件', '無題', '社内システム'].sort())
  })

  // 置き換え（TASK-157）：前は 4 → 5 → 4。ファイル名の案件 2 つが加わったので 6 → 7 → 6
  it('案件の md を作ると 1 秒以内に 7 つになり、消すと 6 に戻る', async () => {
    await writeVaultFile('案件/新しい棚.md', '# 新しい案件\n## タスク\n- [ ] 最初のタスク\n')
    await waitProjectCount(7)
    await deleteVaultFile('案件/新しい棚.md')
    await waitProjectCount(6)
  })
})

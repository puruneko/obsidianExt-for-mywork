import { browser, expect } from '@wdio/globals'

/** プラグインを切って入れ直す（保存したデータを読み直させる） */
async function reloadPlugin(): Promise<void> {
  await browser.execute(async () => {
    const app = (window as any).app
    await app.plugins.disablePlugin('mywork')
    await app.plugins.enablePlugin('mywork')
    return null
  })
}

describe('設定と覚えておく値の保存', () => {
  it('設定を変えて保存し、プラグインを読み直すと、変えた値が残っている', async () => {
    await browser.execute(async () => {
      const plugin = (window as any).app.plugins.plugins['mywork']
      plugin.settings.shelfOpenLimit = 7
      plugin.settings.parser.workdayStart = '08:30'
      await plugin.saveAll()
      return null
    })
    await reloadPlugin()
    const loaded = await browser.execute(() => {
      const plugin = (window as any).app.plugins.plugins['mywork']
      return {
        limit: plugin.settings.shelfOpenLimit as number,
        start: plugin.settings.parser.workdayStart as string,
        end: plugin.settings.parser.workdayEnd as string,
      }
    })
    expect(loaded).toEqual({ limit: 7, start: '08:30', end: '19:00' })
  })

  it('覚えておく値（memory.set）も、読み直したあとに残っている', async () => {
    await browser.execute(async () => {
      const plugin = (window as any).app.plugins.plugins['mywork']
      plugin.memory.set('test.key', { a: 1 })
      await plugin.saveAll()
      return null
    })
    await reloadPlugin()
    const value = await browser.execute(() => {
      const plugin = (window as any).app.plugins.plugins['mywork']
      return plugin.memory.get('test.key')
    })
    expect(value).toEqual({ a: 1 })
  })
})

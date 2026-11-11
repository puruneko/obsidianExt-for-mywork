import { browser, expect } from '@wdio/globals'

describe('プラグインの立ち上げ', () => {
  it('プラグイン mywork が有効になる', async () => {
    const enabled = await browser.execute(() => {
      const app = (window as any).app
      return app.plugins.enabledPlugins.has('mywork')
    })
    expect(enabled).toBe(true)
  })

  it('コンソールに「mywork: loaded」が出ている', async () => {
    // console.log は INFO で、chromedriver の既定の getLogs には載らない。
    // そこで console.log を差し込んで、プラグインを入れ直したときの出力を自分で集める。
    const logged = await browser.execute(async () => {
      const app = (window as any).app
      const messages: string[] = []
      const original = console.log
      console.log = (...args: unknown[]) => {
        messages.push(args.map(String).join(' '))
        original.apply(console, args)
      }
      try {
        await app.plugins.disablePlugin('mywork')
        await app.plugins.enablePlugin('mywork')
      } finally {
        console.log = original
      }
      return messages
    })
    expect(logged).toContain('mywork: loaded')
  })
})

import { browser, expect } from '@wdio/globals'

// ビルド日時が manifest の description に入っていること（TASK-145）。利用者は 設定 → コミュニティプラグイン の説明で、どのビルドかを見る。
describe('manifest の description のビルド日時（TASK-145）', () => {
  it('Obsidian が読んだ manifest の description の末尾に、24 時間以内のビルド日時がある', async () => {
    const description = await browser.execute(() => (window as any).app.plugins.manifests['mywork'].description as string)
    const m = /（ビルド (\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})）$/.exec(description)
    expect(m).not.toBeNull()
    const built = new Date(Number(m![1]), Number(m![2]) - 1, Number(m![3]), Number(m![4]), Number(m![5])).getTime()
    expect(Math.abs(Date.now() - built)).toBeLessThan(24 * 60 * 60 * 1000)
  })
})

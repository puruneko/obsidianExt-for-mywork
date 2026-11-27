import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 右クリックの「候補を開く」と、Ctrl+右クリック（候補）・Ctrl+Shift+右クリック（補助）。TASK-74（要望 2026-11-25）。
// contextmenu のイベントを、エディタの文字の位置の座標で送る（WebDriver の右クリックは Obsidian のメニューの確認に向かないため）。
const FILE = '右クリックの確かめ.md'
const TEXT = ['# 右クリックの確かめ', '- [ ] 資料を作る', '  - @期限: 2026-11-17', '', ''].join('\n')

type Where = 'task-end' | 'date-value' | 'outside-doc'

/** その場所に、contextmenu を送る。送ったイベントが preventDefault されたかを返す。カーソルは別の場所（先頭）に置いてから送る */
async function sendContextMenu(where: Where, mods: { ctrl?: boolean; shift?: boolean }): Promise<boolean> {
  return browser.execute(
    (w: Where, m: { ctrl?: boolean; shift?: boolean }) => {
      const editor = (window as any).app.workspace.activeEditor.editor
      const cm = editor.cm
      const text = editor.getValue() as string
      const pos =
        w === 'task-end'
          ? text.indexOf('資料を作る') + 5
          : w === 'date-value'
            ? text.indexOf('2026-11-17') + 4
            : 0
      editor.setCursor({ line: 0, ch: 0 })
      editor.focus()
      const c = cm.coordsAtPos(pos)
      const ev = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        button: 2,
        ctrlKey: !!m.ctrl,
        shiftKey: !!m.shift,
        clientX: c.left + 1,
        clientY: (c.top + c.bottom) / 2,
      })
      const target = (document.elementFromPoint(c.left + 1, (c.top + c.bottom) / 2) as HTMLElement | null) ?? cm.contentDOM
      target.dispatchEvent(ev)
      return ev.defaultPrevented
    },
    where,
    mods,
  )
}

async function menuTitles(): Promise<string[]> {
  return browser.execute(() => Array.from(document.querySelectorAll('.menu .menu-item-title')).map((e) => (e.textContent ?? '').trim()))
}

async function closeMenu(): Promise<void> {
  if ((await menuTitles()).length > 0) {
    await browser.keys(['Escape'])
    await browser.waitUntil(async () => (await menuTitles()).length === 0, { timeout: 3000, interval: 100, timeoutMsg: 'メニューが閉じない' })
  }
}

async function helpersNow(): Promise<{ picker: number; suggest: number; panel: number }> {
  return browser.execute(() => {
    const w = window as unknown as MwWin
    return {
      picker: w.mwqa('[data-testid="mw-picker"]').length,
      suggest: w.mwqa('[data-testid="mw-suggest"]').length,
      panel: w.mwqa('[data-testid="mw-panel"]').length,
    }
  })
}

async function closeHelpers(): Promise<void> {
  const h = await helpersNow()
  if (h.picker + h.suggest + h.panel > 0) {
    // プロパティパネルは、どこにフォーカスがあっても Esc で閉じる決まりは TASK-76 なので、ここでは取り消しのボタンで閉じる
    await browser.execute(() => {
      const b = (window as unknown as MwWin).mwq('.mw-panel-cancel') as HTMLElement | null
      b?.click()
      return null
    })
    await browser.keys(['Escape'])
    await browser.pause(500)
    const left = await helpersNow()
    if (left.picker + left.suggest + left.panel > 0) {
      // フォーカスがエディタの外にあると Esc が届かない（TASK-76 で直す）ので、エディタに戻してもう一度押す
      await browser.execute(() => {
        ;(window as any).app.workspace.activeEditor?.editor.focus()
        return null
      })
      await browser.keys(['Escape'])
    }
    await browser.waitUntil(
      async () => {
        const n = await helpersNow()
        return n.picker + n.suggest + n.panel === 0
      },
      { timeout: 3000, interval: 100, timeoutMsg: '補助・候補が閉じない' },
    )
  }
}

/** メニューが 1 秒間、出ないことを確かめる（出たら false） */
async function noMenuFor1s(): Promise<boolean> {
  try {
    await browser.waitUntil(async () => (await menuTitles()).length > 0, { timeout: 1000, interval: 100 })
    return false
  } catch {
    return true
  }
}

async function setSource(on: boolean): Promise<void> {
  await browser.execute(async (v: boolean) => {
    const leaf = (window as any).app.workspace.activeLeaf
    await leaf.setViewState({ type: 'markdown', state: { ...leaf.view.getState(), mode: 'source', source: v } })
    return null
  }, on)
  await browser.waitUntil(async () => browser.execute((v: boolean) => (window as any).app.workspace.activeLeaf.view.getState().source === v, on), {
    timeout: 3000,
    interval: 100,
  })
}

for (const source of [false, true]) {
  describe(`右クリック（${source ? 'ソースモード' : 'ライブプレビュー'}）`, () => {
    before(async () => {
      await installShadowQuery()
      await writeVaultFile(FILE, TEXT)
      await openFile(FILE)
      await setSource(source)
    })

    after(async () => {
      await closeMenu()
      await closeHelpers()
      await deleteVaultFile(FILE)
    })

    it('ふつうの右クリックでは .menu が出て、先頭が「候補を開く」。選ぶと候補の一覧が開く', async () => {
      await sendContextMenu('task-end', {})
      await browser.waitUntil(async () => (await menuTitles()).length > 0, { timeout: 3000, interval: 100, timeoutMsg: '右クリックのメニューが出ない' })
      const titles = await menuTitles()
      // Obsidian 自身の項目の後ろ（区切りの後）に、mywork の項目の先頭として出る
      expect(titles).toContain('候補を開く')
      expect(titles.indexOf('候補を開く')).toBe(titles.indexOf('プロパティ') - 1)
      await browser.execute(() => {
        const item = Array.from(document.querySelectorAll('.menu .menu-item')).find((e) => (e.querySelector('.menu-item-title')?.textContent ?? '').trim() === '候補を開く') as HTMLElement
        item.click()
        return null
      })
      await browser.waitUntil(async () => (await helpersNow()).suggest > 0, { timeout: 3000, interval: 100, timeoutMsg: '「候補を開く」で一覧が開かない' })
      await closeHelpers()
      await closeMenu()
    })

    it('Ctrl+右クリックでは .menu が出ず、候補の一覧が開く', async () => {
      const prevented = await sendContextMenu('task-end', { ctrl: true })
      expect(prevented).toBe(true)
      await browser.waitUntil(async () => (await helpersNow()).suggest > 0, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+右クリックで候補が開かない' })
      expect(await noMenuFor1s()).toBe(true)
      await closeHelpers()
    })

    it('Ctrl+Shift+右クリックでは .menu が出ず、日時の値の上なら日時ヘルパー、タスクの行ならプロパティパネルが開く', async () => {
      await sendContextMenu('date-value', { ctrl: true, shift: true })
      await browser.waitUntil(async () => (await helpersNow()).picker > 0, { timeout: 3000, interval: 100, timeoutMsg: '日時ヘルパーが開かない' })
      expect(await noMenuFor1s()).toBe(true)
      await closeHelpers()

      await sendContextMenu('task-end', { ctrl: true, shift: true })
      await browser.waitUntil(async () => (await helpersNow()).panel > 0, { timeout: 3000, interval: 100, timeoutMsg: 'プロパティパネルが開かない' })
      expect(await noMenuFor1s()).toBe(true)
      await closeHelpers()
    })
  })
}

describe('Ctrl+右クリックは、エディタの外では何もしない', () => {
  it('エディタの外（タブのヘッダ）への Ctrl+右クリックは preventDefault されず、候補も開かない', async () => {
    await installShadowQuery()
    await writeVaultFile(FILE, TEXT)
    await openFile(FILE)
    const prevented = await browser.execute(() => {
      const el = document.querySelector('.workspace-leaf.mod-active .view-header') as HTMLElement
      const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, ctrlKey: true })
      el.dispatchEvent(ev)
      return ev.defaultPrevented
    })
    await browser.pause(500)
    expect(prevented).toBe(false)
    expect((await helpersNow()).suggest).toBe(0)
    await closeMenu()
    await deleteVaultFile(FILE)
  })
})

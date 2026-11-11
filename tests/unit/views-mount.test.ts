import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest'
import { mount, unmount, flushSync } from 'svelte'
import { CalendarView, type CalendarProps } from 'svelte-calendar-lib'
import { GanttView, type GanttProps } from 'svelte-gantt-lib'
import { KanbanView, type KanbanProps } from 'svelte-kanban-lib'
import { DashboardView, type DashboardProps, type Tab } from 'svelte-dashboard-lib'
import { KINDS } from 'mywork-design-tokens'

// 4 つのビューを、dist から jsdom に mount できるか確かめる（Svelte が 1 つに解決されているか）。
// ビューの部品そのものには props の型がつかないので、各ライブラリの公開の Props 型を satisfies で付ける。

beforeAll(() => {
  // jsdom にない API は、何もしない形を置く
  class NoopObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', NoopObserver)
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
    onchange: null,
  }))
})

const mounted: Record<string, unknown>[] = []
afterEach(() => {
  for (const m of mounted.splice(0)) void unmount(m)
  document.body.innerHTML = ''
})

/** div に mount して、エラーなく要素が 1 つ以上できたことを返す */
function mountInDiv(component: unknown, props: Record<string, unknown>): HTMLElement {
  const target = document.createElement('div')
  document.body.appendChild(target)
  const instance = mount(component as never, { target, props }) as Record<string, unknown>
  mounted.push(instance)
  flushSync()
  return target
}

describe('4 つのビューを mount できる', () => {
  it('CalendarView', () => {
    const props = {
      items: [],
      view: 'week',
      anchorDate: '2026-11-10',
      today: '2026-11-10',
      now: '10:40',
    } satisfies CalendarProps
    const el = mountInDiv(CalendarView, props)
    expect(el.querySelectorAll('*').length).toBeGreaterThan(0)
  })

  it('GanttView', () => {
    const props = {
      rows: [],
      scale: 'day',
      writeTarget: 'plan',
      today: '2026-11-10',
      now: '10:40',
    } satisfies GanttProps
    const el = mountInDiv(GanttView, props)
    expect(el.querySelectorAll('*').length).toBeGreaterThan(0)
  })

  it('KanbanView（カード 1 枚）', () => {
    const props = {
      cards: [{ id: 'k1', title: '見積を取る', state: 'todo', shape: KINDS.quick }],
    } satisfies KanbanProps
    const el = mountInDiv(KanbanView, props)
    expect(el.querySelectorAll('*').length).toBeGreaterThan(0)
    expect(el.textContent).toContain('見積を取る')
  })

  const tabs: Tab[] = ['now', 'board', 'myview', 'weekly']
  for (const tab of tabs) {
    it(`DashboardView（tab: ${tab}）`, () => {
      const props = {
        tab,
        board: {
          projects: [],
          closedCount: 0,
          unowned: [],
          emptyTasks: { count: 0, first: null },
          allCopyText: '',
        },
        now: { reminders: [], today: [], doing: [], doneToday: [] },
        myView: {
          views: [],
          current: '',
          conditions: [],
          candidates: { state: [], kind: [], due: [], project: [], tag: [], person: [], text: [], unknown: [] },
          groups: [],
          quickMode: false,
        },
        weekly: { needMilestone: [], unknowns: [], longCarry: [], unowned: [] },
        sortMode: 'standard',
      } satisfies DashboardProps
      const el = mountInDiv(DashboardView, props)
      expect(el.querySelectorAll('*').length).toBeGreaterThan(0)
    })
  }
})

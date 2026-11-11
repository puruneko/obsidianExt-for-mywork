// 4 つのビューを dist から取り込む入口。ItemView に入れるのは TASK-5・7 以降。
// ここで取り込むので main.js に Svelte が入り、1 つだけであることを tests/unit/bundle.test.ts が確かめる。
import { CalendarView } from 'svelte-calendar-lib'
import { GanttView } from 'svelte-gantt-lib'
import { KanbanView } from 'svelte-kanban-lib'
import { DashboardView } from 'svelte-dashboard-lib'

export const VIEWS = { CalendarView, GanttView, KanbanView, DashboardView }

import { Plugin } from 'obsidian'
import type { TextChange } from 'mywork-md-parser'
import { VIEWS } from './views'
import { mergeSettings, type MyworkSettings } from './settings/settings'
import { Memory } from './settings/memory'
import { IndexService } from './obsidian/index-service'
import { applyToFile } from './obsidian/apply'
import type { PluginData } from './types'

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** プラグインの入口。onload：設定 → 索引。エディタ・ビュー・コマンドなどは TASK-3 以降で足す */
export default class MyworkPlugin extends Plugin {
  // Obsidian の Plugin が持つ settings に、自分の型を付ける（obsidian.d.ts の説明どおり）
  declare settings: MyworkSettings
  index!: IndexService
  memory!: Memory
  private remember: Record<string, unknown> = {}
  private notified: Record<string, string> = {}

  async onload() {
    // ビューの部品をバンドルに入れる（使うのは TASK-5・7）。Svelte が 1 つになることを確かめるため
    void VIEWS

    const data: unknown = await this.loadData()
    const saved = isRecord(data) ? data : {}
    const { settings, errors } = mergeSettings(saved.settings)
    this.settings = settings
    for (const e of errors) console.warn(`mywork: 設定を読めなかった項目（既定のまま）: ${e}`)
    this.remember = isRecord(saved.remember) ? saved.remember : {}
    this.notified = isRecord(saved.notified) ? (saved.notified as Record<string, string>) : {}
    this.memory = new Memory(this.remember, () => void this.saveAll())

    this.index = new IndexService(this.app, () => this.settings)
    await this.index.loadAll()
    this.index.watch()

    console.log('mywork: loaded')
  }

  onunload() {
    this.index?.unwatch()
  }

  /** 設定・覚えておく値・通知の記録を、プラグインのデータにまとめて保存する */
  async saveAll(): Promise<void> {
    const data: PluginData = { settings: this.settings, remember: this.remember, notified: this.notified }
    await this.saveData(data)
  }

  /** md への書き換えの入口（開いていればエディタに当てて Ctrl+Z で戻せる） */
  applyToFile(path: string, changes: TextChange[]): Promise<boolean> {
    return applyToFile(this.app, path, changes)
  }
}

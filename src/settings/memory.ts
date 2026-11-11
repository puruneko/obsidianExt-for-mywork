/**
 * 覚えておく値の入れ物（プラグインのデータの remember の下）。
 * 4 つのビューの memory（get/set）と EditorHost.remember の両方にそのまま渡せる形。
 * 値を変えたら onChange を呼ぶ（プラグインがデータを保存する）。
 */
export class Memory {
  constructor(
    private readonly store: Record<string, unknown>,
    private readonly onChange: () => void,
  ) {}

  get<T = unknown>(key: string): T | undefined {
    return Object.prototype.hasOwnProperty.call(this.store, key) ? (this.store[key] as T) : undefined
  }

  set(key: string, value: unknown): void {
    if (value === undefined) delete this.store[key]
    else this.store[key] = value
    this.onChange()
  }
}

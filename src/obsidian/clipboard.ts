/** クリップボードへ書く（Obsidian の画面で使える方法を順に試す） */
export async function writeClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const electron = (window as unknown as { require?: (m: string) => { clipboard?: { writeText(t: string): void } } }).require?.('electron')
    electron?.clipboard?.writeText(text)
  }
}

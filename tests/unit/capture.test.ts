import { describe, it, expect } from 'vitest'
import { applyChanges } from 'mywork-md-parser'
import { captureChange, captureText, planMemo } from '../../src/features/capture'

describe('すばやく書き留める（captureText・captureChange）', () => {
  it('空の文・空白だけの文は何もしない（null）', () => {
    expect(captureText('# 個人の用事\n', '')).toBeNull()
    expect(captureText('# 個人の用事\n', '  　 '.replace('　', ' '))).toBeNull()
    expect(captureChange('# 見出し\n', '')).toBeNull()
  })

  it('最後が改行のファイルには、そのまま `- [ ] <文>` を足す（前後の空白は除く）', () => {
    expect(captureText('# 個人の用事\n- [ ] 既存\n', ' 牛乳を買う ')).toBe('- [ ] 牛乳を買う')
    expect(applyChanges('# 個人の用事\n- [ ] 既存\n', [captureChange('# 個人の用事\n- [ ] 既存\n', '牛乳を買う')!])).toBe('# 個人の用事\n- [ ] 既存\n- [ ] 牛乳を買う')
  })

  it('最後が改行でないファイルには、改行を足してから足す（いつもファイルの最後。見出しの下には入れない）', () => {
    const before = '# 個人の用事\n- [ ] 既存\n\n# 別の見出し\n- [ ] 最後'
    const after = applyChanges(before, [captureChange(before, '牛乳を買う')!])
    expect(after).toBe(`${before}\n- [ ] 牛乳を買う`)
    // 続けて足しても、行が 1 つずつ並ぶ
    const twice = applyChanges(after, [captureChange(after, '洗剤を買う')!])
    expect(twice.endsWith('\n- [ ] 牛乳を買う\n- [ ] 洗剤を買う')).toBe(true)
  })

  it('ファイルがない（null）・空のときは、`- [ ] <文>` だけの文字にする', () => {
    expect(captureText(null, '牛乳を買う')).toBe('- [ ] 牛乳を買う')
    expect(captureText('', '牛乳を買う')).toBe('- [ ] 牛乳を買う')
  })

  it('文の中の改行は空白 1 つにして、1 行にする', () => {
    expect(captureText('x\n', '1 行目\n2 行目')).toBe('- [ ] 1 行目 2 行目')
  })
})

describe('メモ帳を入れる（planMemo）', () => {
  const text = '- [ ] タスク\n\n次の行\n'

  it('カーソルの行が空なら、その行に 3 行を入れ、カーソルは真ん中の空行', () => {
    // 2 行目（空の行）は 位置 8 から
    const lineFrom = '- [ ] タスク\n'.length
    const { change, cursor } = planMemo(lineFrom, '')
    const after = applyChanges(text, [change])
    expect(after).toBe('- [ ] タスク\n```memo\n\n```\n次の行\n')
    expect(after.slice(0, cursor).endsWith('```memo\n')).toBe(true)
    expect(after.slice(cursor).startsWith('\n```')).toBe(true)
  })

  it('空白だけの行も空として、その行を置き換える', () => {
    const lineFrom = 0
    const { change } = planMemo(lineFrom, '   ')
    expect(applyChanges('   \nあと', [change])).toBe('```memo\n\n```\nあと')
  })

  it('カーソルの行が空でなければ、次の行に 3 行を入れる（行の文字は変えない）', () => {
    const { change, cursor } = planMemo(0, '- [ ] タスク')
    const after = applyChanges(text, [change])
    expect(after).toBe('- [ ] タスク\n```memo\n\n```\n\n次の行\n')
    expect(after.slice(0, cursor)).toBe('- [ ] タスク\n```memo\n')
    expect(after.slice(cursor).startsWith('\n```')).toBe(true)
  })

  it('最後の行（改行なし）の下にも入れられる', () => {
    const { change } = planMemo(0, '最後の行')
    expect(applyChanges('最後の行', [change])).toBe('最後の行\n```memo\n\n```')
  })
})

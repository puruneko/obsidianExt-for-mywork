import { describe, it, expect } from 'vitest'
import { FOLDER_KEYS, folderChoices, folderLabel, normalizeFolderPath, parseRememberedFolder, pathPreview } from '../../src/features/folders'

describe('作るときに選ぶフォルダ', () => {
  it('覚える鍵は 3 つ', () => {
    expect(FOLDER_KEYS).toEqual({ project: 'folder.project', meeting: 'folder.meeting', weekly: 'folder.weekly' })
  })

  it('folderLabel：Vault の直下は（Vault の直下）', () => {
    expect(folderLabel('')).toBe('（Vault の直下）')
    expect(folderLabel('総務/')).toBe('総務/')
  })

  it('normalizeFolderPath：末尾に / をそろえる。空は空', () => {
    expect(normalizeFolderPath('総務')).toBe('総務/')
    expect(normalizeFolderPath('/総務/部/')).toBe('総務/部/')
    expect(normalizeFolderPath('  ')).toBe('')
  })

  it('folderChoices：いちばん上が Vault の直下、あとはパスの順・重なりなし。フォルダがなければ直下だけ', () => {
    expect(folderChoices(['経理', '総務/', '総務'])).toEqual(['', '経理/', '総務/'])
    expect(folderChoices([])).toEqual([''])
  })

  it('parseRememberedFolder：文字だけ受ける', () => {
    expect(parseRememberedFolder('総務')).toBe('総務/')
    expect(parseRememberedFolder('')).toBe('')
    expect(parseRememberedFolder(3)).toBeNull()
    expect(parseRememberedFolder(undefined)).toBeNull()
  })

  it('pathPreview：できるパスの文字', () => {
    expect(pathPreview('総務/イベント.md')).toBe('総務/イベント.md ができます')
  })
})

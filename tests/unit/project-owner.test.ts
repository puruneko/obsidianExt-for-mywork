import { describe, it, expect } from 'vitest'
import { projectOwnerOf } from '../../src/features/project-owner'

describe('projectOwnerOf（TASK-155）', () => {
  it('AC1: H1 のある案件は見出しの持ち主', () => {
    expect(projectOwnerOf({ heading: 3 })).toEqual({ heading: 3 })
    expect(projectOwnerOf({ heading: 0 })).toEqual({ heading: 0 })
  })
  it('AC1: H1 のない案件（ファイル名の案件）はファイルの持ち主', () => {
    expect(projectOwnerOf({ heading: null })).toEqual({ file: true })
  })
})

import { describe, it, expect } from 'vitest'
import { FILE_PROJECT_MILESTONE_MESSAGE, milestoneHeadingOf, projectOwnerOf } from '../../src/features/project-owner'

describe('milestoneHeadingOf（TASK-156。仮定-X5）', () => {
  it('AC4：ファイル名の案件は断りの文（書き込みを起こさない）。H1 の案件は見出しの番号', () => {
    expect(milestoneHeadingOf({ heading: null })).toEqual({ ok: false, message: FILE_PROJECT_MILESTONE_MESSAGE })
    expect(FILE_PROJECT_MILESTONE_MESSAGE).toContain('ファイル名の案件には区切りを足せません')
    expect(milestoneHeadingOf({ heading: 2 })).toEqual({ ok: true, heading: 2 })
  })
})

describe('projectOwnerOf（TASK-155）', () => {
  it('AC1: H1 のある案件は見出しの持ち主', () => {
    expect(projectOwnerOf({ heading: 3 })).toEqual({ heading: 3 })
    expect(projectOwnerOf({ heading: 0 })).toEqual({ heading: 0 })
  })
  it('AC1: H1 のない案件（ファイル名の案件）はファイルの持ち主', () => {
    expect(projectOwnerOf({ heading: null })).toEqual({ file: true })
  })
})

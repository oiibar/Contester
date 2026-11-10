import {
  clearDraft,
  draftKey,
  loadDraft,
  loadLanguage,
  saveDraft,
  saveLanguage,
} from '@/lib/drafts'

beforeEach(() => localStorage.clear())

describe('draftKey', () => {
  it('is per problem and language', () => {
    expect(draftKey(7, 'python')).toBe('contester:draft:7:python')
    expect(draftKey(7, 'cpp')).not.toBe(draftKey(7, 'python'))
    expect(draftKey(8, 'python')).not.toBe(draftKey(7, 'python'))
  })
})

describe('drafts', () => {
  it('saves, loads and clears', () => {
    saveDraft(7, 'python', 'print(1)')
    expect(loadDraft(7, 'python')).toBe('print(1)')
    expect(loadDraft(7, 'java')).toBeNull()
    clearDraft(7, 'python')
    expect(loadDraft(7, 'python')).toBeNull()
  })

  it('skips drafts over 64 KB', () => {
    saveDraft(7, 'python', 'x'.repeat(64 * 1024 + 1))
    expect(loadDraft(7, 'python')).toBeNull()
  })

  it('survives a throwing localStorage', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied')
    })
    expect(loadDraft(1, 'python')).toBeNull()
    expect(loadLanguage()).toBeNull()
    spy.mockRestore()
  })
})

describe('language preference', () => {
  it('remembers only known languages', () => {
    saveLanguage('java')
    expect(loadLanguage()).toBe('java')
    localStorage.setItem('contester:language', 'cobol')
    expect(loadLanguage()).toBeNull()
  })
})

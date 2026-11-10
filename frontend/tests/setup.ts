import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { resetToasts } from '@/lib/toast'

// jsdom has no showModal/close; emulate the open attribute.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
}

// RTK Query builds a Request with jsdom's AbortSignal, which Node's (undici)
// Request rejects. Tests don't abort requests, so drop the signal.
const NodeRequest = globalThis.Request
class TestRequest extends NodeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(input, init ? { ...init, signal: undefined } : init)
  }
}
globalThis.Request = TestRequest as typeof Request

afterEach(() => {
  cleanup()
  resetToasts()
  localStorage.clear()
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

// An error whose `code` is safe to show in the browser.
export class AppError extends Error {
  constructor(code, status = 502, detail = '') {
    super(detail ? `${code}: ${detail}` : code)
    this.code = code
    this.status = status
  }
}

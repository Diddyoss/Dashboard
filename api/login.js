import { clearedCookie, passcodeMatches, sessionCookie } from './_lib/auth.js'
import { errorResponse, json } from './_lib/http.js'
import { AppError } from './_lib/errors.js'

const FAILURE_DELAY_MS = 1000

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null)
    if (!passcodeMatches(body?.passcode)) {
      await new Promise((resolve) => setTimeout(resolve, FAILURE_DELAY_MS))
      throw new AppError('wrong_passcode', 401)
    }
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie() })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function DELETE() {
  return json({ ok: true }, 200, { 'Set-Cookie': clearedCookie() })
}

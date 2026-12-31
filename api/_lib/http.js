import { AppError } from './errors.js'
import { isSignedIn } from './auth.js'
import { isDateKey, daysBetween } from './dates.js'

export function json(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
}

export function errorResponse(error) {
  if (error instanceof AppError) {
    if (error.status >= 500) console.error(error.message)
    return json({ error: error.code }, error.status)
  }
  console.error(error)
  return json({ error: 'server_error' }, 500)
}

// The server runs in UTC, so the browser says what "today" is. Every real time
// zone is within a day of UTC; anything further off is not today.
function readDate(url) {
  const date = url.searchParams.get('date')
  const utcToday = new Date().toISOString().slice(0, 10)
  if (!isDateKey(date) || Math.abs(daysBetween(date, utcToday)) > 1) throw new AppError('bad_date', 400)
  return date
}

/** Wrap a data route: sign-in check, date parsing and error handling. */
export function dataRoute(handler) {
  return async function GET(request) {
    try {
      if (!isSignedIn(request)) throw new AppError('signed_out', 401)
      const url = new URL(request.url, 'http://localhost')
      return json(await handler({ date: readDate(url), fresh: url.searchParams.get('fresh') === '1' }))
    } catch (error) {
      return errorResponse(error)
    }
  }
}

// Lets `npm run dev` serve the Vercel functions in /api, so no CLI is needed.
import { existsSync } from 'node:fs'
import { join } from 'node:path'

export default function apiPlugin() {
  return {
    name: 'local-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const name = /^\/api\/([a-z]+)(?:\?|$)/.exec(req.url)?.[1]
        const file = name && join(server.config.root, 'api', `${name}.js`)
        if (!file || !existsSync(file)) return next()
        try {
          const handler = (await server.ssrLoadModule(file))[req.method]
          if (!handler) { res.statusCode = 405; return res.end() }
          const chunks = []
          for await (const chunk of req) chunks.push(chunk)
          const response = await handler(new Request(`http://localhost${req.url}`, {
            method: req.method,
            headers: Object.entries(req.headers).filter(([, v]) => typeof v === 'string'),
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          }))
          res.statusCode = response.status
          response.headers.forEach((value, key) => res.setHeader(key, value))
          res.end(await response.text())
        } catch (error) {
          if (error.code !== 'ECONNRESET') next(error) // otherwise the browser cancelled
        }
      })
    },
  }
}

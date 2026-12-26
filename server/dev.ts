// API untuk `npm run dev`, dengan database lokal di folder .data
import type { Plugin } from 'vite'

export const devApi = (): Plugin => ({
  name: 'dev-api',
  apply: 'serve',
  configureServer(server) {
    let db: Promise<{ query: (text: string, params?: any[]) => Promise<{ rows: any[] }> }> | undefined
    const open = async () => {
      const { PGlite } = await import('@electric-sql/pglite')
      const { SCHEMA } = await server.ssrLoadModule('/server/schema.ts')
      const pg = await PGlite.create('.data')
      for (const statement of SCHEMA) await pg.query(statement)
      return pg
    }
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith('/api/')) return next()
      try {
        const pg = await (db ??= open())
        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk as Buffer)
        const { handle } = await server.ssrLoadModule('/server/app.ts')
        const out: Response = await handle(
          new Request(`http://${req.headers.host}${req.url}`, {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          }),
          async (text: string, params?: any[]) => (await pg.query(text, params)).rows,
        )
        res.writeHead(out.status, Object.fromEntries(out.headers))
        res.end(await out.text())
      } catch (err) {
        console.error(err)
        res.writeHead(500, { 'content-type': 'application/json' }).end('{"error":"Server sedang bermasalah."}')
      }
    })
  },
})

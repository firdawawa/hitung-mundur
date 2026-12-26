import { neon } from '@neondatabase/serverless'
import { handle } from './app.js'

export default {
  async fetch(req: Request) {
    try {
      const url = process.env.DATABASE_URL
      if (!url) throw new Error('DATABASE_URL belum diisi')
      const sql = neon(url)
      return await handle(req, (text, params) => sql.query(text, params) as Promise<any[]>)
    } catch (err) {
      console.error(err)
      return Response.json({ error: 'Server sedang bermasalah. Coba lagi sebentar lagi.' }, { status: 500 })
    }
  },
}

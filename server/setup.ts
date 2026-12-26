// Membuat tabel di database: npm run db:setup
import { neon } from '@neondatabase/serverless'
import { SCHEMA } from './schema.ts'

const sql = neon(process.env.DATABASE_URL!)
for (const statement of SCHEMA) await sql.query(statement)
console.log('Tabel siap.')

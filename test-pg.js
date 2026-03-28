import 'dotenv/config'
import pg from 'pg'

console.log("Testing native PG connection...")
const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
})

async function main() {
  try {
    console.log("Connecting...")
    await client.connect()
    console.log("Connected!")
    const res = await client.query('SELECT NOW()')
    console.log("Current time from DB:", res.rows[0].now)
    await client.end()
  } catch (err) {
    console.error("PG connection failed:", err)
    process.exit(1)
  }
}

main()

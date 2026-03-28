import { Client } from 'pg'
const url = "postgresql://postgres.flqtoaadkqgwutmxqtum:Lenovo10012110@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true"
const client = new Client({ connectionString: url })
client.connect().then(() => { console.log("YAY"); process.exit(0) }).catch(e => { console.error(e.message); process.exit(1) })

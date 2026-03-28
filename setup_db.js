const { Client } = require('pg');

const DATABASE_URL = "postgresql://postgres.flqtoaadkqgwutmxqtum:Lenovo10012110@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true";

async function setup() {
  const client = new Client({ connectionString: DATABASE_URL });
  try {
    await client.connect();
    console.log("Connected to Supabase!");

    // Create Tenant
    const tenantRes = await client.query(`
      INSERT INTO tenants (id, name, slug, "primaryColor", currency, "createdAt", "updatedAt")
      VALUES ('cl_tenant_001', 'Burger Republic', 'burger-republic', '#E85D26', 'RSD', NOW(), NOW())
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id;
    `);
    const tenantId = tenantRes.rows[0].id;
    console.log("Tenant 'burger-republic' is ready.");

    // Create Staff
    await client.query(`
      INSERT INTO staff (id, "tenantId", name, email, password, role, "createdAt", "updatedAt")
      VALUES ('cl_staff_001', $1, 'Glavni Administrator', 'admin@burgerrepublic.com', 'password123', 'SUPER_ADMIN', NOW(), NOW())
      ON CONFLICT (email, "tenantId") DO NOTHING;
    `, [tenantId]);
    console.log("Admin user 'admin@burgerrepublic.com' is ready. Password: password123");

    console.log("\nDATABASE IS LIVE AND SEEDED! 🚀");
  } catch (err) {
    console.error("Setup failed:", err.message);
  } finally {
    await client.end();
  }
}

setup();

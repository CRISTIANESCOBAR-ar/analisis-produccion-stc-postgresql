const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../..');
require(path.join(root, 'backend/node_modules/dotenv')).config({ path: path.join(root, 'backend/.env'), quiet: true });
const { Client } = require(path.join(root, 'node_modules/pg'));
const client = new Client({ host: process.env.PG_HOST || 'localhost', port: process.env.PG_PORT || 5433, database: process.env.PG_DATABASE || 'stc_produccion', user: process.env.PG_USER || 'stc_user', password: process.env.PG_PASSWORD, connectionTimeoutMillis: 10000 });
(async () => {
  try {
    await client.connect();
    await client.query('BEGIN READ ONLY');
    await client.query("SET LOCAL statement_timeout = '90s'");
    const sql = fs.readFileSync(path.resolve(__dirname, process.argv[2]), 'utf8');
    const result = await client.query(sql);
    const data = Array.isArray(result) ? result.map(r => r.rows) : result.rows;
    fs.writeFileSync(path.resolve(__dirname, process.argv[3] || 'resultado.json'), JSON.stringify(data, null, 2));
    console.log(process.env.ANALISIS_RESUMEN ? JSON.stringify(Array.isArray(result) ? result.map(r => ({filas:r.rows.length})) : {filas:result.rows.length}) : JSON.stringify(data, null, 2));
    await client.query('ROLLBACK');
  } catch (e) { console.error(e.message); process.exitCode = 1; }
  finally { await client.end(); }
})();

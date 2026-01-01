import pg from "pg";

const { Pool } = pg;

export const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10
});

// Imposta search_path una volta per connessione
pool.on("connect", (client) => {
    client.query("SET search_path TO gis, public;");
});

import "dotenv/config";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import { pool } from "./db.js";
import { parkingRouter } from "./routes/parking.js";
import { kpiRouter } from "./routes/kpi.js";
import { exportRouter } from "./routes/export.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.get("/health", async (req, res) => {
    const r = await pool.query("SELECT 1 AS ok;");
    res.json({ ok: true, db: r.rows[0].ok === 1 });
});

app.use("/", parkingRouter);
app.use("/", kpiRouter);
app.use("/", exportRouter);

// Error handler unico
app.use((err, req, res, next) => {
    const status = err.status ?? 500;
    res.status(status).json({
        error: err.message ?? "Internal error",
        details: err.details ?? undefined
    });
});

const port = process.env.PORT ?? 3000;
app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
});

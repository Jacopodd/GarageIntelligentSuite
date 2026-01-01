import express from "express";
import { pool } from "../db.js";
import { parseOrThrow, searchSchema } from "../utils/validate.js";
import { featureCollection, featureFromRow } from "../utils/geojson.js";

export const exportRouter = express.Router();

exportRouter.get("/export", async (req, res, next) => {
    try {
        const format = (req.query.format ?? "geojson").toString().toLowerCase();
        const q = parseOrThrow(searchSchema, req.query);

        const feePattern = q.fee ? `%${q.fee}%` : null;
        const typeValue = q.type ?? null;

        // includo anche punto rappresentativo per CSV
        const sql = `
      WITH base AS (
        SELECT *
        FROM gis.fn_parking_within_radius($1, $2, $3, $4, $5)
      )
      SELECT
        b.id, b.name, b.parking, b.fee, b.dist_m,
        ST_AsGeoJSON(b.geom)::json AS geometry,
        ST_X(ST_PointOnSurface(b.geom)) AS lon,
        ST_Y(ST_PointOnSurface(b.geom)) AS lat
      FROM base b
      WHERE ($6::text IS NULL OR COALESCE(b.fee,'') ILIKE $6)
        AND ($7::text IS NULL OR b.parking = $7)
      ORDER BY b.dist_m;
    `;

        const { rows } = await pool.query(sql, [
            q.lon, q.lat, q.r, q.exclude_restricted, q.limit,
            feePattern,
            typeValue
        ]);

        if (format === "csv") {
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader("Content-Disposition", "attachment; filename=\"parking_export.csv\"");

            const header = "id,name,parking,fee,dist_m,lon,lat\n";
            const lines = rows.map(r => {
                const esc = (v) => {
                    if (v === null || v === undefined) return "";
                    const s = String(v).replaceAll('"', '""');
                    return `"${s}"`;
                };
                return [
                    r.id,
                    esc(r.name),
                    esc(r.parking),
                    esc(r.fee),
                    r.dist_m,
                    r.lon,
                    r.lat
                ].join(",");
            });

            res.send(header + lines.join("\n"));
            return;
        }

        // default geojson
        const features = rows.map(r => {
            // per GeoJSON non serve lon/lat separati: rimangono come proprietà utili
            return featureFromRow(r);
        });
        res.json(featureCollection(features));
    } catch (e) {
        next(e);
    }
});

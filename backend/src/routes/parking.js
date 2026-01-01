import express from "express";
import { pool } from "../db.js";
import { featureCollection, featureFromRow } from "../utils/geojson.js";
import { parseOrThrow, nearestSchema, searchSchema } from "../utils/validate.js";

export const parkingRouter = express.Router();

/**
 * GET /nearest?lat=&lon=&exclude_restricted=
 * Ritorna 1 parcheggio (FeatureCollection con 1 feature)
 */
parkingRouter.get("/nearest", async (req, res, next) => {
    try {
        const q = parseOrThrow(nearestSchema, req.query);

        const sql = `
      SELECT
        id,
        name,
        parking,
        fee,
        ST_AsGeoJSON(geom)::json AS geometry
      FROM gis.fn_parking_nearest($1, $2, $3)
    `;
        const { rows } = await pool.query(sql, [q.lon, q.lat, q.exclude_restricted]);

        const features = rows.map(r => featureFromRow(r));
        res.json(featureCollection(features));
    } catch (e) {
        next(e);
    }
});


/**
 * GET /search?lat=&lon=&r=&fee=&type=&ev=&exclude_restricted=&limit=&ev_r=
 * - chiama fn_parking_within_radius
 * - filtra fee/type opzionali
 * - ev=true => richiede almeno una colonnina entro ev_r
 */
parkingRouter.get("/search", async (req, res, next) => {
    try {
        const q = parseOrThrow(searchSchema, req.query);

        const feePattern = q.fee ? `%${q.fee}%` : null;
        const typeValue = q.type ?? null;

        const sql = `
      WITH base AS (
        SELECT *
        FROM gis.fn_parking_within_radius($1, $2, $3, $4, $5)
      )
      SELECT
        b.id,
        b.name,
        b.parking,
        b.fee,
        b.dist_m,
        ST_AsGeoJSON(b.geom)::json AS geometry,
        CASE
          WHEN $9 = false THEN NULL
          ELSE (
            SELECT MIN(ST_Distance(b.geom::geography, e.geom::geography))
            FROM gis.ev_charger e
            WHERE ST_DWithin(b.geom::geography, e.geom::geography, $6)
          )
        END AS ev_dist_m
      FROM base b
      WHERE ($7::text IS NULL OR COALESCE(b.fee,'') ILIKE $7)
        AND ($8::text IS NULL OR b.parking = $8)
        AND ($9::boolean = false OR EXISTS (
          SELECT 1
          FROM gis.ev_charger e
          WHERE ST_DWithin(b.geom::geography, e.geom::geography, $6)
        ))
      ORDER BY b.dist_m;
    `;

        const params = [
            q.lon, q.lat, q.r, q.exclude_restricted, q.limit,
            q.ev_r,
            feePattern,
            typeValue,
            q.ev
        ];

        const { rows } = await pool.query(sql, params);
        const features = rows.map(r => featureFromRow(r));

        res.json(featureCollection(features));
    } catch (e) {
        next(e);
    }
});

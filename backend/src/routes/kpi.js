import express from "express";
import { pool } from "../db.js";
import { featureCollection, featureFromRow } from "../utils/geojson.js";

export const kpiRouter = express.Router();

/**
 * GET /kpi/districts
 * FeatureCollection dei distretti con n_parking
 */
kpiRouter.get("/kpi/districts", async (req, res, next) => {
    try {
        const sql = `
      SELECT
        d.id AS district_id,
        d.name AS district_name,
        COALESCE(k.n_parking, 0) AS n_parking,
        ST_AsGeoJSON(d.geom)::json AS geometry
      FROM gis.district d
      LEFT JOIN gis.v_kpi_parking_by_district k
        ON k.district_id = d.id
      ORDER BY n_parking DESC;
    `;
        const { rows } = await pool.query(sql);
        const features = rows.map(r => featureFromRow(r));
        res.json(featureCollection(features));
    } catch (e) {
        next(e);
    }
});

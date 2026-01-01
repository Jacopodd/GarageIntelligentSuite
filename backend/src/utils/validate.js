import { z } from "zod";

export const nearestSchema = z.object({
    lat: z.coerce.number().min(-90).max(90),
    lon: z.coerce.number().min(-180).max(180),
    exclude_restricted: z.coerce.boolean().optional().default(false)
});

export const searchSchema = z.object({
    lat: z.coerce.number().min(-90).max(90),
    lon: z.coerce.number().min(-180).max(180),
    r: z.coerce.number().min(1).max(10000).default(500),        // metri
    limit: z.coerce.number().min(1).max(200).default(50),
    exclude_restricted: z.coerce.boolean().optional().default(false),
    fee: z.string().optional(),
    type: z.string().optional(),
    ev: z.coerce.boolean().optional().default(false),
    ev_r: z.coerce.number().min(1).max(2000).default(250)       // metri
});

export function parseOrThrow(schema, query) {
    const res = schema.safeParse(query);
    if (!res.success) {
        const details = res.error.issues.map(i => ({ path: i.path.join("."), message: i.message }));
        const err = new Error("Invalid query parameters");
        err.status = 400;
        err.details = details;
        throw err;
    }
    return res.data;
}

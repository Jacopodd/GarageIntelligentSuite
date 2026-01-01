export function featureFromRow(row, geometryField = "geometry") {
    const geometry = row[geometryField] ?? null;

    // Rimuovi geometry dal set properties
    const { [geometryField]: _g, ...properties } = row;

    return {
        type: "Feature",
        geometry,
        properties
    };
}

export function featureCollection(features) {
    return { type: "FeatureCollection", features };
}

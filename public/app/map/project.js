// Equirectangular projection shared by the map view and scripts/build-world.js.
export const SCALE = 4;
export const LAT_MAX = 84;
export const LAT_MIN = -58;
export const WIDTH = 360 * SCALE;
export const HEIGHT = (LAT_MAX - LAT_MIN) * SCALE;

export const project = (lat, lng) => ({ x: (lng + 180) * SCALE, y: (LAT_MAX - lat) * SCALE });
export const unproject = (x, y) => ({ lat: LAT_MAX - y / SCALE, lng: x / SCALE - 180 });

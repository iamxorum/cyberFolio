// Routes are trimmed this far from both ends so a public trace never points at the front door.
const ROUTE_TRIM_M = 300;
const ROUTE_MIN_M = 1500;
const ROUTE_MAX_POINTS = 120;

export interface RoutePath {
  d: string;
  /** Where the visible trace begins and ends (the real start and end are trimmed off). */
  start: [number, number];
  end: [number, number];
}

// Google's encoded polyline format: 5-decimal lat/lng deltas packed into base-64-ish chunks.
function decodePolyline(encoded: string): [number, number][] {
  const points: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    lat += next();
    lng += next();
    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

// Turns a polyline into a bare SVG path: trimmed at both ends, projected flat, scaled into 0-100.
// Nothing that locates the run (coordinates, bounding box, scale) leaves the server.
export function routePath(encoded?: string | null): RoutePath | null {
  if (!encoded) return null;
  const points = decodePolyline(encoded);
  if (points.length < 10) return null;

  const meanLat = points.reduce((sum, [lat]) => sum + lat, 0) / points.length;
  const kx = Math.cos((meanLat * Math.PI) / 180);
  const metres = points.map(([lat, lng]) => [lng * kx * 111_320, lat * 110_540] as const);

  const along = [0];
  for (let i = 1; i < metres.length; i++) {
    along.push(along[i - 1] + Math.hypot(metres[i][0] - metres[i - 1][0], metres[i][1] - metres[i - 1][1]));
  }
  const total = along[along.length - 1];
  if (total < ROUTE_MIN_M) return null;

  const kept = metres.filter((_, i) => along[i] >= ROUTE_TRIM_M && total - along[i] >= ROUTE_TRIM_M);
  if (kept.length < 5) return null;

  const stride = Math.ceil(kept.length / ROUTE_MAX_POINTS);
  const sampled = kept.filter((_, i) => i % stride === 0 || i === kept.length - 1);

  const xs = sampled.map(([x]) => x);
  const ys = sampled.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY);
  if (span <= 0) return null;

  const scale = 88 / span;
  const offsetX = (100 - (Math.max(...xs) - minX) * scale) / 2;
  const offsetY = (100 - (Math.max(...ys) - minY) * scale) / 2;
  const flat = sampled.map(([x, y]): [number, number] => [
    Math.round((offsetX + (x - minX) * scale) * 10) / 10,
    Math.round((100 - offsetY - (y - minY) * scale) * 10) / 10,
  ]);
  return {
    d: flat.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(''),
    start: flat[0],
    end: flat[flat.length - 1],
  };
}

export type IssPosition = {
  latitude: number;
  longitude: number;
  altitudeKm: number;
  velocityKmh: number;
  timestamp: number;
  visibility?: string;
};

export type Earthquake = {
  id: string;
  magnitude: number;
  place: string;
  time: number;
  latitude: number;
  longitude: number;
  depthKm: number | null;
  url?: string;
};

export type Launch = {
  id: string;
  name: string;
  provider: string;
  pad: string;
  location: string;
  net: string;
  status?: string;
};

const ISS_URL = "https://api.wheretheiss.at/v1/satellites/25544";
const USGS_ALL_DAY_URL =
  "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";
const LAUNCHES_URL =
  "https://ll.thespacedevs.com/2.2.0/launches/upcoming/?limit=8&mode=list";

// Three.js SphereGeometry maps the equirectangular texture so that
// longitude 0 sits on +X and 90°E sits on −Z. The conversion below therefore
// needs no extra longitude offset for /textures/2k_earth_daymap.jpg.
export const EARTH_TEXTURE_LONGITUDE_OFFSET_DEGREES = 0;

export function latLonToVector3(
  latitude: number,
  longitude: number,
  radius: number,
  longitudeOffsetDegrees = EARTH_TEXTURE_LONGITUDE_OFFSET_DEGREES,
): [number, number, number] {
  const phi = (latitude * Math.PI) / 180;
  const lambda = ((longitude + longitudeOffsetDegrees) * Math.PI) / 180;
  return [
    radius * Math.cos(phi) * Math.cos(lambda),
    radius * Math.sin(phi),
    -radius * Math.cos(phi) * Math.sin(lambda),
  ];
}

export function formatCountdown(netIso: string, nowMs = Date.now()): string {
  const target = Date.parse(netIso);
  if (!Number.isFinite(target)) return "time TBC";
  const diff = target - nowMs;
  if (diff <= 0) return "window open / awaiting update";
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `T- ${days}d ${hours}h ${minutes}m`;
  return `T- ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function formatUtcTime(timestampMs: number): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(timestampMs));
}

export function formatDateTime(timestampMs: number): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(timestampMs));
}

async function fetchJson<T>(url: string, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: { accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Request failed with ${response.status}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export async function fetchIssPosition(timeoutMs = 8000): Promise<IssPosition> {
  const data = await fetchJson<Record<string, unknown>>(ISS_URL, timeoutMs);
  const latitude = finiteNumber(data.latitude);
  const longitude = finiteNumber(data.longitude);
  const altitudeKm = finiteNumber(data.altitude);
  const velocityKmh = finiteNumber(data.velocity);
  const timestamp = finiteNumber(data.timestamp);
  if (
    latitude === null ||
    longitude === null ||
    altitudeKm === null ||
    velocityKmh === null ||
    timestamp === null
  ) {
    throw new Error("ISS feed returned incomplete data");
  }
  return {
    latitude,
    longitude,
    altitudeKm,
    velocityKmh,
    timestamp: timestamp * 1000,
    visibility: typeof data.visibility === "string" ? data.visibility : undefined,
  };
}

type UsgsFeature = {
  id?: string;
  properties?: {
    mag?: number | null;
    place?: string | null;
    time?: number | null;
    url?: string | null;
  };
  geometry?: {
    coordinates?: [number, number, number?];
  };
};

export async function fetchEarthquakes(
  minMagnitude = Number.NEGATIVE_INFINITY,
  timeoutMs = 8000,
): Promise<Earthquake[]> {
  const data = await fetchJson<{ features?: UsgsFeature[] }>(
    USGS_ALL_DAY_URL,
    timeoutMs,
  );
  const features = Array.isArray(data.features) ? data.features : [];
  return features
    .map((feature, index) => {
      const coordinates = feature.geometry?.coordinates;
      const longitude = finiteNumber(coordinates?.[0]);
      const latitude = finiteNumber(coordinates?.[1]);
      const depthKm = finiteNumber(coordinates?.[2]);
      const magnitude = finiteNumber(feature.properties?.mag);
      const time = finiteNumber(feature.properties?.time);
      if (
        latitude === null ||
        longitude === null ||
        magnitude === null ||
        time === null ||
        magnitude < minMagnitude
      ) {
        return null;
      }
      const quake: Earthquake = {
        id: feature.id ?? `quake-${index}`,
        magnitude,
        place: feature.properties?.place?.trim() || "Unknown location",
        time,
        latitude,
        longitude,
        depthKm,
      };
      const url = feature.properties?.url;
      if (typeof url === "string" && url.length > 0) quake.url = url;
      return quake;
    })
    .filter((quake): quake is Earthquake => quake !== null)
    .sort((a, b) => b.magnitude - a.magnitude);
}

type LaunchLibraryResult = {
  id?: string;
  name?: string;
  net?: string;
  status?: { name?: string } | string;
  launch_service_provider?: { name?: string };
  pad?: {
    name?: string;
    location?: { name?: string };
  };
};

export async function fetchUpcomingLaunches(
  limit = 8,
  timeoutMs = 8000,
): Promise<Launch[]> {
  const url = LAUNCHES_URL.replace("limit=8", `limit=${limit}`);
  const data = await fetchJson<{ results?: LaunchLibraryResult[] }>(url, timeoutMs);
  const results = Array.isArray(data.results) ? data.results : [];
  return results
    .map((launch, index) => {
      const status =
        typeof launch.status === "string" ? launch.status : launch.status?.name;
      return {
        id: launch.id ?? `launch-${index}`,
        name: launch.name?.trim() || "Unnamed mission",
        provider: launch.launch_service_provider?.name?.trim() || "Provider TBC",
        pad: launch.pad?.name?.trim() || "Pad TBC",
        location: launch.pad?.location?.name?.trim() || "Location TBC",
        net: launch.net ?? "",
        status,
      } satisfies Launch;
    })
    .filter((launch) => launch.net.length > 0);
}

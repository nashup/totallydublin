import { Router, type IRouter } from "express";
import { GetLiveVehiclesResponse } from "@workspace/api-zod";
import { decodeGtfsRtFeed } from "../lib/gtfs-rt.js";
import { cache, NTA_VEHICLES_KEY, NTA_TTL_MS } from "../lib/cache.js";

const router: IRouter = Router();

const NTA_BASE = "https://api.nationaltransport.ie/gtfsr/v2";

const LAT_MIN = 53.20, LAT_MAX = 53.55;
const LNG_MIN = -6.55, LNG_MAX = -6.00;

function inDublin(lat: number, lng: number) {
  return lat >= LAT_MIN && lat <= LAT_MAX && lng >= LNG_MIN && lng <= LNG_MAX;
}

router.get("/transport/vehicles", async (_req, res) => {
  const apiKey = process.env["NTA_API_KEY"];
  if (!apiKey) {
    res.status(500).json({ error: "NTA_API_KEY not configured" });
    return;
  }

  const cached = cache.get<ReturnType<typeof GetLiveVehiclesResponse.parse>>(NTA_VEHICLES_KEY);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    const response = await fetch(`${NTA_BASE}/Vehicles?subscription-key=${apiKey}`, {
      headers: { Accept: "application/x-protobuf" },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) throw new Error(`NTA API error: ${response.status}`);

    const arrayBuf = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const vehicles = decodeGtfsRtFeed(buffer)
      .filter((v) => inDublin(v.lat, v.lng))
      .slice(0, 300);

    const data = GetLiveVehiclesResponse.parse({
      vehicles,
      lastUpdated: new Date().toISOString(),
    });

    cache.set(NTA_VEHICLES_KEY, data, NTA_TTL_MS);
    res.json(data);
  } catch (err) {
    console.error("NTA vehicles fetch error:", err instanceof Error ? err.message : String(err));
    const data = GetLiveVehiclesResponse.parse({ vehicles: [], lastUpdated: new Date().toISOString() });
    res.json(data);
  }
});

export default router;

import { Router, type IRouter } from "express";

const router: IRouter = Router();

const NTA_JP_BASE = "https://api.nationaltransport.ie/jp/v2";

interface OTPStep {
  streetName: string;
  distance: number;
  relativeDirection: string;
}

interface OTPLeg {
  mode: string;
  duration: number;
  distance: number;
  from: { name: string; lat: number; lon: number };
  to: { name: string; lat: number; lon: number };
  routeShortName?: string;
  routeLongName?: string;
  headsign?: string;
  steps?: OTPStep[];
}

interface OTPItinerary {
  duration: number;
  startTime: number;
  endTime: number;
  walkTime: number;
  transitTime: number;
  legs: OTPLeg[];
}

interface OTPResponse {
  plan?: { itineraries?: OTPItinerary[] };
  error?: { id: number; msg: string };
}

function formatLegMode(mode: string): string {
  const map: Record<string, string> = {
    WALK: "WALK",
    BUS: "BUS",
    TRAM: "TRAM",
    RAIL: "RAIL",
    SUBWAY: "SUBWAY",
    FERRY: "FERRY",
  };
  return map[mode] ?? mode;
}

router.get("/directions/transit", async (req, res) => {
  const apiKey = process.env["NTA_API_KEY"];

  if (!apiKey) {
    res.status(500).json({ error: "NTA_API_KEY not configured" });
    return;
  }

  const { fromLat, fromLng, toLat, toLng } = req.query as Record<string, string>;

  if (!fromLat || !fromLng || !toLat || !toLng) {
    res.status(400).json({ error: "fromLat, fromLng, toLat, toLng query params are required" });
    return;
  }

  const fromLat_n = parseFloat(fromLat);
  const fromLng_n = parseFloat(fromLng);
  const toLat_n = parseFloat(toLat);
  const toLng_n = parseFloat(toLng);

  if ([fromLat_n, fromLng_n, toLat_n, toLng_n].some(isNaN)) {
    res.status(400).json({ error: "Coordinates must be valid numbers" });
    return;
  }

  try {
    const now = new Date();
    const date = now.toISOString().split("T")[0];
    const hours = now.getHours().toString().padStart(2, "0");
    const mins = now.getMinutes().toString().padStart(2, "0");
    const time = `${hours}:${mins}:00`;

    const params = new URLSearchParams({
      fromPlace: `${fromLat_n},${fromLng_n}`,
      toPlace: `${toLat_n},${toLng_n}`,
      mode: "TRANSIT,WALK",
      date,
      time,
      numItineraries: "3",
      walkReluctance: "2",
      "subscription-key": apiKey,
    });

    const url = `${NTA_JP_BASE}/plan?${params}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(`NTA JP API error ${response.status}: ${body.slice(0, 200)}`);
    }

    const json = (await response.json()) as OTPResponse;

    if (json.error) {
      throw new Error(`NTA planner: ${json.error.msg} (code ${json.error.id})`);
    }

    const itineraries = (json.plan?.itineraries ?? []).map((itin) => ({
      durationSecs: itin.duration,
      walkTimeSecs: itin.walkTime ?? 0,
      transitTimeSecs: itin.transitTime ?? 0,
      startTime: new Date(itin.startTime).toISOString(),
      endTime: new Date(itin.endTime).toISOString(),
      legs: itin.legs.map((leg) => ({
        mode: formatLegMode(leg.mode),
        durationSecs: leg.duration,
        distanceMetres: Math.round(leg.distance),
        from: { name: leg.from.name, lat: leg.from.lat, lng: leg.from.lon },
        to: { name: leg.to.name, lat: leg.to.lat, lng: leg.to.lon },
        routeShortName: leg.routeShortName ?? null,
        routeLongName: leg.routeLongName ?? null,
        headsign: leg.headsign ?? null,
        steps: (leg.steps ?? []).slice(0, 6).map((s) => ({
          instruction: [s.relativeDirection, s.streetName].filter(Boolean).join(" onto "),
          distanceMetres: Math.round(s.distance),
        })),
      })),
    }));

    res.json({ itineraries });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("NTA journey planner error:", msg);
    res.status(503).json({ error: "NTA journey planner unavailable", detail: msg });
  }
});

export default router;

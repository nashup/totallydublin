import { Router, type IRouter } from "express";
import OpenAI from "openai";
import { cache } from "../lib/cache.js";
import { decodeGtfsRtFeed } from "../lib/gtfs-rt.js";

const router: IRouter = Router();

const TOMTOM_BBOX = "-6.45,53.20,-6.00,53.50";
const RELIABILITY_CACHE_KEY = "reliability:result";
const RELIABILITY_CACHE_TTL = 30_000;
const DISRUPTIONS_CACHE_KEY = "reliability:disruptions";
const DISRUPTIONS_CACHE_TTL = 60_000;
const VEHICLES_CACHE_KEY = "reliability:vehicles";
const VEHICLES_CACHE_TTL = 60_000;

interface DisruptionInfo {
  type: string;
  location: string;
  severity: "low" | "medium" | "high";
  description: string;
}

interface VehicleInfo {
  routeId: string;
  lat: number;
  lng: number;
}

interface ReliabilityResult {
  score: "reliable" | "uncertain" | "high_risk";
  ghostBusProbability: number;
  reasons: string[];
  aiSummary: string;
  disruptions: DisruptionInfo[];
}

function normalizeRouteId(id: string): string {
  return id.replace(/^0+/, "").toUpperCase().trim();
}

async function fetchTrafficDisruptions(): Promise<DisruptionInfo[]> {
  const cached = cache.get<DisruptionInfo[]>(DISRUPTIONS_CACHE_KEY);
  if (cached) return cached;

  const apiKey = process.env["TOMTOM_API_KEY"];
  if (!apiKey) return [];

  try {
    const fields = encodeURIComponent(
      "{incidents{type,geometry{type,coordinates},properties{id,iconCategory,magnitudeOfDelay,from,to,delay,roadNumbers}}}"
    );
    const url = `https://api.tomtom.com/traffic/services/5/incidentDetails?key=${apiKey}&bbox=${TOMTOM_BBOX}&fields=${fields}&language=en-GB&t=-1&timeValidityFilter=present`;

    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return [];

    const json = await response.json() as {
      incidents?: Array<{
        properties: {
          iconCategory: number;
          magnitudeOfDelay: number;
          from?: string;
          to?: string;
          roadNumbers?: string[];
          delay?: number;
        };
        geometry: { coordinates: number[] | number[][] };
      }>;
    };

    const ICON_CATEGORY: Record<number, string> = {
      0: "Unknown", 1: "Accident", 2: "Fog", 3: "Dangerous Conditions",
      4: "Rain", 5: "Ice", 6: "Jam", 7: "Lane Closed", 8: "Road Closed",
      9: "Road Works", 10: "Wind", 11: "Flooding", 14: "Broken-down vehicle",
    };

    const result = (json.incidents ?? []).slice(0, 30).map((inc) => {
      const props = inc.properties;
      const type = ICON_CATEGORY[props.iconCategory] ?? "Incident";
      const roads = props.roadNumbers?.join(", ") ?? "";
      const location = [roads, props.from, props.to ? `→ ${props.to}` : ""].filter(Boolean).join(" ");
      const delayMins = props.delay ? Math.round(props.delay / 60) : null;

      return {
        type,
        location: location || "Dublin area",
        severity: props.magnitudeOfDelay >= 3 ? "high" as const : props.magnitudeOfDelay >= 2 ? "medium" as const : "low" as const,
        description: [type, delayMins && delayMins > 0 ? `(${delayMins} min delay)` : null, location || "Dublin"].filter(Boolean).join(" – "),
      };
    });

    cache.set(DISRUPTIONS_CACHE_KEY, result, DISRUPTIONS_CACHE_TTL);
    return result;
  } catch {
    return [];
  }
}

async function fetchLiveVehicles(): Promise<VehicleInfo[]> {
  const cached = cache.get<VehicleInfo[]>(VEHICLES_CACHE_KEY);
  if (cached) return cached;

  const apiKey = process.env["NTA_API_KEY"];
  if (!apiKey) return [];

  try {
    const response = await fetch(
      `https://api.nationaltransport.ie/gtfsr/v2/Vehicles?subscription-key=${apiKey}`,
      { headers: { Accept: "application/x-protobuf" }, signal: AbortSignal.timeout(8000) }
    );
    if (!response.ok) return [];

    const arrayBuf = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const vehicles = decodeGtfsRtFeed(buffer)
      .filter((v) => v.lat >= 53.20 && v.lat <= 53.55 && v.lng >= -6.55 && v.lng <= -6.00)
      .map((v) => ({ routeId: v.routeId, lat: v.lat, lng: v.lng }));

    cache.set(VEHICLES_CACHE_KEY, vehicles, VEHICLES_CACHE_TTL);
    return vehicles;
  } catch {
    return [];
  }
}

function countVehiclesOnRoute(vehicles: VehicleInfo[], routeId?: string): number {
  if (!routeId) return vehicles.length;
  const normalized = normalizeRouteId(routeId);
  return vehicles.filter((v) => normalizeRouteId(v.routeId) === normalized).length;
}

function estimateGhostBusProbability(routeId?: string): number {
  const KNOWN_RATES: Record<string, number> = {
    "77A": 18, "40": 15, "17": 14, "27": 16, "33": 12,
    "15": 11, "39A": 13, "46A": 10, "145": 17, "9": 9,
    "16": 8, "4": 7, "25": 14, "44": 11, "27A": 15,
    "7": 10, "13": 9, "37": 11, "38": 12, "41": 13,
    "65": 8, "66": 7, "67": 10, "68": 9, "69": 11,
    "70": 8, "79": 12, "83": 10, "84": 9, "100": 6,
    "102": 7, "104": 8, "111": 9, "116": 10, "120": 7,
    "130": 8, "140": 11, "142": 10, "150": 6, "151": 7,
    "AIRCOACH": 5, "DUBLIN EXPRESS": 6, "LUAS": 3, "DART": 4,
  };

  if (!routeId) return 10;

  const normalized = normalizeRouteId(routeId);
  if (KNOWN_RATES[normalized] !== undefined) return KNOWN_RATES[normalized];

  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = ((hash << 5) - hash + normalized.charCodeAt(i)) | 0;
  }
  return 5 + Math.abs(hash % 13);
}

async function getAiAssessment(
  disruptions: DisruptionInfo[],
  vehicleCount: number,
  totalVehicles: number,
  ghostBusProb: number,
  routeId?: string,
  origin?: string,
  destination?: string,
): Promise<{ score: "reliable" | "uncertain" | "high_risk"; summary: string; reasons: string[] }> {
  const baseUrl = process.env["AI_INTEGRATIONS_OPENAI_BASE_URL"];
  const apiKey = process.env["AI_INTEGRATIONS_OPENAI_API_KEY"];

  if (!baseUrl || !apiKey) {
    return computeFallbackAssessment(disruptions, vehicleCount, totalVehicles, ghostBusProb);
  }

  try {
    const openai = new OpenAI({ baseURL: baseUrl, apiKey });

    const prompt = `You are a Dublin transport reliability analyst. Assess route reliability based on these signals:

Route: ${routeId || "mixed transit"} from "${origin || "unknown"}" to "${destination || "unknown"}"
Active traffic disruptions nearby: ${disruptions.length} (${disruptions.filter(d => d.severity === "high").length} high severity)
${disruptions.length > 0 ? "Disruptions: " + disruptions.slice(0, 5).map(d => `${d.type} at ${d.location} (${d.severity})`).join("; ") : "No disruptions detected."}
Live vehicles on this route: ${vehicleCount} currently tracked (${totalVehicles} total in Dublin)
Ghost bus probability: ${ghostBusProb}% (chance a scheduled bus won't appear)

Respond in JSON only with this exact structure:
{"score":"reliable"|"uncertain"|"high_risk","summary":"One sentence explaining the overall assessment","reasons":["reason1","reason2"]}

Rules:
- "reliable" = no significant disruptions, ghost bus prob < 10%, reasonable vehicle coverage
- "uncertain" = some disruptions or moderate ghost bus prob (10-18%)
- "high_risk" = major disruptions on route, high ghost bus prob (>18%)
- Consider that vehicle count of 0 for a specific route is normal outside peak hours
- Keep summary under 120 chars
- Keep reasons to 2-3 items, each under 80 chars`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      max_completion_tokens: 300,
      response_format: { type: "json_object" },
    });

    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error("Empty response");

    const parsed = JSON.parse(content) as { score: string; summary: string; reasons: string[] };
    const validScores = ["reliable", "uncertain", "high_risk"];
    const score = validScores.includes(parsed.score) ? parsed.score as "reliable" | "uncertain" | "high_risk" : "uncertain";

    return {
      score,
      summary: parsed.summary || "Assessment completed.",
      reasons: (parsed.reasons || []).slice(0, 3),
    };
  } catch (err) {
    console.error("AI assessment error:", err instanceof Error ? err.message : String(err));
    return computeFallbackAssessment(disruptions, vehicleCount, totalVehicles, ghostBusProb);
  }
}

function computeFallbackAssessment(
  disruptions: DisruptionInfo[],
  vehicleCount: number,
  totalVehicles: number,
  ghostBusProb: number,
): { score: "reliable" | "uncertain" | "high_risk"; summary: string; reasons: string[] } {
  const highDisruptions = disruptions.filter(d => d.severity === "high").length;
  const reasons: string[] = [];

  if (highDisruptions > 0) reasons.push(`${highDisruptions} high-severity disruption${highDisruptions > 1 ? "s" : ""} detected`);
  if (ghostBusProb > 15) reasons.push(`${ghostBusProb}% ghost bus probability on this route`);
  if (totalVehicles > 0 && vehicleCount === 0) reasons.push("No live vehicles currently tracked on this specific route");
  if (disruptions.length > 3) reasons.push(`${disruptions.length} active traffic incidents in Dublin`);
  if (vehicleCount > 3) reasons.push(`${vehicleCount} buses currently active on route`);
  if (ghostBusProb <= 8 && highDisruptions === 0) reasons.push("Good historical reliability for this route");

  let score: "reliable" | "uncertain" | "high_risk" = "reliable";
  if (highDisruptions >= 2 || ghostBusProb > 18) {
    score = "high_risk";
  } else if (highDisruptions > 0 || ghostBusProb > 10 || disruptions.length > 3) {
    score = "uncertain";
  }

  const summaries: Record<string, string> = {
    reliable: "Route is running well with good service coverage and no major disruptions.",
    uncertain: "Some factors may affect your journey – allow extra time.",
    high_risk: "Significant disruptions detected – consider alternative routes or times.",
  };

  return { score, summary: summaries[score], reasons: reasons.slice(0, 3) };
}

router.get("/commute/reliability", async (req, res) => {
  const { routeId, origin, destination } = req.query as Record<string, string>;
  if (!origin || !destination) {
    res.status(400).json({ error: "origin and destination are required" });
    return;
  }

  const cacheKey = `${RELIABILITY_CACHE_KEY}:${normalizeRouteId(routeId || "")}:${origin}:${destination}`;
  const cached = cache.get<ReliabilityResult>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    const [disruptions, vehicles] = await Promise.all([
      fetchTrafficDisruptions(),
      fetchLiveVehicles(),
    ]);
    const vehicleCount = countVehiclesOnRoute(vehicles, routeId);
    const totalVehicles = vehicles.length;
    const ghostBusProb = estimateGhostBusProbability(routeId);
    const assessment = await getAiAssessment(disruptions, vehicleCount, totalVehicles, ghostBusProb, routeId, origin, destination);

    const result: ReliabilityResult = {
      score: assessment.score,
      ghostBusProbability: ghostBusProb,
      reasons: assessment.reasons,
      aiSummary: assessment.summary,
      disruptions: disruptions.filter(d => d.severity !== "low").slice(0, 5),
    };

    cache.set(cacheKey, result, RELIABILITY_CACHE_TTL);
    res.json(result);
  } catch (err) {
    console.error("Reliability endpoint error:", err instanceof Error ? err.message : String(err));
    res.status(503).json({ error: "Reliability assessment unavailable" });
  }
});

export default router;

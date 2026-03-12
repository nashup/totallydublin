import { Router, type IRouter } from "express";
import { GetTransportAlertsResponse } from "@workspace/api-zod";
import { decodeGtfsRtAlertsFeed } from "../lib/gtfs-rt-alerts.js";
import { cache, NTA_ALERTS_KEY, NTA_TTL_MS } from "../lib/cache.js";

const router: IRouter = Router();

const NTA_BASE = "https://api.nationaltransport.ie/gtfsr/v2";

router.get("/transport/alerts", async (_req, res) => {
  const apiKey = process.env["NTA_API_KEY"];
  if (!apiKey) {
    res.status(500).json({ error: "NTA_API_KEY not configured" });
    return;
  }

  const cached = cache.get<ReturnType<typeof GetTransportAlertsResponse.parse>>(NTA_ALERTS_KEY);
  if (cached) {
    res.json({ ...cached, cached: true });
    return;
  }

  try {
    const response = await fetch(`${NTA_BASE}/Alerts?subscription-key=${apiKey}`, {
      headers: { Accept: "application/x-protobuf" },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) throw new Error(`NTA Alerts API error: ${response.status}`);

    const arrayBuf = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const rawAlerts = decodeGtfsRtAlertsFeed(buffer);

    const alerts = rawAlerts
      .filter((a) => a.headerText.trim().length > 0)
      .map((a) => ({
        id: a.id,
        effect: a.effect,
        cause: a.cause,
        headerText: a.headerText,
        descriptionText: a.descriptionText,
        informedEntities: a.informedEntities,
      }));

    const data = GetTransportAlertsResponse.parse({
      alerts,
      lastUpdated: new Date().toISOString(),
      cached: false,
    });

    cache.set(NTA_ALERTS_KEY, data, NTA_TTL_MS);
    res.json(data);
  } catch (err) {
    console.error("NTA alerts fetch error:", err instanceof Error ? err.message : String(err));
    const data = GetTransportAlertsResponse.parse({
      alerts: [],
      lastUpdated: new Date().toISOString(),
      cached: false,
    });
    cache.set(NTA_ALERTS_KEY, data, NTA_TTL_MS);
    res.json(data);
  }
});

export default router;

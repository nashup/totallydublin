import { Router, type IRouter } from "express";

const router: IRouter = Router();

const GMAPS_DIRECTIONS = "https://maps.googleapis.com/maps/api/directions/json";

router.get("/directions/route", async (req, res) => {
  const apiKey = process.env["GOOGLE_API_KEY"];
  if (!apiKey) {
    res.status(500).json({ error: "GOOGLE_API_KEY not configured on server" });
    return;
  }

  const { origin, destination, mode } = req.query as Record<string, string>;
  if (!origin || !destination || !mode) {
    res.status(400).json({ error: "origin, destination and mode are required" });
    return;
  }

  const gmMode = mode.toUpperCase();
  if (!["DRIVING", "BICYCLING", "WALKING", "TRANSIT"].includes(gmMode)) {
    res.status(400).json({ error: `Invalid mode: ${mode}` });
    return;
  }

  try {
    const params = new URLSearchParams({
      origin: `${origin}, Dublin, Ireland`,
      destination: `${destination}, Dublin, Ireland`,
      mode: gmMode.toLowerCase(),
      region: "IE",
      language: "en",
      alternatives: "true",
      key: apiKey,
    });

    const url = `${GMAPS_DIRECTIONS}?${params}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) });

    if (!response.ok) {
      throw new Error(`Google Directions HTTP error ${response.status}`);
    }

    const data = (await response.json()) as {
      status: string;
      error_message?: string;
      routes: unknown[];
    };

    if (data.status === "REQUEST_DENIED") {
      const detail = data.error_message ?? "Directions API is not enabled for this key";
      console.error("Google Directions REQUEST_DENIED:", detail);
      res.status(403).json({ error: detail });
      return;
    }

    if (data.status === "ZERO_RESULTS") {
      res.status(422).json({ error: "No route found between those locations." });
      return;
    }

    if (data.status !== "OK") {
      res.status(422).json({ error: `Directions failed: ${data.status}` });
      return;
    }

    res.json(data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Directions route error:", msg);
    res.status(503).json({ error: "Directions service unavailable", detail: msg });
  }
});

export default router;

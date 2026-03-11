import { Router, type IRouter } from "express";
import { GetTrafficIncidentsResponse } from "@workspace/api-zod";

const router: IRouter = Router();

// Seed data for Dublin traffic incidents — in production this would
// be fetched from AA Roadwatch, TomTom or the Transport Infrastructure Ireland API.
const BASE_INCIDENTS = [
  {
    id: "ti-1",
    type: "Roadworks",
    description: "Long-term roadworks on N11 near Donnybrook. Two lanes closed. Expect significant delays.",
    location: "N11 Donnybrook",
    lat: 53.3197,
    lng: -6.2294,
    severity: "high" as const,
    startTime: "2026-03-10T07:00:00Z",
    expectedClearance: "2026-04-30T18:00:00Z",
  },
  {
    id: "ti-2",
    type: "Accident",
    description: "Two-vehicle collision near Heuston Station. Right lane blocked. Gardaí on scene.",
    location: "Conyngham Road, Heuston",
    lat: 53.3461,
    lng: -6.2964,
    severity: "high" as const,
    startTime: new Date(Date.now() - 45 * 60000).toISOString(),
    expectedClearance: new Date(Date.now() + 30 * 60000).toISOString(),
  },
  {
    id: "ti-3",
    type: "Roadworks",
    description: "Water main replacement works on Pearse Street. Footpath reduced. Traffic controlled by lights.",
    location: "Pearse Street, Dublin 2",
    lat: 53.3445,
    lng: -6.2476,
    severity: "medium" as const,
    startTime: "2026-03-08T08:00:00Z",
    expectedClearance: "2026-03-20T17:00:00Z",
  },
  {
    id: "ti-4",
    type: "Broken-down vehicle",
    description: "Broken-down HGV on M50 northbound at Junction 9 (N4). Hard shoulder blocked. Slow traffic.",
    location: "M50 Northbound, Junction 9",
    lat: 53.3427,
    lng: -6.3629,
    severity: "medium" as const,
    startTime: new Date(Date.now() - 20 * 60000).toISOString(),
    expectedClearance: new Date(Date.now() + 60 * 60000).toISOString(),
  },
  {
    id: "ti-5",
    type: "Flooding",
    description: "Surface flooding on East Wall Road near the Port Tunnel entrance. Drive carefully.",
    location: "East Wall Road, Dublin 3",
    lat: 53.3538,
    lng: -6.2321,
    severity: "medium" as const,
    startTime: new Date(Date.now() - 2 * 3600000).toISOString(),
    expectedClearance: new Date(Date.now() + 3 * 3600000).toISOString(),
  },
  {
    id: "ti-6",
    type: "Roadworks",
    description: "Cycle lane installation on Grand Canal Street. One lane closed until further notice.",
    location: "Grand Canal Street Lower",
    lat: 53.3348,
    lng: -6.2412,
    severity: "low" as const,
    startTime: "2026-03-04T07:00:00Z",
    expectedClearance: "2026-03-28T17:00:00Z",
  },
  {
    id: "ti-7",
    type: "Event traffic",
    description: "Heavy traffic expected around Aviva Stadium due to upcoming rugby match. Use alternative routes.",
    location: "Lansdowne Road, Ballsbridge",
    lat: 53.3353,
    lng: -6.2285,
    severity: "low" as const,
    startTime: new Date(Date.now() + 6 * 3600000).toISOString(),
    expectedClearance: new Date(Date.now() + 10 * 3600000).toISOString(),
  },
];

router.get("/traffic", (_req, res) => {
  const data = GetTrafficIncidentsResponse.parse({
    incidents: BASE_INCIDENTS,
    lastUpdated: new Date().toISOString(),
  });
  res.json(data);
});

export default router;

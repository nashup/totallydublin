import { db } from "@workspace/db";
import { vehicleSnapshots, serviceAlertSnapshots } from "@workspace/db/schema";
import { decodeGtfsRtFeed } from "./gtfs-rt.js";
import { decodeGtfsRtAlertsFeed } from "./gtfs-rt-alerts.js";
import { lt } from "drizzle-orm";

const NTA_BASE = "https://api.nationaltransport.ie/gtfsr/v2";
const COLLECTION_INTERVAL_MS = 60_000;
const RETENTION_DAYS = 30;
const RETENTION_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

let collectionRunning = false;
let retentionTimer: ReturnType<typeof setInterval> | null = null;
let stopRequested = false;

async function collectVehicles(apiKey: string): Promise<number> {
  const response = await fetch(`${NTA_BASE}/Vehicles?subscription-key=${apiKey}`, {
    headers: { Accept: "application/x-protobuf" },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) throw new Error(`NTA Vehicles API error: ${response.status}`);

  const arrayBuf = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuf);
  const vehicles = decodeGtfsRtFeed(buffer);

  if (vehicles.length === 0) return 0;

  const now = new Date();
  const rows = vehicles
    .filter((v) => v.routeId)
    .map((v) => ({
      vehicleId: v.id,
      routeId: v.routeId,
      lat: v.lat,
      lng: v.lng,
      speed: v.speed ?? null,
      bearing: v.bearing ?? null,
      occupancy: v.occupancy ?? null,
      snapshotTime: now,
    }));

  if (rows.length > 0) {
    const BATCH_SIZE = 500;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      await db.insert(vehicleSnapshots).values(rows.slice(i, i + BATCH_SIZE)).onConflictDoNothing();
    }
  }

  return rows.length;
}

async function collectAlerts(apiKey: string): Promise<number> {
  const response = await fetch(`${NTA_BASE}/Alerts?subscription-key=${apiKey}`, {
    headers: { Accept: "application/x-protobuf" },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) throw new Error(`NTA Alerts API error: ${response.status}`);

  const arrayBuf = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuf);
  const alerts = decodeGtfsRtAlertsFeed(buffer);

  if (alerts.length === 0) return 0;

  const now = new Date();
  const rows: Array<{
    alertId: string;
    routeId: string;
    cause: string;
    effect: string;
    severity: string;
    headerText: string;
    snapshotTime: Date;
  }> = [];

  for (const alert of alerts) {
    const severity = effectToSeverity(alert.effect);
    const routeIds = alert.informedEntities
      .map((e) => e.routeId)
      .filter((r): r is string => !!r);

    if (routeIds.length === 0) {
      rows.push({
        alertId: alert.id,
        routeId: "ALL",
        cause: alert.cause,
        effect: alert.effect,
        severity,
        headerText: alert.headerText,
        snapshotTime: now,
      });
    } else {
      for (const routeId of routeIds) {
        rows.push({
          alertId: alert.id,
          routeId,
          cause: alert.cause,
          effect: alert.effect,
          severity,
          headerText: alert.headerText,
          snapshotTime: now,
        });
      }
    }
  }

  if (rows.length > 0) {
    const BATCH_SIZE = 500;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      await db.insert(serviceAlertSnapshots).values(rows.slice(i, i + BATCH_SIZE)).onConflictDoNothing();
    }
  }

  return rows.length;
}

function effectToSeverity(effect: string): string {
  switch (effect) {
    case "NO_SERVICE": return "HIGH";
    case "SIGNIFICANT_DELAYS": return "HIGH";
    case "REDUCED_SERVICE": return "MEDIUM";
    case "DETOUR": return "MEDIUM";
    case "MODIFIED_SERVICE": return "LOW";
    case "ADDITIONAL_SERVICE": return "LOW";
    case "STOP_MOVED": return "LOW";
    case "NO_EFFECT": return "LOW";
    default: return "UNKNOWN";
  }
}

async function runCollection() {
  const apiKey = process.env["NTA_API_KEY"];
  if (!apiKey) {
    console.warn("[DataCollector] NTA_API_KEY not configured, skipping collection");
    return;
  }

  let vehicleCount = 0;
  let alertCount = 0;

  try {
    vehicleCount = await collectVehicles(apiKey);
  } catch (err) {
    console.error("[DataCollector] Vehicle collection error:", err instanceof Error ? err.message : String(err));
  }

  try {
    alertCount = await collectAlerts(apiKey);
  } catch (err) {
    console.error("[DataCollector] Alert collection error:", err instanceof Error ? err.message : String(err));
  }

  console.log(`[DataCollector] Collected ${vehicleCount} vehicles, ${alertCount} alert rows`);
}

async function runRetentionCleanup() {
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
  try {
    const vehicleResult = await db.delete(vehicleSnapshots).where(lt(vehicleSnapshots.snapshotTime, cutoff));
    const alertResult = await db.delete(serviceAlertSnapshots).where(lt(serviceAlertSnapshots.snapshotTime, cutoff));
    console.log(`[DataCollector] Retention cleanup: removed ${vehicleResult.rowCount ?? 0} vehicle rows, ${alertResult.rowCount ?? 0} alert rows older than ${RETENTION_DAYS} days`);
  } catch (err) {
    console.error("[DataCollector] Retention cleanup error:", err instanceof Error ? err.message : String(err));
  }
}

async function collectionLoop() {
  collectionRunning = true;
  await new Promise((r) => setTimeout(r, 5000));

  while (!stopRequested) {
    await runCollection();
    if (stopRequested) break;
    await new Promise((r) => setTimeout(r, COLLECTION_INTERVAL_MS));
  }
  collectionRunning = false;
}

export function startDataCollector() {
  console.log("[DataCollector] Starting background data collection (every 60s)");
  stopRequested = false;

  collectionLoop();

  runRetentionCleanup();
  retentionTimer = setInterval(runRetentionCleanup, RETENTION_CHECK_INTERVAL_MS);
}

export function stopDataCollector() {
  stopRequested = true;
  if (retentionTimer) {
    clearInterval(retentionTimer);
    retentionTimer = null;
  }
  console.log("[DataCollector] Stopped background data collection");
}

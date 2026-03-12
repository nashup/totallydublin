import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { vehicleSnapshots, serviceAlertSnapshots } from "@workspace/db/schema";
import { sql, gte, and } from "drizzle-orm";

const router: IRouter = Router();

router.get("/transport/route-stats", async (req, res) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days as string) || 7, 1), 30);
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [vehicleStats, alertStats] = await Promise.all([
      db
        .select({
          routeId: vehicleSnapshots.routeId,
          totalObservations: sql<number>`count(*)::int`.as("total_observations"),
          avgSpeed: sql<number>`round(avg(${vehicleSnapshots.speed})::numeric, 2)`.as("avg_speed"),
          uniqueVehicles: sql<number>`count(distinct ${vehicleSnapshots.vehicleId})::int`.as("unique_vehicles"),
        })
        .from(vehicleSnapshots)
        .where(gte(vehicleSnapshots.snapshotTime, cutoff))
        .groupBy(vehicleSnapshots.routeId),

      db
        .select({
          routeId: serviceAlertSnapshots.routeId,
          alertCount: sql<number>`count(distinct ${serviceAlertSnapshots.alertId})::int`.as("alert_count"),
          cancellationCount: sql<number>`count(distinct case when ${serviceAlertSnapshots.effect} = 'NO_SERVICE' then ${serviceAlertSnapshots.alertId} end)::int`.as("cancellation_count"),
          highSeverityCount: sql<number>`count(distinct case when ${serviceAlertSnapshots.severity} = 'HIGH' then ${serviceAlertSnapshots.alertId} end)::int`.as("high_severity_count"),
        })
        .from(serviceAlertSnapshots)
        .where(
          and(
            gte(serviceAlertSnapshots.snapshotTime, cutoff),
            sql`${serviceAlertSnapshots.routeId} != 'ALL'`
          )
        )
        .groupBy(serviceAlertSnapshots.routeId),
    ]);

    const alertMap = new Map(alertStats.map((a) => [a.routeId, a]));

    const routes = vehicleStats.map((v) => {
      const alerts = alertMap.get(v.routeId);
      const alertCount = alerts?.alertCount ?? 0;
      const cancellationCount = alerts?.cancellationCount ?? 0;
      const highSeverityCount = alerts?.highSeverityCount ?? 0;
      const cancellationRate = v.totalObservations > 0
        ? Math.round((alertCount / v.totalObservations) * 10000) / 10000
        : 0;

      return {
        routeId: v.routeId,
        totalObservations: v.totalObservations,
        uniqueVehicles: v.uniqueVehicles,
        avgSpeed: v.avgSpeed,
        alertCount,
        cancellationCount,
        highSeverityCount,
        cancellationRate,
      };
    });

    const alertOnlyRoutes = alertStats
      .filter((a) => !vehicleStats.some((v) => v.routeId === a.routeId))
      .map((a) => ({
        routeId: a.routeId,
        totalObservations: 0,
        uniqueVehicles: 0,
        avgSpeed: null,
        alertCount: a.alertCount,
        cancellationCount: a.cancellationCount,
        highSeverityCount: a.highSeverityCount,
        cancellationRate: 0,
      }));

    const allRoutes = [...routes, ...alertOnlyRoutes]
      .sort((a, b) => b.cancellationRate - a.cancellationRate || b.alertCount - a.alertCount);

    res.json({
      routes: allRoutes,
      meta: {
        days,
        cutoff: cutoff.toISOString(),
        totalRoutes: allRoutes.length,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error("Route stats error:", err instanceof Error ? err.message : String(err));
    res.status(500).json({ error: "Failed to compute route stats" });
  }
});

export default router;

import { pgTable, text, timestamp, index, uniqueIndex } from "drizzle-orm/pg-core";

export const serviceAlertSnapshots = pgTable("service_alert_snapshots", {
  alertId: text("alert_id").notNull(),
  routeId: text("route_id").notNull(),
  cause: text("cause").notNull(),
  effect: text("effect").notNull(),
  severity: text("severity").notNull().default("UNKNOWN"),
  headerText: text("header_text").notNull(),
  snapshotTime: timestamp("snapshot_time", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("idx_service_alerts_dedupe").on(table.alertId, table.routeId, table.snapshotTime),
  index("idx_service_alerts_route").on(table.routeId),
  index("idx_service_alerts_time").on(table.snapshotTime),
  index("idx_service_alerts_route_time").on(table.routeId, table.snapshotTime),
]);

export type ServiceAlertSnapshot = typeof serviceAlertSnapshots.$inferSelect;
export type InsertServiceAlertSnapshot = typeof serviceAlertSnapshots.$inferInsert;

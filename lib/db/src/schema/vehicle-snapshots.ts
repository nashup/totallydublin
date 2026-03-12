import { pgTable, text, real, integer, timestamp, index, uniqueIndex } from "drizzle-orm/pg-core";

export const vehicleSnapshots = pgTable("vehicle_snapshots", {
  vehicleId: text("vehicle_id").notNull(),
  routeId: text("route_id").notNull(),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  speed: real("speed"),
  bearing: real("bearing"),
  occupancy: integer("occupancy"),
  snapshotTime: timestamp("snapshot_time", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("idx_vehicle_snapshots_dedupe").on(table.vehicleId, table.snapshotTime),
  index("idx_vehicle_snapshots_route").on(table.routeId),
  index("idx_vehicle_snapshots_time").on(table.snapshotTime),
  index("idx_vehicle_snapshots_route_time").on(table.routeId, table.snapshotTime),
]);

export type VehicleSnapshot = typeof vehicleSnapshots.$inferSelect;
export type InsertVehicleSnapshot = typeof vehicleSnapshots.$inferInsert;

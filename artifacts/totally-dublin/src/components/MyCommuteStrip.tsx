import { useState, useEffect, useCallback } from "react";
import {
  useGetBusArrivals,
  useGetTransportAlerts,
} from "@workspace/api-client-react";
import {
  ChevronDown,
  ChevronUp,
  Plus,
  X,
  Route,
  AlertTriangle,
  Bus,
  Train,
  Zap,
  Ghost,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatTaxiFare } from "@/lib/taxiFare";

interface SavedRoute {
  id: string;
  origin: string;
  destination: string;
  mode: "bus" | "luas" | "dart";
  routeId?: string;
  distanceKm: number;
  publicFare: string;
}

const STORAGE_KEY = "td-my-commute-routes";
const MAX_ROUTES = 3;

const POPULAR_ROUTES: SavedRoute[] = [
  { id: "1", origin: "Ranelagh", destination: "City Centre", mode: "luas", routeId: "Green", distanceKm: 3.2, publicFare: "€2.10" },
  { id: "2", origin: "Drumcondra", destination: "Connolly", mode: "dart", routeId: "DART", distanceKm: 4.5, publicFare: "€2.60" },
  { id: "3", origin: "Blanchardstown", destination: "City Centre", mode: "bus", routeId: "39", distanceKm: 12.0, publicFare: "€2.60" },
  { id: "4", origin: "Tallaght", destination: "Abbey St", mode: "luas", routeId: "Red", distanceKm: 14.0, publicFare: "€2.60" },
  { id: "5", origin: "Howth", destination: "Tara St", mode: "dart", routeId: "DART", distanceKm: 16.0, publicFare: "€3.30" },
  { id: "6", origin: "Dún Laoghaire", destination: "City Centre", mode: "dart", routeId: "DART", distanceKm: 12.0, publicFare: "€2.60" },
  { id: "7", origin: "Lucan", destination: "City Centre", mode: "bus", routeId: "25", distanceKm: 14.5, publicFare: "€2.60" },
  { id: "8", origin: "Dundrum", destination: "St Stephen's Green", mode: "luas", routeId: "Green", distanceKm: 7.0, publicFare: "€2.10" },
];

function loadRoutes(): SavedRoute[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedRoute[];
    return parsed.slice(0, MAX_ROUTES);
  } catch {
    return [];
  }
}

function saveRoutes(routes: SavedRoute[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(routes));
}

function getReliabilityFromAlerts(
  routeId: string | undefined,
  alerts: { effect: string; informedEntities: { routeId?: string }[] }[]
): "green" | "amber" | "red" {
  if (!routeId || !alerts || alerts.length === 0) return "green";

  const matching = alerts.filter((a) =>
    a.informedEntities.some(
      (e) => e.routeId === routeId || e.routeId === "ALL"
    )
  );

  if (matching.length === 0) return "green";

  const hasCancellation = matching.some(
    (a) => a.effect === "NO_SERVICE" || a.effect === "SIGNIFICANT_DELAYS"
  );
  if (hasCancellation) return "red";

  return "amber";
}

function isGhostBusRisk(
  routeId: string | undefined,
  busData: { stops: { arrivals: { route: string; dueInMinutes: number }[] }[] } | undefined,
  alerts: { effect: string; informedEntities: { routeId?: string }[] }[]
): boolean {
  if (!routeId) return false;

  const hasAlerts = alerts.some(
    (a) =>
      a.informedEntities.some((e) => e.routeId === routeId) &&
      (a.effect === "NO_SERVICE" || a.effect === "MODIFIED_SERVICE")
  );

  if (!hasAlerts) return false;

  const hasBusScheduled = busData?.stops?.some((s) =>
    s.arrivals.some((a) => a.route === routeId && a.dueInMinutes <= 15)
  );

  return hasAlerts && !!hasBusScheduled;
}

const modeConfig = {
  bus: { icon: Bus, color: "bg-yellow-100", iconColor: "text-yellow-700" },
  luas: { icon: Train, color: "bg-emerald-100", iconColor: "text-emerald-700" },
  dart: { icon: Zap, color: "bg-teal-100", iconColor: "text-teal-700" },
};

const reliabilityConfig = {
  green: { label: "On time", dot: "bg-emerald-500", bg: "bg-emerald-50 text-emerald-700" },
  amber: { label: "Delays", dot: "bg-amber-500", bg: "bg-amber-50 text-amber-700" },
  red: { label: "Disrupted", dot: "bg-red-500", bg: "bg-red-50 text-red-700" },
};

export default function MyCommuteStrip() {
  const [routes, setRoutes] = useState<SavedRoute[]>(loadRoutes);
  const [expanded, setExpanded] = useState(true);
  const [adding, setAdding] = useState(false);

  const { data: busData } = useGetBusArrivals({}, { query: { refetchInterval: 30000 } });
  const { data: alertsData } = useGetTransportAlerts({ query: { refetchInterval: 60000 } });

  const alerts = alertsData?.alerts ?? [];

  const addRoute = useCallback(
    (route: SavedRoute) => {
      if (routes.length >= MAX_ROUTES) return;
      const updated = [...routes, { ...route, id: Date.now().toString() }].slice(0, MAX_ROUTES);
      setRoutes(updated);
      saveRoutes(updated);
      setAdding(false);
    },
    [routes]
  );

  const removeRoute = useCallback(
    (id: string) => {
      const updated = routes.filter((r) => r.id !== id);
      setRoutes(updated);
      saveRoutes(updated);
    },
    [routes]
  );

  const availableToAdd = POPULAR_ROUTES.filter(
    (pr) => !routes.some((r) => r.origin === pr.origin && r.destination === pr.destination)
  );

  if (routes.length === 0 && !adding) {
    return (
      <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Route className="w-4 h-4 text-slate-500" />
            <h3 className="font-semibold text-sm text-slate-700">My Commute</h3>
          </div>
          <button
            onClick={() => setAdding(true)}
            className="flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full transition-colors"
          >
            <Plus className="w-3 h-3" />
            Add route
          </button>
        </div>
        {adding && (
          <RoutePickerList
            available={availableToAdd}
            onPick={addRoute}
            onCancel={() => setAdding(false)}
          />
        )}
        {!adding && (
          <p className="text-xs text-slate-400 mt-2">
            Save up to 3 commute routes for at-a-glance reliability.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50">
      <button
        onClick={() => setExpanded((e) => !e)}
        className="flex items-center justify-between w-full"
      >
        <div className="flex items-center gap-2">
          <Route className="w-4 h-4 text-slate-500" />
          <h3 className="font-semibold text-sm text-slate-700">My Commute</h3>
          <div className="flex items-center gap-1 ml-1">
            {routes.map((r) => {
              const rel = getReliabilityFromAlerts(r.routeId, alerts);
              return (
                <span
                  key={r.id}
                  className={cn("w-2 h-2 rounded-full", reliabilityConfig[rel].dot)}
                />
              );
            })}
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-slate-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        )}
      </button>

      {expanded && (
        <div className="mt-3 space-y-2">
          {routes.map((route) => {
            const reliability = getReliabilityFromAlerts(route.routeId, alerts);
            const relCfg = reliabilityConfig[reliability];
            const modeCfg = modeConfig[route.mode];
            const ModeIcon = modeCfg.icon;
            const ghostRisk =
              route.mode === "bus" &&
              isGhostBusRisk(route.routeId, busData ?? undefined, alerts);
            const taxiFare = formatTaxiFare(route.distanceKm);

            return (
              <div
                key={route.id}
                className="flex items-center gap-3 bg-slate-50/80 rounded-xl px-3 py-2.5"
              >
                <div
                  className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                    modeCfg.color
                  )}
                >
                  <ModeIcon className={cn("w-4 h-4", modeCfg.iconColor)} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-700 truncate">
                    {route.origin} → {route.destination}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span
                      className={cn(
                        "text-[10px] font-semibold px-1.5 py-0.5 rounded-full inline-flex items-center gap-1",
                        relCfg.bg
                      )}
                    >
                      <span className={cn("w-1.5 h-1.5 rounded-full", relCfg.dot)} />
                      {relCfg.label}
                    </span>
                    {ghostRisk && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-orange-50 text-orange-600 inline-flex items-center gap-1">
                        <Ghost className="w-2.5 h-2.5" />
                        May not show
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {route.publicFare} | Taxi est. {taxiFare}
                  </p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removeRoute(route.id);
                  }}
                  className="text-slate-300 hover:text-red-400 transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}

          {routes.length < MAX_ROUTES && !adding && (
            <button
              onClick={() => setAdding(true)}
              className="flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 w-full justify-center py-1.5 rounded-lg hover:bg-teal-50/50 transition-colors"
            >
              <Plus className="w-3 h-3" />
              Add route
            </button>
          )}

          {adding && (
            <RoutePickerList
              available={availableToAdd}
              onPick={addRoute}
              onCancel={() => setAdding(false)}
            />
          )}
        </div>
      )}
    </div>
  );
}

function RoutePickerList({
  available,
  onPick,
  onCancel,
}: {
  available: SavedRoute[];
  onPick: (r: SavedRoute) => void;
  onCancel: () => void;
}) {
  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold text-slate-500">Choose a route</p>
        <button
          onClick={onCancel}
          className="text-xs text-slate-400 hover:text-slate-600"
        >
          Cancel
        </button>
      </div>
      <div className="space-y-1.5 max-h-48 overflow-y-auto">
        {available.map((route) => {
          const modeCfg = modeConfig[route.mode];
          const ModeIcon = modeCfg.icon;
          return (
            <button
              key={route.id}
              onClick={() => onPick(route)}
              className="flex items-center gap-2.5 w-full text-left px-2.5 py-2 rounded-lg hover:bg-teal-50/60 transition-colors"
            >
              <div
                className={cn(
                  "w-6 h-6 rounded-md flex items-center justify-center shrink-0",
                  modeCfg.color
                )}
              >
                <ModeIcon className={cn("w-3 h-3", modeCfg.iconColor)} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-slate-700 truncate">
                  {route.origin} → {route.destination}
                </p>
                <p className="text-[10px] text-slate-400">
                  {route.mode.toUpperCase()} {route.routeId} · {route.distanceKm} km
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

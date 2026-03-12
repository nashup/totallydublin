import { useEffect, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { format } from "date-fns";
import {
  ChevronLeft,
  Map,
  Clock,
  Ruler,
  Loader2,
  AlertTriangle,
  Footprints,
  Train,
  Bus,
  Navigation,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Car,
  Bike,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface RawStep {
  travel_mode: string;
  html_instructions: string;
  duration?: { text: string; value?: number };
  distance?: { text: string };
  transit_details?: {
    line?: { short_name?: string; name?: string; vehicle?: { type?: string } };
    departure_stop?: { name?: string };
    arrival_stop?: { name?: string };
    num_stops?: number;
    headsign?: string;
  };
}

interface RouteOption {
  durationText: string;
  distanceText: string;
  durationValue: number;
  summary: string;
  steps: RawStep[];
  overview_polyline?: string;
}

type TravelMode = "TRANSIT" | "DRIVING" | "WALKING" | "BICYCLING";

const MODE_CONFIG: Record<TravelMode, { label: string; icon: typeof Bus; color: string; bg: string }> = {
  TRANSIT:   { label: "Transit",  icon: Train, color: "text-teal-600",   bg: "bg-teal-50 border-teal-200" },
  DRIVING:   { label: "Drive",    icon: Car,   color: "text-blue-600",   bg: "bg-blue-50 border-blue-200" },
  WALKING:   { label: "Walk",     icon: Footprints, color: "text-amber-600", bg: "bg-amber-50 border-amber-200" },
  BICYCLING: { label: "Cycle",    icon: Bike,  color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200" },
};

function modeIcon(type: string) {
  switch (type?.toUpperCase()) {
    case "WALKING": return <Footprints className="w-3.5 h-3.5" />;
    case "BUS": return <Bus className="w-3.5 h-3.5" />;
    case "TRAM": return <Train className="w-3.5 h-3.5 text-emerald-600" />;
    case "DRIVING": return <Car className="w-3.5 h-3.5" />;
    default: return <Train className="w-3.5 h-3.5" />;
  }
}

function vehicleEmoji(type: string): string {
  switch (type?.toUpperCase()) {
    case "BUS": return "🚌";
    case "TRAM": return "🚋";
    case "HEAVY_RAIL": case "COMMUTER_TRAIN": case "RAIL": return "🚆";
    case "FERRY": return "⛴️";
    default: return "🚌";
  }
}

function RouteCard({
  route,
  index,
  mode,
  selected,
  onSelect,
}: {
  route: RouteOption;
  index: number;
  mode: TravelMode;
  selected: boolean;
  onSelect: () => void;
}) {
  const [expanded, setExpanded] = useState(selected);
  const cfg = MODE_CONFIG[mode];
  const ModeIcon = cfg.icon;
  const transitSteps = route.steps.filter((s) => s.travel_mode === "TRANSIT");
  const mainTransit = transitSteps[0];

  return (
    <div
      className={cn(
        "bg-white/90 backdrop-blur-sm rounded-2xl border shadow-sm transition-all",
        selected ? "border-teal-400 ring-1 ring-teal-400/30" : "border-white/50"
      )}
    >
      {/* Header row — always visible */}
      <button
        onClick={onSelect}
        className="w-full p-4 text-left"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center", selected ? "bg-teal-100" : "bg-slate-100")}>
              <ModeIcon className={cn("w-3.5 h-3.5", selected ? cfg.color : "text-slate-500")} />
            </div>
            <span className={cn("text-xs font-bold", selected ? "text-teal-600" : "text-slate-600")}>{cfg.label}</span>
            {index === 0 && (
              <span className="text-[10px] bg-teal-100 text-teal-700 font-bold px-2 py-0.5 rounded-full">Fastest</span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-teal-600" />
              <span className="font-black text-slate-800 text-lg">{route.durationText}</span>
            </div>
            <div className="flex items-center gap-1 text-xs text-slate-400">
              <Ruler className="w-3 h-3" />
              {route.distanceText}
            </div>
          </div>
        </div>

        {/* Mode pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {route.steps.map((step, i) => {
            const isTransit = step.travel_mode === "TRANSIT";
            const isDrive = step.travel_mode === "DRIVING";
            const td = step.transit_details;
            const shortName = td?.line?.short_name ?? td?.line?.name ?? "";
            const vType = td?.line?.vehicle?.type ?? "BUS";
            return (
              <div key={i} className="flex items-center gap-1">
                {i > 0 && <span className="text-slate-300 text-xs">›</span>}
                <span className={cn(
                  "flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-lg",
                  isTransit ? "bg-emerald-50 text-emerald-700" :
                  isDrive ? "bg-blue-50 text-blue-700" :
                  "bg-slate-100 text-slate-600"
                )}>
                  {isTransit
                    ? <>{vehicleEmoji(vType)} {shortName || vType}</>
                    : isDrive
                    ? <><Car className="w-3 h-3" /> Drive</>
                    : <><Footprints className="w-3 h-3" /> Walk</>
                  }
                  {step.duration?.text && (
                    <span className="font-normal opacity-60 text-[10px]">· {step.duration.text}</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        {route.summary && (
          <p className="text-xs text-slate-400 mt-2">Via {route.summary}</p>
        )}
      </button>

      {/* Expanded step-by-step */}
      {selected && (
        <>
          <div className="border-t border-slate-100 mx-4" />
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-slate-600 px-4 py-2 transition-colors"
          >
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {expanded ? "Hide" : "Show"} step-by-step
          </button>

          {expanded && (
            <div className="px-4 pb-4 space-y-3">
              {/* Main transit detail */}
              {mainTransit?.transit_details && (
                <div className="bg-slate-50 rounded-xl px-3 py-2.5 text-xs text-slate-600">
                  {mainTransit.transit_details.departure_stop?.name && (
                    <p><span className="font-semibold">Board at:</span> {mainTransit.transit_details.departure_stop.name}</p>
                  )}
                  {mainTransit.transit_details.arrival_stop?.name && (
                    <p><span className="font-semibold">Alight at:</span> {mainTransit.transit_details.arrival_stop.name}</p>
                  )}
                  {mainTransit.transit_details.num_stops != null && (
                    <p>{mainTransit.transit_details.num_stops} stop{mainTransit.transit_details.num_stops !== 1 ? "s" : ""}</p>
                  )}
                </div>
              )}

              {/* All steps */}
              {route.steps.map((step, i) => {
                const isTransit = step.travel_mode === "TRANSIT";
                const td = step.transit_details;
                return (
                  <div key={i} className="flex gap-3 items-start text-xs">
                    <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center shrink-0",
                      isTransit ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                    )}>
                      {isTransit ? modeIcon(td?.line?.vehicle?.type ?? "BUS") : modeIcon(step.travel_mode)}
                    </div>
                    <div className="flex-1 min-w-0 pt-0.5">
                      {isTransit && td ? (
                        <>
                          <p className="font-semibold text-slate-800">
                            {td.line?.short_name && (
                              <span className="bg-teal-100 text-teal-700 text-[10px] font-bold px-1.5 py-0.5 rounded mr-1.5">
                                {td.line.short_name}
                              </span>
                            )}
                            {td.headsign ?? td.arrival_stop?.name}
                          </p>
                          <p className="text-slate-400 mt-0.5">
                            {td.departure_stop?.name && `From ${td.departure_stop.name}`}
                            {td.num_stops != null && ` · ${td.num_stops} stop${td.num_stops !== 1 ? "s" : ""}`}
                            {step.duration?.text && ` · ${step.duration.text}`}
                          </p>
                        </>
                      ) : (
                        <p
                          className="text-slate-700 leading-relaxed"
                          dangerouslySetInnerHTML={{ __html: step.html_instructions }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function CommuteResults() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";

  const [activeMode, setActiveMode] = useState<TravelMode>("TRANSIT");
  const [routesByMode, setRoutesByMode] = useState<Partial<Record<TravelMode, RouteOption[]>>>({});
  const [loadingMode, setLoadingMode] = useState<TravelMode | null>(null);
  const [errorByMode, setErrorByMode] = useState<Partial<Record<TravelMode, string>>>({});
  const [selectedRoute, setSelectedRoute] = useState(0);

  const fetchMode = async (mode: TravelMode) => {
    if (!from || !to) return;
    setLoadingMode(mode);
    setErrorByMode((prev) => ({ ...prev, [mode]: undefined }));
    try {
      const q = new URLSearchParams({ origin: from, destination: to, mode });
      const resp = await fetch(`/api/directions/route?${q}`);
      const body = await resp.json() as {
        error?: string;
        routes?: Array<{
          overview_polyline: { points: string };
          summary?: string;
          legs: Array<{
            duration: { text: string; value: number };
            distance: { text: string };
            steps: RawStep[];
          }>;
        }>;
      };
      if (!resp.ok || body.error) throw new Error(body.error ?? "No route found");
      const routes = (body.routes ?? []).slice(0, 3).map((r) => ({
        durationText: r.legs[0].duration.text,
        distanceText: r.legs[0].distance.text,
        durationValue: r.legs[0].duration.value,
        summary: r.summary ?? "",
        steps: r.legs[0].steps,
        overview_polyline: r.overview_polyline.points,
      }));
      if (routes.length === 0) throw new Error("No routes returned.");
      setRoutesByMode((prev) => ({ ...prev, [mode]: routes }));
      if (mode === activeMode) setSelectedRoute(0);
    } catch (err) {
      setErrorByMode((prev) => ({ ...prev, [mode]: err instanceof Error ? err.message : "Could not get directions." }));
    } finally {
      setLoadingMode(null);
    }
  };

  // Load all modes on mount
  useEffect(() => {
    const modes: TravelMode[] = ["TRANSIT", "DRIVING", "WALKING", "BICYCLING"];
    modes.forEach((m) => fetchMode(m));
  }, [from, to]);

  // Reset selected route when switching mode
  const switchMode = (mode: TravelMode) => {
    setActiveMode(mode);
    setSelectedRoute(0);
  };

  const viewOnMap = () => {
    const p = new URLSearchParams({ from, to });
    setLocation(`/map?${p}`);
  };

  const currentRoutes = routesByMode[activeMode] ?? [];
  const isLoading = loadingMode === activeMode;
  const error = errorByMode[activeMode];

  return (
    <div className="px-5 pt-12 pb-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setLocation("/commute-advisor")}
            className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display font-bold text-2xl text-white">Results</h1>
        </div>
        <div className="w-10 h-10 rounded-full bg-teal-500/30 border-2 border-teal-400/50 flex items-center justify-center">
          <span className="text-sm font-bold text-white">TD</span>
        </div>
      </div>
      <p className="text-white/50 text-sm mb-5 ml-11">
        {format(new Date(), "EEEE, MMMM d, h:mm a")}
      </p>

      {/* Journey chip */}
      {from && to && (
        <div className="bg-white/10 rounded-xl px-4 py-2.5 mb-5 flex items-center gap-2 border border-white/10">
          <Navigation className="w-3.5 h-3.5 text-teal-400 shrink-0" />
          <p className="text-xs text-white/70 truncate">
            <span className="text-white font-semibold">{from}</span>
            <span className="mx-1.5 text-white/40">→</span>
            <span className="text-white font-semibold">{to}</span>
          </p>
        </div>
      )}

      {/* Mode selector tabs */}
      <div className="flex gap-2 mb-5 overflow-x-auto scrollbar-hide pb-1">
        {(Object.keys(MODE_CONFIG) as TravelMode[]).map((mode) => {
          const cfg = MODE_CONFIG[mode];
          const ModeIcon = cfg.icon;
          const routes = routesByMode[mode];
          const isActive = mode === activeMode;
          const isLoadingThis = loadingMode === mode;
          const hasError = !!errorByMode[mode];
          const bestTime = routes?.[0]?.durationText;

          return (
            <button
              key={mode}
              onClick={() => switchMode(mode)}
              className={cn(
                "flex flex-col items-center gap-1 px-4 py-2 rounded-2xl border transition-all shrink-0 min-w-[72px]",
                isActive
                  ? "bg-teal-500 border-teal-400 text-white shadow-lg shadow-teal-500/20"
                  : "bg-white/10 border-white/10 text-white/60 hover:bg-white/20"
              )}
            >
              {isLoadingThis ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ModeIcon className="w-4 h-4" />
              )}
              <span className="text-[10px] font-bold">{cfg.label}</span>
              {bestTime && !isLoadingThis && !hasError && (
                <span className={cn("text-[9px] font-semibold", isActive ? "text-teal-100" : "text-white/40")}>
                  {bestTime}
                </span>
              )}
              {hasError && !isLoadingThis && (
                <span className="text-[9px] text-red-400">N/A</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="bg-white/90 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 mb-4">
          <Loader2 className="w-8 h-8 text-teal-500 animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Finding {MODE_CONFIG[activeMode].label.toLowerCase()} routes…</p>
        </div>
      )}

      {/* Error */}
      {error && !isLoading && (
        <div className="bg-red-50/90 rounded-2xl p-5 mb-4 border border-red-200/50">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-sm text-red-800 mb-1">Could not find a route</p>
              <p className="text-xs text-red-600 mb-3">{error}</p>
              <button
                onClick={() => fetchMode(activeMode)}
                className="flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-700"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Try again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Route cards */}
      {!isLoading && !error && currentRoutes.length > 0 && (
        <div className="space-y-3 mb-4">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full bg-teal-400" />
            <h2 className="font-display font-bold text-base text-white">
              {currentRoutes.length} Option{currentRoutes.length !== 1 ? "s" : ""} · {MODE_CONFIG[activeMode].label}
            </h2>
          </div>

          {currentRoutes.map((route, i) => (
            <RouteCard
              key={i}
              route={route}
              index={i}
              mode={activeMode}
              selected={selectedRoute === i}
              onSelect={() => setSelectedRoute(i)}
            />
          ))}
        </div>
      )}

      {/* View on Map */}
      {!isLoading && currentRoutes.length > 0 && (
        <button
          onClick={viewOnMap}
          className="w-full flex items-center justify-center gap-2 bg-teal-500 hover:bg-teal-600 text-white font-semibold py-3 rounded-2xl transition-colors shadow-md shadow-teal-500/20"
        >
          <Map className="w-4 h-4" />
          View on Map
        </button>
      )}

      <p className="text-center text-[10px] text-white/20 mt-4">Transit data via Google Maps</p>
    </div>
  );
}

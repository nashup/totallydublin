import { useEffect, useState, useCallback } from "react";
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
  Shield,
  ShieldAlert,
  ShieldCheck,
  Ghost,
  Info,
  X,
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

interface DisruptionInfo {
  type: string;
  location: string;
  severity: "low" | "medium" | "high";
  description: string;
}

interface ReliabilityData {
  score: "reliable" | "uncertain" | "high_risk";
  ghostBusProbability: number;
  reasons: string[];
  aiSummary: string;
  disruptions: DisruptionInfo[];
}

type TravelMode = "TRANSIT" | "DRIVING" | "WALKING" | "BICYCLING";

const MODE_CONFIG: Record<TravelMode, { label: string; icon: typeof Bus; color: string; bg: string }> = {
  TRANSIT:   { label: "Transit",  icon: Train, color: "text-teal-600",   bg: "bg-teal-50 border-teal-200" },
  DRIVING:   { label: "Drive",    icon: Car,   color: "text-blue-600",   bg: "bg-blue-50 border-blue-200" },
  WALKING:   { label: "Walk",     icon: Footprints, color: "text-amber-600", bg: "bg-amber-50 border-amber-200" },
  BICYCLING: { label: "Cycle",    icon: Bike,  color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200" },
};

const SCORE_CONFIG = {
  reliable: {
    label: "Reliable",
    icon: ShieldCheck,
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    text: "text-emerald-700",
    badge: "bg-emerald-100 text-emerald-700",
    dot: "bg-emerald-400",
  },
  uncertain: {
    label: "Uncertain",
    icon: Shield,
    bg: "bg-amber-50",
    border: "border-amber-200",
    text: "text-amber-700",
    badge: "bg-amber-100 text-amber-700",
    dot: "bg-amber-400",
  },
  high_risk: {
    label: "High Risk",
    icon: ShieldAlert,
    bg: "bg-red-50",
    border: "border-red-200",
    text: "text-red-700",
    badge: "bg-red-100 text-red-700",
    dot: "bg-red-400",
  },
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

function ReliabilityBadge({ data, isTransit }: { data?: ReliabilityData | null; isTransit: boolean }) {
  const [showTooltip, setShowTooltip] = useState(false);

  if (!data || !isTransit) return null;

  const cfg = SCORE_CONFIG[data.score];
  const ScoreIcon = cfg.icon;

  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <span className={cn("flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full", cfg.badge)}>
          <ScoreIcon className="w-3 h-3" />
          {cfg.label}
        </span>
        <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full relative">
          <Ghost className="w-3 h-3" />
          {data.ghostBusProbability}% Ghost Bus Risk
          <button
            onClick={(e) => { e.stopPropagation(); setShowTooltip(!showTooltip); }}
            className="ml-0.5"
          >
            <Info className="w-2.5 h-2.5 text-slate-400 hover:text-slate-600" />
          </button>
        </span>
      </div>
      {showTooltip && (
        <div className="bg-slate-800 text-white text-[10px] rounded-lg px-3 py-2 relative">
          <button
            onClick={(e) => { e.stopPropagation(); setShowTooltip(false); }}
            className="absolute top-1 right-1"
          >
            <X className="w-2.5 h-2.5" />
          </button>
          <p className="font-semibold mb-0.5">Ghost Bus Risk</p>
          <p className="text-white/80">
            The probability that a scheduled bus on this route won't actually appear.
            Based on historical cancellation patterns from Dublin Bus data.
          </p>
        </div>
      )}
      {data.aiSummary && (
        <p className="text-[10px] text-slate-500 italic leading-relaxed">{data.aiSummary}</p>
      )}
    </div>
  );
}

function DisruptionBanner({ disruptions }: { disruptions: DisruptionInfo[] }) {
  const [expanded, setExpanded] = useState(false);

  if (!disruptions || disruptions.length === 0) return null;

  const highCount = disruptions.filter(d => d.severity === "high").length;

  return (
    <div className="bg-amber-50/90 backdrop-blur-sm rounded-2xl border border-amber-200/50 mb-4 overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-4 py-3 flex items-center gap-3 text-left"
      >
        <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-amber-800">
            {disruptions.length} Disruption{disruptions.length !== 1 ? "s" : ""} Detected
            {highCount > 0 && <span className="text-red-600 ml-1">({highCount} severe)</span>}
          </p>
          <p className="text-[10px] text-amber-600 mt-0.5">
            Traffic issues may affect your journey. Consider an alternative route.
          </p>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-amber-500" /> : <ChevronDown className="w-4 h-4 text-amber-500" />}
      </button>

      {expanded && (
        <div className="px-4 pb-3 space-y-2 border-t border-amber-100">
          {disruptions.map((d, i) => (
            <div key={i} className="flex items-start gap-2 pt-2 text-xs">
              <div className={cn(
                "w-1.5 h-1.5 rounded-full mt-1.5 shrink-0",
                d.severity === "high" ? "bg-red-500" : d.severity === "medium" ? "bg-amber-500" : "bg-slate-400"
              )} />
              <div>
                <p className="font-semibold text-slate-700">{d.type}</p>
                <p className="text-slate-500">{d.location}</p>
              </div>
              <span className={cn(
                "ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0",
                d.severity === "high" ? "bg-red-100 text-red-700" :
                d.severity === "medium" ? "bg-amber-100 text-amber-700" :
                "bg-slate-100 text-slate-600"
              )}>
                {d.severity.toUpperCase()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RouteCard({
  route,
  index,
  mode,
  selected,
  onSelect,
  reliability,
}: {
  route: RouteOption;
  index: number;
  mode: TravelMode;
  selected: boolean;
  onSelect: () => void;
  reliability?: ReliabilityData | null;
}) {
  const [expanded, setExpanded] = useState(selected);
  const cfg = MODE_CONFIG[mode];
  const ModeIcon = cfg.icon;
  const transitSteps = route.steps.filter((s) => s.travel_mode === "TRANSIT");
  const mainTransit = transitSteps[0];
  const isTransit = mode === "TRANSIT";

  return (
    <div
      className={cn(
        "bg-white/90 backdrop-blur-sm rounded-2xl border shadow-sm transition-all",
        selected ? "border-teal-400 ring-1 ring-teal-400/30" : "border-white/50"
      )}
    >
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

        <div className="flex items-center gap-1.5 flex-wrap">
          {route.steps.map((step, i) => {
            const stepIsTransit = step.travel_mode === "TRANSIT";
            const isDrive = step.travel_mode === "DRIVING";
            const td = step.transit_details;
            const shortName = td?.line?.short_name ?? td?.line?.name ?? "";
            const vType = td?.line?.vehicle?.type ?? "BUS";
            return (
              <div key={i} className="flex items-center gap-1">
                {i > 0 && <span className="text-slate-300 text-xs">›</span>}
                <span className={cn(
                  "flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-lg",
                  stepIsTransit ? "bg-emerald-50 text-emerald-700" :
                  isDrive ? "bg-blue-50 text-blue-700" :
                  "bg-slate-100 text-slate-600"
                )}>
                  {stepIsTransit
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

        <ReliabilityBadge data={reliability} isTransit={isTransit} />
      </button>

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

              {route.steps.map((step, i) => {
                const stepIsTransit = step.travel_mode === "TRANSIT";
                const td = step.transit_details;
                return (
                  <div key={i} className="flex gap-3 items-start text-xs">
                    <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center shrink-0",
                      stepIsTransit ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                    )}>
                      {stepIsTransit ? modeIcon(td?.line?.vehicle?.type ?? "BUS") : modeIcon(step.travel_mode)}
                    </div>
                    <div className="flex-1 min-w-0 pt-0.5">
                      {stepIsTransit && td ? (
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
  const [reliabilityByRoute, setReliabilityByRoute] = useState<Record<string, ReliabilityData>>({});
  const [reliabilityLoading, setReliabilityLoading] = useState(false);

  function getTransitRouteId(route: RouteOption): string {
    const transitStep = route.steps.find(s => s.travel_mode === "TRANSIT");
    return transitStep?.transit_details?.line?.short_name ?? transitStep?.transit_details?.line?.name ?? "transit";
  }

  const fetchReliabilityForRoutes = useCallback(async (routes: RouteOption[]) => {
    if (!from || !to || routes.length === 0) return;
    setReliabilityLoading(true);

    const uniqueRouteIds = [...new Set(routes.map(getTransitRouteId))];
    const results: Record<string, ReliabilityData> = {};

    try {
      await Promise.all(uniqueRouteIds.map(async (routeId) => {
        if (reliabilityByRoute[routeId]) {
          results[routeId] = reliabilityByRoute[routeId];
          return;
        }
        try {
          const q = new URLSearchParams({ origin: from, destination: to, routeId });
          const resp = await fetch(`/api/commute/reliability?${q}`);
          if (resp.ok) {
            results[routeId] = await resp.json() as ReliabilityData;
          }
        } catch {
          // skip failed route
        }
      }));
      setReliabilityByRoute((prev) => ({ ...prev, ...results }));
    } finally {
      setReliabilityLoading(false);
    }
  }, [from, to, reliabilityByRoute]);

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

      if (mode === "TRANSIT") {
        fetchReliabilityForRoutes(routes);
      }
    } catch (err) {
      setErrorByMode((prev) => ({ ...prev, [mode]: err instanceof Error ? err.message : "Could not get directions." }));
    } finally {
      setLoadingMode(null);
    }
  };

  useEffect(() => {
    const modes: TravelMode[] = ["TRANSIT", "DRIVING", "WALKING", "BICYCLING"];
    modes.forEach((m) => fetchMode(m));
  }, [from, to]);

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

      {isLoading && (
        <div className="bg-white/90 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 mb-4">
          <Loader2 className="w-8 h-8 text-teal-500 animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Finding {MODE_CONFIG[activeMode].label.toLowerCase()} routes…</p>
        </div>
      )}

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

      {!isLoading && activeMode === "TRANSIT" && (() => {
        const allDisruptions = Object.values(reliabilityByRoute).flatMap(r => r.disruptions ?? []);
        const unique = allDisruptions.filter((d, i, arr) => arr.findIndex(x => x.description === d.description) === i);
        return unique.length > 0 ? <DisruptionBanner disruptions={unique} /> : null;
      })()}

      {!isLoading && !error && currentRoutes.length > 0 && (
        <div className="space-y-3 mb-4">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full bg-teal-400" />
            <h2 className="font-display font-bold text-base text-white">
              {currentRoutes.length} Option{currentRoutes.length !== 1 ? "s" : ""} · {MODE_CONFIG[activeMode].label}
            </h2>
            {reliabilityLoading && activeMode === "TRANSIT" && (
              <Loader2 className="w-3 h-3 text-teal-400 animate-spin" />
            )}
          </div>

          {currentRoutes.map((route, i) => {
            const routeReliability = activeMode === "TRANSIT"
              ? reliabilityByRoute[getTransitRouteId(route)] ?? null
              : undefined;
            return (
              <RouteCard
                key={i}
                route={route}
                index={i}
                mode={activeMode}
                selected={selectedRoute === i}
                onSelect={() => setSelectedRoute(i)}
                reliability={routeReliability}
              />
            );
          })}
        </div>
      )}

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

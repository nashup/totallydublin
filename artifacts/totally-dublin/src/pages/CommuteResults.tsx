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
} from "lucide-react";

interface RawStep {
  travel_mode: string;
  html_instructions: string;
  duration?: { text: string };
  distance?: { text: string };
  transit_details?: {
    line?: { short_name?: string; name?: string; vehicle?: { type?: string } };
    departure_stop?: { name?: string };
    arrival_stop?: { name?: string };
    num_stops?: number;
    headsign?: string;
  };
}

interface RouteResult {
  durationText: string;
  distanceText: string;
  summary: string;
  steps: RawStep[];
}

function modeIcon(type: string) {
  switch (type?.toUpperCase()) {
    case "WALKING": return <Footprints className="w-3.5 h-3.5" />;
    case "BUS": return <Bus className="w-3.5 h-3.5" />;
    case "TRAM": return <Train className="w-3.5 h-3.5 text-emerald-600" />;
    default: return <Train className="w-3.5 h-3.5" />;
  }
}

function vehicleEmoji(type: string): string {
  switch (type?.toUpperCase()) {
    case "BUS": return "🚌";
    case "TRAM": return "🚋";
    case "HEAVY_RAIL":
    case "COMMUTER_TRAIN":
    case "RAIL": return "🚆";
    case "FERRY": return "⛴️";
    default: return "🚌";
  }
}

export default function CommuteResults() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";

  const [result, setResult] = useState<RouteResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRoute = async () => {
    if (!from || !to) return;
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams({ origin: from, destination: to, mode: "TRANSIT" });
      const resp = await fetch(`/api/directions/route?${q}`);
      const body = await resp.json() as {
        error?: string;
        routes?: Array<{
          overview_polyline: { points: string };
          summary?: string;
          legs: Array<{
            duration: { text: string };
            distance: { text: string };
            steps: RawStep[];
          }>;
        }>;
      };
      if (!resp.ok || body.error) throw new Error(body.error ?? "No route found");
      const route = body.routes?.[0];
      if (!route) throw new Error("No route returned.");
      const leg = route.legs[0];
      setResult({
        durationText: leg.duration.text,
        distanceText: leg.distance.text,
        summary: route.summary ?? "",
        steps: leg.steps,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not get directions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchRoute(); }, [from, to]);

  const viewOnMap = () => {
    const p = new URLSearchParams({ from, to });
    setLocation(`/map?${p}`);
  };

  const transitSteps = result?.steps.filter((s) => s.travel_mode === "TRANSIT") ?? [];
  const mainTransit = transitSteps[0];
  const mainVehicleType = mainTransit?.transit_details?.line?.vehicle?.type ?? "BUS";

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
      <p className="text-white/50 text-sm mb-6 ml-11">
        {format(new Date(), "EEEE, MMMM d, h:mm a")}
      </p>

      {/* Journey summary chip */}
      {from && to && (
        <div className="bg-white/10 rounded-xl px-4 py-2.5 mb-5 flex items-center gap-2 border border-white/10">
          <Navigation className="w-3.5 h-3.5 text-teal-400 flex-shrink-0" />
          <p className="text-xs text-white/70 truncate">
            <span className="text-white font-semibold">{from}</span>
            <span className="mx-1.5 text-white/40">→</span>
            <span className="text-white font-semibold">{to}</span>
          </p>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="bg-white/90 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 mb-6">
          <Loader2 className="w-8 h-8 text-teal-500 animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Finding best transit route…</p>
        </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="bg-red-50/90 rounded-2xl p-5 mb-6 border border-red-200/50">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-sm text-red-800 mb-1">Could not find a route</p>
              <p className="text-xs text-red-600 mb-3">{error}</p>
              <button
                onClick={fetchRoute}
                className="flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-700"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Try again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Results */}
      {result && !loading && (
        <>
          {/* Best route card */}
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-2 h-2 rounded-full bg-teal-400" />
              <h2 className="font-display font-bold text-lg text-white">Best Route</h2>
            </div>

            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50">
              {/* Duration row */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-teal-600" />
                  <span className="text-2xl font-black text-slate-800">{result.durationText}</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Ruler className="w-3.5 h-3.5" />
                  {result.distanceText}
                </div>
              </div>

              {result.summary && (
                <p className="text-xs text-slate-500 mb-3">Via {result.summary}</p>
              )}

              {/* Step pills */}
              <div className="flex items-center gap-1.5 flex-wrap mb-4">
                {result.steps.map((step, i) => {
                  const isTransit = step.travel_mode === "TRANSIT";
                  const td = step.transit_details;
                  const shortName = td?.line?.short_name ?? td?.line?.name ?? "";
                  const vType = td?.line?.vehicle?.type ?? "BUS";
                  return (
                    <div key={i} className="flex items-center gap-1">
                      {i > 0 && <span className="text-slate-300 text-xs">›</span>}
                      <span
                        className={`flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-lg ${
                          isTransit
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {isTransit
                          ? <>{vehicleEmoji(vType)} {shortName || vType}</>
                          : <><Footprints className="w-3 h-3" /> Walk</>
                        }
                        {step.duration?.text && (
                          <span className="font-normal opacity-70">· {step.duration.text}</span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Transit detail for main leg */}
              {mainTransit?.transit_details && (
                <div className="bg-slate-50 rounded-xl px-3 py-2.5 mb-4 text-xs text-slate-600">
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

              {/* Action buttons */}
              <div className="flex gap-2">
                <button
                  onClick={viewOnMap}
                  className="flex-1 flex items-center justify-center gap-2 bg-teal-500 hover:bg-teal-600 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm shadow-md shadow-teal-500/20"
                >
                  <Map className="w-4 h-4" />
                  View on Map
                </button>
              </div>
            </div>
          </div>

          {/* All steps */}
          {result.steps.length > 0 && (
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-2 h-2 rounded-full bg-blue-400" />
                <h2 className="font-display font-bold text-lg text-white">Step by Step</h2>
              </div>
              <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50 space-y-3">
                {result.steps.map((step, i) => {
                  const isTransit = step.travel_mode === "TRANSIT";
                  const td = step.transit_details;
                  return (
                    <div key={i} className="flex gap-3 items-start text-xs">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        isTransit ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}>
                        {isTransit
                          ? modeIcon(td?.line?.vehicle?.type ?? "BUS")
                          : <Footprints className="w-3.5 h-3.5" />
                        }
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
            </div>
          )}
        </>
      )}

      <p className="text-center text-[10px] text-white/20 mt-2">Transit data via Google Maps</p>
    </div>
  );
}

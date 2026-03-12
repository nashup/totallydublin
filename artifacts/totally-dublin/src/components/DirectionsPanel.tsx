import { useState, useCallback, useRef, useEffect } from "react";
import { Navigation, X, Car, Bike, Footprints, Train, ArrowUpDown, Loader2, ChevronLeft, LocateFixed } from "lucide-react";
import { cn } from "@/lib/utils";

type TravelMode = "DRIVING" | "BICYCLING" | "WALKING" | "TRANSIT";

export interface RouteOverlay {
  path: { lat: number; lng: number }[];
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
}

interface DirectionsPanelProps {
  onRoute: (route: RouteOverlay | null) => void;
  initialFrom?: string;
  initialTo?: string;
  onBack?: () => void;
}

interface RawStep {
  travel_mode: string;
  html_instructions: string;
  duration?: { text: string };
  transit_details?: {
    line?: { short_name?: string; name?: string; vehicle?: { type?: string } };
    departure_stop?: { name?: string };
    arrival_stop?: { name?: string };
    num_stops?: number;
    headsign?: string;
  };
}

interface DisplayRoute {
  durationText: string;
  distanceText: string;
  summary: string;
  steps: RawStep[];
}

function decodePolyline(encoded: string): { lat: number; lng: number }[] {
  const pts: { lat: number; lng: number }[] = [];
  let i = 0, lat = 0, lng = 0;
  while (i < encoded.length) {
    let b: number, shift = 0, result = 0;
    do { b = encoded.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += (result & 1) ? ~(result >> 1) : result >> 1;
    shift = 0; result = 0;
    do { b = encoded.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lng += (result & 1) ? ~(result >> 1) : result >> 1;
    pts.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return pts;
}

function modeEmoji(type: string): string {
  switch (type?.toUpperCase()) {
    case "WALKING": return "🚶";
    case "BUS": return "🚌";
    case "TRAM": return "🚋";
    case "HEAVY_RAIL":
    case "COMMUTER_TRAIN":
    case "RAIL": return "🚆";
    case "SUBWAY": return "🚇";
    case "FERRY": return "⛴️";
    case "BICYCLING": return "🚴";
    default: return "🚌";
  }
}

export function DirectionsPanel({ onRoute, initialFrom, initialTo, onBack }: DirectionsPanelProps) {
  const [open, setOpen] = useState(true);
  const [from, setFrom] = useState(initialFrom ?? "");
  const [to, setTo] = useState(initialTo ?? "");
  const [mode, setMode] = useState<TravelMode>(initialFrom && initialTo ? "TRANSIT" : "DRIVING");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [displayRoute, setDisplayRoute] = useState<DisplayRoute | null>(null);
  const [locating, setLocating] = useState(false);
  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);
  const autoSearched = useRef(false);

  const clearResults = useCallback(() => {
    setDisplayRoute(null);
    setError(null);
    onRoute(null);
  }, [onRoute]);

  useEffect(() => {
    if (!open) return;
    const fromEl = fromRef.current;
    const toEl = toRef.current;
    if (!fromEl || !toEl || !window.google?.maps?.places) return;

    const dublinBounds = new window.google.maps.LatLngBounds(
      { lat: 53.18, lng: -6.60 },
      { lat: 53.58, lng: -5.95 },
    );
    const opts: google.maps.places.AutocompleteOptions = {
      componentRestrictions: { country: "ie" },
      bounds: dublinBounds,
      strictBounds: false,
      fields: ["formatted_address", "name"],
    };

    const fromAC = new window.google.maps.places.Autocomplete(fromEl, opts);
    const toAC = new window.google.maps.places.Autocomplete(toEl, opts);

    const fl = fromAC.addListener("place_changed", () => {
      const p = fromAC.getPlace();
      const addr = p.formatted_address ?? p.name ?? "";
      if (addr) { setFrom(addr); clearResults(); }
    });
    const tl = toAC.addListener("place_changed", () => {
      const p = toAC.getPlace();
      const addr = p.formatted_address ?? p.name ?? "";
      if (addr) { setTo(addr); clearResults(); }
    });

    return () => {
      window.google.maps.event.removeListener(fl);
      window.google.maps.event.removeListener(tl);
    };
  }, [open, clearResults]);

  const handleSearch = useCallback(async () => {
    const fromTrim = from.trim();
    const toTrim = to.trim();
    if (!fromTrim || !toTrim) {
      setError("Please enter both origin and destination.");
      return;
    }
    setLoading(true);
    clearResults();

    try {
      const params = new URLSearchParams({ origin: fromTrim, destination: toTrim, mode });
      const resp = await fetch(`/api/directions/route?${params}`);
      const body = await resp.json() as {
        error?: string;
        routes?: Array<{
          overview_polyline: { points: string };
          summary?: string;
          legs: Array<{
            start_location: { lat: number; lng: number };
            end_location: { lat: number; lng: number };
            duration: { text: string };
            distance: { text: string };
            steps: RawStep[];
          }>;
        }>;
      };

      if (!resp.ok) {
        throw new Error(body.error ?? `Server error (${resp.status})`);
      }

      const route = body.routes?.[0];
      if (!route) throw new Error("No route returned.");

      const leg = route.legs[0];
      const path = decodePolyline(route.overview_polyline.points);

      onRoute({ path, origin: leg.start_location, destination: leg.end_location });

      setDisplayRoute({
        durationText: leg.duration.text,
        distanceText: leg.distance.text,
        summary: route.summary ?? "",
        steps: leg.steps,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to get directions.");
      onRoute(null);
    } finally {
      setLoading(false);
    }
  }, [from, to, mode, clearResults, onRoute]);

  // Auto-search when navigated from Commute Advisor with pre-filled from/to
  useEffect(() => {
    if (autoSearched.current) return;
    if (!initialFrom || !initialTo) return;
    autoSearched.current = true;
    const timer = setTimeout(handleSearch, 600);
    return () => clearTimeout(timer);
  }, [handleSearch, initialFrom, initialTo]);

  const swap = useCallback(() => {
    setFrom(to);
    setTo(from);
    clearResults();
  }, [from, to, clearResults]);

  const close = useCallback(() => {
    setOpen(false);
    clearResults();
    setFrom("");
    setTo("");
  }, [clearResults]);

  const useCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setFrom(`${latitude.toFixed(6)},${longitude.toFixed(6)}`);
        if (fromRef.current) fromRef.current.value = "My Location";
        setFrom(`${latitude.toFixed(6)},${longitude.toFixed(6)}`);
        clearResults();
        setLocating(false);
      },
      () => {
        setError("Could not get your location. Please check permissions.");
        setLocating(false);
      },
      { timeout: 8000, maximumAge: 60000 }
    );
  }, [clearResults]);

  if (!open) {
    return (
      <button
        onClick={() => { setOpen(true); setTimeout(() => fromRef.current?.focus(), 100); }}
        className="absolute top-4 left-4 z-10 glass-panel rounded-2xl px-4 py-2.5 flex items-center gap-2 text-sm font-bold text-primary hover:bg-primary/10 transition-all shadow-lg"
      >
        <Navigation className="w-4 h-4" />
        Directions
      </button>
    );
  }

  return (
    <div className="absolute top-4 left-4 z-10 glass-panel rounded-2xl w-[calc(100%-2rem)] max-w-[340px] max-h-[calc(100%-5rem)] flex flex-col shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2">
          {onBack ? (
            <button
              onClick={onBack}
              className="text-muted-foreground hover:text-foreground transition-colors mr-1"
              title="Back to results"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          ) : null}
          <div className="flex items-center gap-2 text-sm font-bold text-primary">
            <Navigation className="w-4 h-4" />
            Directions
          </div>
        </div>
        <button onClick={close} className="text-muted-foreground hover:text-foreground transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Inputs */}
      <div className="px-4 pt-3 pb-2 space-y-2 shrink-0">
        {/* From row */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={useCurrentLocation}
            disabled={locating}
            title="Use my current location"
            className="shrink-0 w-7 h-7 flex items-center justify-center rounded-lg bg-white/5 hover:bg-primary/20 text-muted-foreground hover:text-primary transition-colors disabled:opacity-50"
          >
            {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LocateFixed className="w-3.5 h-3.5" />}
          </button>
          <div className="relative flex-1">
            <div className="w-2.5 h-2.5 rounded-full bg-green-400 absolute left-3 top-1/2 -translate-y-1/2 z-10 shadow-sm" />
            <input
              ref={fromRef}
              type="text"
              placeholder="From — e.g. Dublin Airport"
              value={from}
              onChange={(e) => { setFrom(e.target.value); clearResults(); }}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="w-full bg-white/5 border border-white/10 rounded-xl pl-8 pr-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary/60 transition-colors"
            />
          </div>
        </div>

        {/* Swap + To row */}
        <div className="flex items-center gap-1.5">
          <button onClick={swap} title="Swap" className="shrink-0 w-7 h-7 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-primary transition-colors">
            <ArrowUpDown className="w-3.5 h-3.5" />
          </button>
          <div className="relative flex-1">
            <div className="w-2.5 h-2.5 rounded-full bg-red-400 absolute left-3 top-1/2 -translate-y-1/2 z-10 shadow-sm" />
            <input
              ref={toRef}
              type="text"
              placeholder="To — e.g. Trinity College"
              value={to}
              onChange={(e) => { setTo(e.target.value); clearResults(); }}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="w-full bg-white/5 border border-white/10 rounded-xl pl-8 pr-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary/60 transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Mode pills */}
      <div className="px-4 pb-3 grid grid-cols-4 gap-1.5 shrink-0">
        {(
          [
            { id: "DRIVING", icon: Car, label: "Drive" },
            { id: "BICYCLING", icon: Bike, label: "Bike" },
            { id: "WALKING", icon: Footprints, label: "Walk" },
            { id: "TRANSIT", icon: Train, label: "Transit" },
          ] as const
        ).map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            onClick={() => { setMode(id); clearResults(); }}
            className={cn(
              "flex flex-col items-center gap-1 py-2.5 rounded-xl text-xs font-semibold transition-all",
              mode === id
                ? "bg-primary text-white shadow-md"
                : "bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-foreground",
            )}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Search button */}
      <div className="px-4 pb-3 shrink-0">
        <button
          onClick={handleSearch}
          disabled={loading || !from.trim() || !to.trim()}
          className="w-full bg-primary text-white font-bold py-2.5 rounded-xl text-sm hover:bg-primary/80 transition-all disabled:opacity-40 flex items-center justify-center gap-2"
        >
          {loading ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Searching…</>
          ) : (
            <><Navigation className="w-4 h-4" /> Get Directions</>
          )}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="mx-4 mb-3 shrink-0 text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2.5">
          <p>{error}</p>
        </div>
      )}

      {/* Results — scrollable */}
      <div className="overflow-y-auto flex-1 min-h-0">
        {displayRoute && (
          <div className="border-t border-white/10 px-4 py-3">
            <div className="flex items-baseline justify-between mb-1">
              <span className="text-2xl font-black text-primary">{displayRoute.durationText}</span>
              <span className="text-sm text-muted-foreground">{displayRoute.distanceText}</span>
            </div>
            {displayRoute.summary && (
              <p className="text-xs text-muted-foreground mb-3">Via {displayRoute.summary}</p>
            )}

            <div className="space-y-2 text-xs">
              {displayRoute.steps.map((step, i) => {
                const isTransit = step.travel_mode === "TRANSIT";
                const td = step.transit_details;

                if (isTransit && td) {
                  const line = td.line;
                  const shortName = line?.short_name ?? line?.name ?? "";
                  const vehicleType = line?.vehicle?.type ?? "BUS";
                  return (
                    <div key={i} className="flex gap-2 items-start rounded-lg bg-white/5 px-2 py-2">
                      <span className="text-base shrink-0 leading-none mt-0.5">{modeEmoji(vehicleType)}</span>
                      <div className="flex-1 min-w-0">
                        {shortName && (
                          <span className="bg-primary/20 text-primary text-[10px] font-bold px-1.5 py-0.5 rounded mr-1.5">
                            {shortName}
                          </span>
                        )}
                        <span className="font-semibold text-foreground/90">
                          {td.headsign ?? td.arrival_stop?.name ?? ""}
                        </span>
                        <p className="text-muted-foreground mt-0.5">
                          {td.departure_stop?.name && `From ${td.departure_stop.name}`}
                          {td.num_stops != null && ` · ${td.num_stops} stop${td.num_stops !== 1 ? "s" : ""}`}
                          {step.duration?.text && ` · ${step.duration.text}`}
                        </p>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={i} className="flex gap-2 leading-relaxed">
                    {mode === "TRANSIT" ? (
                      <span className="text-sm shrink-0 leading-none mt-0.5">{modeEmoji(step.travel_mode)}</span>
                    ) : (
                      <span className="text-muted-foreground shrink-0 w-4 text-right">{i + 1}.</span>
                    )}
                    <span
                      className="text-foreground/90"
                      dangerouslySetInnerHTML={{ __html: step.html_instructions }}
                    />
                  </div>
                );
              })}
            </div>

            <p className="text-[10px] text-muted-foreground/40 mt-3 text-right">via Google Maps</p>
          </div>
        )}
      </div>
    </div>
  );
}

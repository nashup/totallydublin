import { useState, useCallback, useRef, useEffect } from "react";
import { Navigation, X, Car, Bike, Footprints, Train, ArrowUpDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type TravelMode = "DRIVING" | "BICYCLING" | "WALKING" | "TRANSIT";

interface DirectionsPanelProps {
  onGoogleRoute: (result: google.maps.DirectionsResult | null) => void;
}

function legModeEmoji(mode: string): string {
  switch (mode?.toUpperCase()) {
    case "WALKING": return "🚶";
    case "BUS": return "🚌";
    case "TRAM": return "🚋";
    case "HEAVY_RAIL":
    case "COMMUTER_TRAIN":
    case "HIGH_SPEED_TRAIN":
    case "RAIL": return "🚆";
    case "SUBWAY": return "🚇";
    case "FERRY": return "⛴️";
    case "BICYCLING": return "🚴";
    default: return "🚌";
  }
}

export function DirectionsPanel({ onGoogleRoute }: DirectionsPanelProps) {
  const [open, setOpen] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [mode, setMode] = useState<TravelMode>("DRIVING");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<google.maps.DirectionsResult | null>(null);
  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);

  const clearResults = useCallback(() => {
    setResult(null);
    setError(null);
    onGoogleRoute(null);
  }, [onGoogleRoute]);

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
      const params = new URLSearchParams({
        origin: fromTrim,
        destination: toTrim,
        mode,
      });
      const resp = await fetch(`/api/directions/route?${params}`);
      const body = await resp.json() as { error?: string; routes?: unknown[] };

      if (!resp.ok) {
        throw new Error(body.error ?? `Server error (${resp.status})`);
      }

      const directionsResult = body as unknown as google.maps.DirectionsResult;
      setResult(directionsResult);
      onGoogleRoute(directionsResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to get directions.");
      onGoogleRoute(null);
    } finally {
      setLoading(false);
    }
  }, [from, to, mode, clearResults, onGoogleRoute]);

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

  if (!open) {
    return (
      <button
        onClick={() => { setOpen(true); setTimeout(() => fromRef.current?.focus(), 100); }}
        className="absolute top-6 left-6 z-10 glass-panel rounded-2xl px-4 py-2.5 flex items-center gap-2 text-sm font-bold text-primary hover:bg-primary/10 transition-all shadow-lg"
      >
        <Navigation className="w-4 h-4" />
        Directions
      </button>
    );
  }

  const route = result?.routes?.[0];
  const leg = route?.legs?.[0] as (google.maps.DirectionsLeg & { steps: (google.maps.DirectionsStep & { html_instructions?: string; transit?: { line?: { short_name?: string; name?: string; vehicle?: { type?: string } }; departure_stop?: { name?: string }; arrival_stop?: { name?: string }; num_stops?: number; headsign?: string } })[] }) | undefined;

  return (
    <div className="absolute top-6 left-6 z-10 glass-panel rounded-2xl w-[320px] max-h-[calc(100vh-8rem)] flex flex-col shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2 text-sm font-bold text-primary">
          <Navigation className="w-4 h-4" />
          Directions
        </div>
        <button onClick={close} className="text-muted-foreground hover:text-foreground transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Inputs */}
      <div className="px-4 pt-3 pb-2 space-y-2 shrink-0">
        <div className="relative">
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

        <div className="flex items-center gap-2">
          <button
            onClick={swap}
            title="Swap"
            className="ml-1 text-muted-foreground hover:text-primary transition-colors"
          >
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
        {leg && (
          <div className="border-t border-white/10 px-4 py-3">
            {/* Summary */}
            <div className="flex items-baseline justify-between mb-1">
              <span className="text-2xl font-black text-primary">{leg.duration?.text}</span>
              <span className="text-sm text-muted-foreground">{leg.distance?.text}</span>
            </div>
            {route?.summary && (
              <p className="text-xs text-muted-foreground mb-3">Via {route.summary}</p>
            )}

            {/* Steps */}
            <div className="space-y-2 text-xs">
              {leg.steps?.map((step, i) => {
                const isTransit = step.travel_mode === "TRANSIT";
                const transit = step.transit;
                const instruction = step.html_instructions ?? (step as { instructions?: string }).instructions ?? "";

                if (isTransit && transit) {
                  const line = transit.line;
                  const shortName = line?.short_name ?? line?.name ?? "";
                  const vehicleType = line?.vehicle?.type ?? "BUS";
                  return (
                    <div key={i} className="flex gap-2 items-start rounded-lg bg-white/5 px-2 py-2">
                      <span className="text-base shrink-0 leading-none mt-0.5">{legModeEmoji(vehicleType)}</span>
                      <div className="flex-1 min-w-0">
                        {shortName && (
                          <span className="bg-primary/20 text-primary text-[10px] font-bold px-1.5 py-0.5 rounded mr-1.5">
                            {shortName}
                          </span>
                        )}
                        <span className="font-semibold text-foreground/90">
                          {transit.headsign ?? transit.arrival_stop?.name ?? ""}
                        </span>
                        <p className="text-muted-foreground mt-0.5">
                          {transit.departure_stop?.name && `From ${transit.departure_stop.name}`}
                          {transit.num_stops && ` · ${transit.num_stops} stop${transit.num_stops > 1 ? "s" : ""}`}
                          {step.duration?.text && ` · ${step.duration.text}`}
                        </p>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={i} className="flex gap-2 leading-relaxed">
                    {mode === "TRANSIT" && (
                      <span className="text-sm shrink-0 leading-none mt-0.5">{legModeEmoji(step.travel_mode ?? "")}</span>
                    )}
                    {mode !== "TRANSIT" && (
                      <span className="text-muted-foreground shrink-0 w-4 text-right">{i + 1}.</span>
                    )}
                    <span
                      className="text-foreground/90"
                      dangerouslySetInnerHTML={{ __html: instruction }}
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

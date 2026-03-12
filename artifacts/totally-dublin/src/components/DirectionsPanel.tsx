import { useState, useCallback, useRef, useEffect } from "react";
import { Navigation, X, Car, Bike, Footprints, Train, ArrowUpDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type TravelMode = "DRIVING" | "BICYCLING" | "WALKING" | "TRANSIT";

interface TransitStep {
  instruction: string;
  distanceMetres: number;
}

interface TransitLeg {
  mode: string;
  durationSecs: number;
  distanceMetres: number;
  from: { name: string; lat: number; lng: number };
  to: { name: string; lat: number; lng: number };
  routeShortName: string | null;
  routeLongName: string | null;
  headsign: string | null;
  steps: TransitStep[];
}

interface TransitItinerary {
  durationSecs: number;
  walkTimeSecs: number;
  transitTimeSecs: number;
  startTime: string;
  endTime: string;
  legs: TransitLeg[];
}

interface DirectionsPanelProps {
  onGoogleRoute: (result: google.maps.DirectionsResult | null) => void;
}

function fmtDuration(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.round((secs % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m} min`;
}

function fmtDist(metres: number): string {
  return metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${metres} m`;
}

function modeEmoji(mode: string): string {
  switch (mode) {
    case "WALK": return "🚶";
    case "BUS": return "🚌";
    case "TRAM": return "🚋";
    case "RAIL": return "🚆";
    case "SUBWAY": return "🚇";
    case "FERRY": return "⛴️";
    default: return "🚌";
  }
}

function modeColor(mode: string): string {
  switch (mode) {
    case "WALK": return "text-gray-400";
    case "BUS": return "text-blue-400";
    case "TRAM": return "text-green-400";
    case "RAIL": return "text-orange-400";
    default: return "text-primary";
  }
}

export function DirectionsPanel({ onGoogleRoute }: DirectionsPanelProps) {
  const [open, setOpen] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [mode, setMode] = useState<TravelMode>("DRIVING");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleResult, setGoogleResult] = useState<google.maps.DirectionsResult | null>(null);
  const [transitItins, setTransitItins] = useState<TransitItinerary[] | null>(null);
  const [selectedItin, setSelectedItin] = useState(0);
  const [ntaUnavailable, setNtaUnavailable] = useState(false);
  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);

  const clearResults = useCallback(() => {
    setGoogleResult(null);
    setTransitItins(null);
    setError(null);
    setNtaUnavailable(false);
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
      fields: ["formatted_address", "name", "geometry"],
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

  const geocode = useCallback((address: string): Promise<{ lat: number; lng: number }> => {
    return new Promise((resolve, reject) => {
      const gc = new window.google.maps.Geocoder();
      gc.geocode({ address: `${address}, Dublin, Ireland`, region: "IE" }, (results, status) => {
        if (status === "OK" && results?.[0]) {
          const loc = results[0].geometry.location;
          resolve({ lat: loc.lat(), lng: loc.lng() });
        } else {
          reject(new Error(`Could not find "${address}" — try a more specific address`));
        }
      });
    });
  }, []);

  const getGoogleDirections = useCallback(
    (fromText: string, toText: string, travelMode: google.maps.TravelMode): Promise<google.maps.DirectionsResult> => {
      return new Promise((resolve, reject) => {
        const svc = new window.google.maps.DirectionsService();
        svc.route(
          {
            origin: `${fromText}, Dublin, Ireland`,
            destination: `${toText}, Dublin, Ireland`,
            travelMode,
            region: "IE",
          },
          (result, status) => {
            if (status === "OK" && result) resolve(result);
            else reject(new Error(`No route found (${status}). Try different addresses.`));
          },
        );
      });
    },
    [],
  );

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
      if (mode === "TRANSIT") {
        const [fromCoords, toCoords] = await Promise.all([geocode(fromTrim), geocode(toTrim)]);
        const params = new URLSearchParams({
          fromLat: fromCoords.lat.toString(),
          fromLng: fromCoords.lng.toString(),
          toLat: toCoords.lat.toString(),
          toLng: toCoords.lng.toString(),
        });
        const resp = await fetch(`/api/directions/transit?${params}`);
        if (!resp.ok) {
          if (resp.status === 503) {
            setNtaUnavailable(true);
            const result = await getGoogleDirections(fromTrim, toTrim, window.google.maps.TravelMode.TRANSIT);
            setGoogleResult(result);
            onGoogleRoute(result);
          } else {
            const body = await resp.json().catch(() => ({})) as { error?: string };
            throw new Error(body.error ?? `Server error (${resp.status})`);
          }
          return;
        }
        const data = (await resp.json()) as { itineraries: TransitItinerary[] };
        setTransitItins(data.itineraries);
        setSelectedItin(0);
      } else {
        const gmMode: Record<TravelMode, google.maps.TravelMode> = {
          DRIVING: window.google.maps.TravelMode.DRIVING,
          BICYCLING: window.google.maps.TravelMode.BICYCLING,
          WALKING: window.google.maps.TravelMode.WALKING,
          TRANSIT: window.google.maps.TravelMode.TRANSIT,
        };
        const result = await getGoogleDirections(fromTrim, toTrim, gmMode[mode]);
        setGoogleResult(result);
        onGoogleRoute(result);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to get directions.");
      onGoogleRoute(null);
    } finally {
      setLoading(false);
    }
  }, [from, to, mode, clearResults, geocode, getGoogleDirections, onGoogleRoute]);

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

  const leg0 = googleResult?.routes[0]?.legs[0];
  const summary = googleResult?.routes[0]?.summary;
  const itin = transitItins?.[selectedItin];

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

      {/* Error / NTA unavailable */}
      {error && !ntaUnavailable && (
        <div className="mx-4 mb-3 shrink-0 text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2.5">
          <p>{error}</p>
        </div>
      )}

      {ntaUnavailable && (
        <div className="mx-4 mb-3 shrink-0 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2.5 flex items-start gap-2">
          <span className="shrink-0 mt-0.5">ℹ️</span>
          <p>NTA Journey Planner unavailable — showing Google Transit route instead.</p>
        </div>
      )}

      {/* Results — scrollable */}
      <div className="overflow-y-auto flex-1 min-h-0">
        {/* Google route result */}
        {leg0 && (
          <div className="border-t border-white/10 px-4 py-3">
            <div className="flex items-baseline justify-between mb-1">
              <span className="text-2xl font-black text-primary">{leg0.duration?.text}</span>
              <span className="text-sm text-muted-foreground">{leg0.distance?.text}</span>
            </div>
            {summary && (
              <p className="text-xs text-muted-foreground mb-3">Via {summary}</p>
            )}
            <div className="space-y-2 text-xs">
              {leg0.steps?.map((step, i) => (
                <div key={i} className="flex gap-2 leading-relaxed">
                  <span className="text-muted-foreground shrink-0 w-4 text-right">{i + 1}.</span>
                  <span
                    className="text-foreground/90"
                    dangerouslySetInnerHTML={{ __html: step.instructions }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* NTA Transit results */}
        {transitItins && (
          <div className="border-t border-white/10 px-4 py-3">
            {transitItins.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No public transport routes found for this journey.</p>
            ) : (
              <>
                {/* Itinerary tabs */}
                {transitItins.length > 1 && (
                  <div className="flex gap-1.5 mb-3">
                    {transitItins.map((itin, i) => (
                      <button
                        key={i}
                        onClick={() => setSelectedItin(i)}
                        className={cn(
                          "flex-1 py-2 text-xs font-semibold rounded-xl transition-all",
                          selectedItin === i
                            ? "bg-primary text-white"
                            : "bg-white/5 text-muted-foreground hover:bg-white/10",
                        )}
                      >
                        Option {i + 1}
                        <br />
                        <span className="text-[10px] opacity-75">{fmtDuration(itin.durationSecs)}</span>
                      </button>
                    ))}
                  </div>
                )}

                {itin && (
                  <>
                    <div className="flex items-baseline justify-between mb-1">
                      <span className="text-2xl font-black text-primary">{fmtDuration(itin.durationSecs)}</span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(itin.startTime).toLocaleTimeString("en-IE", { hour: "2-digit", minute: "2-digit" })}
                        {" – "}
                        {new Date(itin.endTime).toLocaleTimeString("en-IE", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    {(itin.walkTimeSecs > 0 || itin.transitTimeSecs > 0) && (
                      <p className="text-xs text-muted-foreground mb-3">
                        🚶 {fmtDuration(itin.walkTimeSecs)} walk · 🚌 {fmtDuration(itin.transitTimeSecs)} transit
                      </p>
                    )}

                    <div className="space-y-3">
                      {itin.legs.map((leg, i) => (
                        <div key={i} className="flex gap-3 items-start">
                          <span className="text-lg leading-none shrink-0 mt-0.5">{modeEmoji(leg.mode)}</span>
                          <div className="flex-1 min-w-0">
                            {leg.mode === "WALK" ? (
                              <p className={cn("text-xs", modeColor(leg.mode))}>
                                Walk {fmtDuration(leg.durationSecs)}
                                {leg.distanceMetres > 0 && ` (${fmtDist(leg.distanceMetres)})`}
                                {leg.to.name ? ` to ${leg.to.name}` : ""}
                              </p>
                            ) : (
                              <div>
                                <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                                  {leg.routeShortName && (
                                    <span className="bg-primary/20 text-primary text-[10px] font-bold px-1.5 py-0.5 rounded">
                                      {leg.routeShortName}
                                    </span>
                                  )}
                                  <span className={cn("text-xs font-semibold", modeColor(leg.mode))}>
                                    {leg.headsign ?? leg.to.name}
                                  </span>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  from {leg.from.name} · {fmtDuration(leg.durationSecs)}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <p className="text-[10px] text-muted-foreground/50 mt-3 text-right">
                      via nationaltransport.ie
                    </p>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

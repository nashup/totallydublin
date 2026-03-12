import { useState, useCallback, useMemo } from "react";
import { GoogleMap, MarkerF, TrafficLayer, InfoWindowF, Polyline } from "@react-google-maps/api";
import { mapDarkStyle } from "@/lib/utils";
import { Loader2, Layers, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useGetLiveVehicles, useGetTransportAlerts } from "@workspace/api-client-react";
import type { BusResponse, LuasResponse, DartResponse, EventsResponse } from "@workspace/api-client-react";
import { DirectionsPanel, type RouteOverlay } from "./DirectionsPanel";
import { AlertsPanel } from "./AlertsPanel";
import { useGoogleMaps } from "@/context/GoogleMapsProvider";

interface DublinMapProps {
  busData?: BusResponse;
  luasData?: LuasResponse;
  dartData?: DartResponse;
  eventsData?: EventsResponse;
  initialFrom?: string;
  initialTo?: string;
  onBack?: () => void;
}

const mapContainerStyle = { width: "100%", height: "100%" };
const center = { lat: 53.3498, lng: -6.2603 };
const mapOptions = {
  styles: mapDarkStyle,
  disableDefaultUI: true,
  zoomControl: true,
  gestureHandling: "greedy",
};

function makeBusSvg(bearing: number) {
  const r = bearing ?? 0;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><g transform="rotate(${r},14,14)"><circle cx="14" cy="14" r="13" fill="#FBBF24" stroke="#1a1a2e" stroke-width="2"/><text x="14" y="19" text-anchor="middle" font-size="14" font-family="Arial" font-weight="bold" fill="#1a1a2e">🚌</text></g></svg>`)}`;
}

function makePinSvg(color: string) {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='${color}' stroke='#171926' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z'/><circle cx='12' cy='10' r='3' fill='#171926'/></svg>`)}`;
}

export function DublinMap({ busData, luasData, dartData, eventsData, initialFrom, initialTo, onBack }: DublinMapProps) {
  const { isLoaded } = useGoogleMaps();

  const [, setMap] = useState<google.maps.Map | null>(null);
  const [showTraffic, setShowTraffic] = useState(true);
  const [showTransit, setShowTransit] = useState(true);
  const [showEvents, setShowEvents] = useState(true);
  const [showVehicles, setShowVehicles] = useState(true);
  const [layersOpen, setLayersOpen] = useState(false);
  const [activeMarker, setActiveMarker] = useState<{ type: string; id: string; data: any } | null>(null);
  const [routeOverlay, setRouteOverlay] = useState<RouteOverlay | null>(null);

  const { data: vehiclesData } = useGetLiveVehicles({
    query: { refetchInterval: 60000, enabled: isLoaded && showVehicles },
  });

  const { data: alertsData, isLoading: alertsLoading } = useGetTransportAlerts({
    query: { refetchInterval: 90000, enabled: isLoaded },
  });

  const onLoad = useCallback((map: google.maps.Map) => setMap(map), []);
  const onUnmount = useCallback(() => setMap(null), []);

  const busSvgs = useMemo(() => {
    const cache: Record<number, string> = {};
    for (let b = 0; b < 360; b += 45) cache[b] = makeBusSvg(b);
    return cache;
  }, []);

  const getBusSvg = useCallback((bearing?: number) => {
    const rounded = Math.round((bearing ?? 0) / 45) * 45 % 360;
    return busSvgs[rounded] ?? makeBusSvg(0);
  }, [busSvgs]);

  if (!isLoaded) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-background">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-background">
      <GoogleMap
        mapContainerStyle={mapContainerStyle}
        center={center}
        zoom={13}
        options={mapOptions}
        onLoad={onLoad}
        onUnmount={onUnmount}
        onClick={() => { setActiveMarker(null); setLayersOpen(false); }}
      >
        {showTraffic && <TrafficLayer />}

        {/* Live NTA Vehicles */}
        {showVehicles && vehiclesData?.vehicles.map((v) => (
          <MarkerF
            key={`vehicle-${v.id}`}
            position={{ lat: v.lat, lng: v.lng }}
            icon={{
              url: getBusSvg(v.bearing),
              scaledSize: new window.google.maps.Size(26, 26),
              anchor: new window.google.maps.Point(13, 13),
            }}
            onClick={() => setActiveMarker({ type: "vehicle", id: v.id, data: v })}
          />
        ))}

        {/* Bus Stops */}
        {showTransit && busData?.stops.map((stop) => (
          <MarkerF
            key={`bus-stop-${stop.stopId}`}
            position={{ lat: stop.lat, lng: stop.lng }}
            icon={{
              url: makePinSvg("#FBBF24"),
              scaledSize: new window.google.maps.Size(28, 28),
              anchor: new window.google.maps.Point(14, 28),
            }}
            onClick={() => setActiveMarker({ type: "bus", id: stop.stopId, data: stop })}
          />
        ))}

        {/* Luas Stations */}
        {showTransit && luasData?.stations.map((station) => (
          <MarkerF
            key={`luas-${station.code}`}
            position={{ lat: station.lat, lng: station.lng }}
            icon={{
              url: makePinSvg(station.line === "green" ? "#10B981" : "#E11D48"),
              scaledSize: new window.google.maps.Size(32, 32),
              anchor: new window.google.maps.Point(16, 32),
            }}
            onClick={() => setActiveMarker({ type: "luas", id: station.code, data: station })}
          />
        ))}

        {/* DART Stations */}
        {showTransit && dartData?.stations.map((station) => (
          <MarkerF
            key={`dart-${station.code}`}
            position={{ lat: station.lat, lng: station.lng }}
            icon={{
              url: makePinSvg("#34D399"),
              scaledSize: new window.google.maps.Size(32, 32),
              anchor: new window.google.maps.Point(16, 32),
            }}
            onClick={() => setActiveMarker({ type: "dart", id: station.code, data: station })}
          />
        ))}

        {/* Events */}
        {showEvents && eventsData?.events.map((event) => (
          <MarkerF
            key={`event-${event.id}`}
            position={{ lat: event.lat, lng: event.lng }}
            icon={{
              url: makePinSvg("#8B5CF6"),
              scaledSize: new window.google.maps.Size(36, 36),
              anchor: new window.google.maps.Point(18, 36),
            }}
            onClick={() => setActiveMarker({ type: "event", id: event.id, data: event })}
          />
        ))}

        {/* Directions route overlay */}
        {routeOverlay && (
          <>
            <Polyline
              path={routeOverlay.path}
              options={{
                strokeColor: "#6366F1",
                strokeWeight: 5,
                strokeOpacity: 0.9,
                zIndex: 10,
              }}
            />
            <MarkerF
              position={routeOverlay.origin}
              icon={{
                url: makePinSvg("#22C55E"),
                scaledSize: new window.google.maps.Size(36, 36),
                anchor: new window.google.maps.Point(18, 36),
              }}
            />
            <MarkerF
              position={routeOverlay.destination}
              icon={{
                url: makePinSvg("#EF4444"),
                scaledSize: new window.google.maps.Size(36, 36),
                anchor: new window.google.maps.Point(18, 36),
              }}
            />
          </>
        )}

        {/* Info Windows */}
        {activeMarker && (
          <InfoWindowF
            position={{ lat: activeMarker.data.lat, lng: activeMarker.data.lng }}
            onCloseClick={() => setActiveMarker(null)}
            options={{ pixelOffset: new window.google.maps.Size(0, -30) }}
          >
            <div className="p-1 max-w-[200px] text-gray-900 font-sans">
              {activeMarker.type === "vehicle" && (
                <>
                  <h3 className="font-bold text-sm mb-1">Route {activeMarker.data.routeId || "—"}</h3>
                  <p className="text-xs text-gray-600">Live NTA Vehicle</p>
                  {activeMarker.data.speed != null && (
                    <p className="text-xs mt-1">{Math.round(activeMarker.data.speed)} km/h</p>
                  )}
                </>
              )}
              {activeMarker.type === "bus" && (
                <>
                  <h3 className="font-bold text-sm mb-1">{activeMarker.data.stopName}</h3>
                  <p className="text-xs text-gray-600 mb-2">Stop {activeMarker.data.stopId}</p>
                  <div className="space-y-1">
                    {activeMarker.data.arrivals.slice(0, 3).map((arr: any, i: number) => (
                      <div key={i} className="flex justify-between text-xs border-b border-gray-100 pb-1">
                        <span className="font-bold">{arr.route}</span>
                        <span>{arr.dueInMinutes === 0 ? "Due" : `${arr.dueInMinutes} min`}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {activeMarker.type === "luas" && (
                <>
                  <h3 className="font-bold text-sm mb-1">{activeMarker.data.name}</h3>
                  <p className="text-xs capitalize text-gray-600 mb-2">{activeMarker.data.line} Line</p>
                  <div className="space-y-1">
                    {activeMarker.data.forecasts.slice(0, 3).map((arr: any, i: number) => (
                      <div key={i} className="flex justify-between text-xs border-b border-gray-100 pb-1 gap-4">
                        <span className="truncate">{arr.destination}</span>
                        <span className="font-bold whitespace-nowrap">{arr.dueInMinutes === 0 ? "Due" : `${arr.dueInMinutes}m`}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {activeMarker.type === "dart" && (
                <>
                  <h3 className="font-bold text-sm mb-1">{activeMarker.data.name}</h3>
                  <p className="text-xs text-gray-600 mb-2">DART Station</p>
                  <div className="space-y-1">
                    {activeMarker.data.trains.slice(0, 3).map((arr: any, i: number) => (
                      <div key={i} className="flex justify-between text-xs border-b border-gray-100 pb-1 gap-4">
                        <span className="truncate">{arr.destination}</span>
                        <span className="font-bold whitespace-nowrap">{arr.dueInMinutes === 0 ? "Due" : `${arr.dueInMinutes}m`}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {activeMarker.type === "event" && (
                <>
                  <h3 style={{ fontWeight: 700, fontSize: 13, marginBottom: 4, lineHeight: 1.3 }}>{activeMarker.data.name}</h3>
                  <p style={{ fontSize: 11, color: "#666", marginBottom: 2 }}>{activeMarker.data.venue}</p>
                  <p style={{ fontSize: 11, color: "#7c3aed", fontWeight: 600, marginBottom: 2 }}>
                    {activeMarker.data.date} · {activeMarker.data.time}
                  </p>
                  {activeMarker.data.price && (
                    <p style={{ fontSize: 11, color: activeMarker.data.price === "Free" ? "#059669" : "#374151", fontWeight: activeMarker.data.price === "Free" ? 700 : 400, marginBottom: 4 }}>
                      {activeMarker.data.price}
                    </p>
                  )}
                  {activeMarker.data.url && (
                    <a
                      href={activeMarker.data.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: "block",
                        marginTop: 6,
                        padding: "5px 10px",
                        background: "#7c3aed",
                        color: "#fff",
                        borderRadius: 8,
                        textAlign: "center",
                        fontSize: 11,
                        fontWeight: 700,
                        textDecoration: "none",
                      }}
                    >
                      View Event →
                    </a>
                  )}
                  {activeMarker.data.url?.includes("meetup.com") && (
                    <p style={{ fontSize: 9, color: "#999", textAlign: "center", marginTop: 3 }}>via Meetup</p>
                  )}
                  {activeMarker.data.url?.includes("eventbrite") && (
                    <p style={{ fontSize: 9, color: "#999", textAlign: "center", marginTop: 3 }}>via Eventbrite</p>
                  )}
                </>
              )}
            </div>
          </InfoWindowF>
        )}
      </GoogleMap>

      {/* Directions Panel overlay — takes full width minus small margins */}
      <DirectionsPanel
        onRoute={setRouteOverlay}
        initialFrom={initialFrom}
        initialTo={initialTo}
        onBack={onBack}
      />

      {/* Floating Layer Controls — collapsible, bottom-right to avoid overlap */}
      <div className="absolute bottom-16 right-4 z-10 flex flex-col items-end gap-2">
        {/* Toggle button */}
        <button
          onClick={() => setLayersOpen((v) => !v)}
          className={cn(
            "w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg transition-all",
            layersOpen ? "bg-primary text-white" : "glass-panel text-primary hover:bg-primary/10"
          )}
          title="Map layers"
        >
          {layersOpen ? <X className="w-4 h-4" /> : <Layers className="w-5 h-5" />}
        </button>

        {/* Layer buttons — slide in when open */}
        {layersOpen && (
          <div className="glass-panel rounded-2xl p-2 flex flex-col gap-1.5 shadow-xl">
            {[
              { label: "Traffic", state: showTraffic, set: setShowTraffic },
              { label: "Transit", state: showTransit, set: setShowTransit },
              { label: "Events", state: showEvents, set: setShowEvents },
              { label: "Live Buses", state: showVehicles, set: setShowVehicles },
            ].map(({ label, state, set }) => (
              <button
                key={label}
                onClick={() => set(!state)}
                className={cn(
                  "px-4 py-2 text-xs font-bold rounded-xl transition-all duration-200 whitespace-nowrap",
                  state ? "bg-primary text-white" : "bg-black/20 text-muted-foreground hover:bg-black/40"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Vehicle count badge */}
      {showVehicles && vehiclesData && (
        <div className="absolute bottom-5 right-16 z-10 bg-primary/90 text-white text-xs font-bold px-3 py-1.5 rounded-full backdrop-blur-sm">
          🚌 {vehiclesData.vehicles.length} live
        </div>
      )}

      {/* Live Service Alerts */}
      <AlertsPanel data={alertsData} isLoading={alertsLoading} />
    </div>
  );
}

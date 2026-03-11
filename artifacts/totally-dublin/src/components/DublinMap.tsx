import { useState, useCallback, useMemo } from "react";
import { GoogleMap, useJsApiLoader, MarkerF, TrafficLayer, InfoWindowF } from "@react-google-maps/api";
import { mapDarkStyle } from "@/lib/utils";
import { Loader2, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BusResponse, LuasResponse, DartResponse, EventsResponse } from "@workspace/api-client-react";

interface DublinMapProps {
  apiKey: string;
  busData?: BusResponse;
  luasData?: LuasResponse;
  dartData?: DartResponse;
  eventsData?: EventsResponse;
}

const mapContainerStyle = {
  width: "100%",
  height: "100%",
};

// Dublin City Center
const center = {
  lat: 53.3498,
  lng: -6.2603,
};

const mapOptions = {
  styles: mapDarkStyle,
  disableDefaultUI: true,
  zoomControl: true,
  gestureHandling: "greedy",
};

export function DublinMap({ apiKey, busData, luasData, dartData, eventsData }: DublinMapProps) {
  const { isLoaded, loadError } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: apiKey,
  });

  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [showTraffic, setShowTraffic] = useState(true);
  const [showTransit, setShowTransit] = useState(true);
  const [showEvents, setShowEvents] = useState(true);
  const [activeMarker, setActiveMarker] = useState<{ type: string, id: string, data: any } | null>(null);

  const onLoad = useCallback((map: google.maps.Map) => {
    setMap(map);
  }, []);

  const onUnmount = useCallback(() => {
    setMap(null);
  }, []);

  const createPinSvg = useMemo(() => (color: string) => {
    return `data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='${encodeURIComponent(color)}' stroke='%23171926' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpath d='M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z'/%3e%3ccircle cx='12' cy='10' r='3' fill='%23171926'/%3e%3c/svg%3e`;
  }, []);

  if (loadError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-card text-destructive p-6 text-center">
        <p className="font-bold text-lg mb-2">Failed to load Google Maps</p>
        <p className="text-sm opacity-80">Please check your API key and network connection.</p>
      </div>
    );
  }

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
        onClick={() => setActiveMarker(null)}
      >
        {showTraffic && <TrafficLayer />}

        {/* Bus Stops */}
        {showTransit && busData?.stops.map(stop => (
          <MarkerF
            key={`bus-${stop.stopId}`}
            position={{ lat: stop.lat, lng: stop.lng }}
            icon={{
              url: createPinSvg('#FBBF24'), // yellow-400
              scaledSize: new window.google.maps.Size(28, 28),
              anchor: new window.google.maps.Point(14, 28)
            }}
            onClick={() => setActiveMarker({ type: 'bus', id: stop.stopId, data: stop })}
          />
        ))}

        {/* Luas Stations */}
        {showTransit && luasData?.stations.map(station => (
          <MarkerF
            key={`luas-${station.code}`}
            position={{ lat: station.lat, lng: station.lng }}
            icon={{
              url: createPinSvg(station.line === 'green' ? '#10B981' : '#E11D48'), 
              scaledSize: new window.google.maps.Size(32, 32),
              anchor: new window.google.maps.Point(16, 32)
            }}
            onClick={() => setActiveMarker({ type: 'luas', id: station.code, data: station })}
          />
        ))}

        {/* DART Stations */}
        {showTransit && dartData?.stations.map(station => (
          <MarkerF
            key={`dart-${station.code}`}
            position={{ lat: station.lat, lng: station.lng }}
            icon={{
              url: createPinSvg('#34D399'), // emerald-400
              scaledSize: new window.google.maps.Size(32, 32),
              anchor: new window.google.maps.Point(16, 32)
            }}
            onClick={() => setActiveMarker({ type: 'dart', id: station.code, data: station })}
          />
        ))}

        {/* Events */}
        {showEvents && eventsData?.events.map(event => (
          <MarkerF
            key={`event-${event.id}`}
            position={{ lat: event.lat, lng: event.lng }}
            icon={{
              url: createPinSvg('#8B5CF6'), // purple-500
              scaledSize: new window.google.maps.Size(36, 36),
              anchor: new window.google.maps.Point(18, 36)
            }}
            onClick={() => setActiveMarker({ type: 'event', id: event.id, data: event })}
          />
        ))}

        {/* Info Windows */}
        {activeMarker && (
          <InfoWindowF
            position={{ lat: activeMarker.data.lat, lng: activeMarker.data.lng }}
            onCloseClick={() => setActiveMarker(null)}
            options={{ pixelOffset: new window.google.maps.Size(0, -30) }}
          >
            <div className="p-1 max-w-[200px] text-gray-900 font-sans">
              {activeMarker.type === 'bus' && (
                <>
                  <h3 className="font-bold text-sm mb-1">{activeMarker.data.stopName}</h3>
                  <p className="text-xs text-gray-600 mb-2">Stop {activeMarker.data.stopId}</p>
                  <div className="space-y-1">
                    {activeMarker.data.arrivals.slice(0, 3).map((arr: any, i: number) => (
                      <div key={i} className="flex justify-between text-xs border-b border-gray-100 pb-1">
                        <span className="font-bold">{arr.route}</span>
                        <span>{arr.dueInMinutes === 0 ? 'Due' : `${arr.dueInMinutes} min`}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {activeMarker.type === 'luas' && (
                <>
                  <h3 className="font-bold text-sm mb-1">{activeMarker.data.name}</h3>
                  <p className="text-xs capitalize text-gray-600 mb-2">{activeMarker.data.line} Line</p>
                  <div className="space-y-1">
                    {activeMarker.data.forecasts.slice(0, 3).map((arr: any, i: number) => (
                      <div key={i} className="flex justify-between text-xs border-b border-gray-100 pb-1 gap-4">
                        <span className="truncate">{arr.destination}</span>
                        <span className="font-bold whitespace-nowrap">{arr.dueInMinutes === 0 ? 'Due' : `${arr.dueInMinutes}m`}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {activeMarker.type === 'dart' && (
                <>
                  <h3 className="font-bold text-sm mb-1">{activeMarker.data.name}</h3>
                  <p className="text-xs text-gray-600 mb-2">DART Station</p>
                  <div className="space-y-1">
                    {activeMarker.data.trains.slice(0, 3).map((arr: any, i: number) => (
                      <div key={i} className="flex justify-between text-xs border-b border-gray-100 pb-1 gap-4">
                        <span className="truncate">{arr.destination}</span>
                        <span className="font-bold whitespace-nowrap">{arr.dueInMinutes === 0 ? 'Due' : `${arr.dueInMinutes}m`}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {activeMarker.type === 'event' && (
                <>
                  <h3 className="font-bold text-sm mb-1 leading-tight">{activeMarker.data.name}</h3>
                  <p className="text-xs text-gray-600 mb-1">{activeMarker.data.venue}</p>
                  <p className="text-xs font-semibold text-purple-600">{activeMarker.data.time}</p>
                </>
              )}
            </div>
          </InfoWindowF>
        )}
      </GoogleMap>

      {/* Floating Map Controls */}
      <div className="absolute top-6 right-6 z-10 glass-panel rounded-2xl p-2 flex flex-col gap-2">
        <div className="px-3 py-2 border-b border-white/5 flex items-center justify-center mb-1">
          <Layers className="w-5 h-5 text-primary" />
        </div>
        <button
          onClick={() => setShowTraffic(!showTraffic)}
          className={cn(
            "px-4 py-2 text-xs font-bold rounded-xl transition-all duration-200",
            showTraffic ? "bg-primary text-white" : "bg-black/20 text-muted-foreground hover:bg-black/40"
          )}
        >
          Traffic
        </button>
        <button
          onClick={() => setShowTransit(!showTransit)}
          className={cn(
            "px-4 py-2 text-xs font-bold rounded-xl transition-all duration-200",
            showTransit ? "bg-primary text-white" : "bg-black/20 text-muted-foreground hover:bg-black/40"
          )}
        >
          Transit
        </button>
        <button
          onClick={() => setShowEvents(!showEvents)}
          className={cn(
            "px-4 py-2 text-xs font-bold rounded-xl transition-all duration-200",
            showEvents ? "bg-primary text-white" : "bg-black/20 text-muted-foreground hover:bg-black/40"
          )}
        >
          Events
        </button>
      </div>
    </div>
  );
}

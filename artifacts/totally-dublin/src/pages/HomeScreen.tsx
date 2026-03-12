import {
  useGetWeather,
  useGetBusArrivals,
  useGetLuasForecasts,
  useGetDartArrivals,
  useGetTrafficIncidents,
  useGetLiveVehicles,
} from "@workspace/api-client-react";
import { format } from "date-fns";
import {
  Cloud,
  Droplets,
  Train,
  Bus,
  Wind,
  Car,
  ChevronRight,
  MapPin,
  AlertTriangle,
  Zap,
  Navigation,
  Bike,
  Umbrella,
  Thermometer,
  LocateFixed,
  Loader2,
} from "lucide-react";
import { useLocation } from "wouter";
import { useUserLocation, distKm, fmtDist } from "@/context/LocationContext";
import { cn } from "@/lib/utils";

// Dublin fallback if GPS denied
const DUBLIN_CENTER = { lat: 53.3498, lng: -6.2603 };

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning!";
  if (hour < 17) return "Good Afternoon!";
  return "Good Evening!";
}

function CardSkeleton() {
  return <div className="bg-white/60 rounded-2xl h-24 animate-pulse" />;
}

// ─── Weather Impact Card ───────────────────────────────────────────────────
function WeatherImpactCard() {
  const { data: weather, isLoading } = useGetWeather();

  if (isLoading || !weather) return <CardSkeleton />;

  const { current } = weather;
  const temp = Math.round(current.temperature);
  const wind = current.windSpeed;
  const desc = current.description?.toLowerCase() ?? "";

  let tip: { text: string; icon: typeof Bike; color: string };
  if (desc.includes("rain") || desc.includes("shower") || desc.includes("drizzle")) {
    tip = { text: "Rain – take LUAS or bus", icon: Umbrella, color: "bg-blue-100 text-blue-700" };
  } else if (wind > 12) {
    tip = { text: "Strong winds – bus recommended", icon: Wind, color: "bg-amber-100 text-amber-700" };
  } else if (temp >= 15 && !desc.includes("cloud")) {
    tip = { text: "Great day to cycle!", icon: Bike, color: "bg-emerald-100 text-emerald-700" };
  } else if (temp < 4) {
    tip = { text: "Icy risk – allow extra time", icon: Thermometer, color: "bg-indigo-100 text-indigo-700" };
  } else {
    tip = { text: "Conditions are fine", icon: Cloud, color: "bg-slate-100 text-slate-600" };
  }
  const TipIcon = tip.icon;

  return (
    <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50">
      <div className="flex items-center gap-2 mb-3">
        <Cloud className="w-4 h-4 text-slate-500" />
        <h3 className="font-semibold text-sm text-slate-700">Weather Impact</h3>
      </div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <img
              src={`https://openweathermap.org/img/wn/${current.icon}@2x.png`}
              alt={current.description}
              className="w-12 h-12"
            />
            <span className="text-2xl font-bold text-slate-800">{temp}°C</span>
          </div>
          <div>
            <p className="text-xs text-slate-500 capitalize">{current.description}</p>
            <div className="flex items-center gap-1 text-xs text-slate-400 mt-0.5">
              <Wind className="w-3 h-3" />
              <span>{wind} m/s</span>
              <Droplets className="w-3 h-3 ml-1" />
              <span>{current.humidity}%</span>
            </div>
          </div>
        </div>
        <span className={cn("flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-full", tip.color)}>
          <TipIcon className="w-3.5 h-3.5" />
          {tip.text}
        </span>
      </div>
    </div>
  );
}

// ─── Transport Reliability Card ────────────────────────────────────────────
function TransportReliabilityCard() {
  const { location } = useUserLocation();
  const userLat = location?.lat ?? DUBLIN_CENTER.lat;
  const userLng = location?.lng ?? DUBLIN_CENTER.lng;

  const { data: busData } = useGetBusArrivals({}, { query: { refetchInterval: 30000 } });
  const { data: luasData } = useGetLuasForecasts({}, { query: { refetchInterval: 30000 } });
  const { data: dartData } = useGetDartArrivals({}, { query: { refetchInterval: 30000 } });

  // Find nearest bus stop to user
  const nearestStop = busData?.stops
    ?.map((s) => ({ ...s, dist: distKm(userLat, userLng, s.lat, s.lng) }))
    .sort((a, b) => a.dist - b.dist)[0];

  // Find nearest LUAS station
  const nearestLuas = luasData?.stations
    ?.map((s) => ({ ...s, dist: distKm(userLat, userLng, s.lat, s.lng) }))
    .sort((a, b) => a.dist - b.dist)[0];

  // Find nearest DART station
  const nearestDart = dartData?.stations
    ?.map((s) => ({ ...s, dist: distKm(userLat, userLng, s.lat, s.lng) }))
    .sort((a, b) => a.dist - b.dist)[0];

  const busArrival = nearestStop?.arrivals?.[0];
  const luasArrival = nearestLuas?.forecasts?.[0];
  const dartArrival = nearestDart?.trains?.[0];

  return (
    <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Bus className="w-4 h-4 text-slate-500" />
          <h3 className="font-semibold text-sm text-slate-700">Nearest Transport</h3>
        </div>
        {location && (
          <div className="flex items-center gap-1 text-[10px] text-teal-600 font-semibold">
            <LocateFixed className="w-3 h-3" />
            Using your location
          </div>
        )}
      </div>

      <div className="space-y-2">
        {/* Bus */}
        {nearestStop && busArrival && (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-yellow-100 flex items-center justify-center shrink-0">
              <Bus className="w-4 h-4 text-yellow-700" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-700 truncate">{nearestStop.stopName}</p>
              <p className="text-[10px] text-slate-400">{fmtDist(nearestStop.dist)} away</p>
            </div>
            <div className="text-right">
              <span className="font-bold text-slate-800 text-sm">{busArrival.route}</span>
              <p className="text-[10px] text-slate-400">
                {busArrival.dueInMinutes === 0 ? "Due now" : `${busArrival.dueInMinutes} min`}
              </p>
            </div>
          </div>
        )}

        {/* LUAS */}
        {nearestLuas && luasArrival && (
          <div className="flex items-center gap-3">
            <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
              nearestLuas.line === "green" ? "bg-emerald-100" : "bg-red-100"
            )}>
              <Train className={cn("w-4 h-4", nearestLuas.line === "green" ? "text-emerald-700" : "text-red-700")} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-700 truncate">LUAS {nearestLuas.name}</p>
              <p className="text-[10px] text-slate-400">{fmtDist(nearestLuas.dist)} away</p>
            </div>
            <div className="text-right">
              <span className="font-bold text-slate-800 text-sm capitalize">{nearestLuas.line}</span>
              <p className="text-[10px] text-slate-400">
                {luasArrival.dueInMinutes === 0 ? "Due now" : `${luasArrival.dueInMinutes} min`}
              </p>
            </div>
          </div>
        )}

        {/* DART */}
        {nearestDart && dartArrival && (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-teal-100 flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4 text-teal-700" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-700 truncate">DART {nearestDart.name}</p>
              <p className="text-[10px] text-slate-400">{fmtDist(nearestDart.dist)} away</p>
            </div>
            <div className="text-right">
              <span className="font-bold text-slate-800 text-sm truncate max-w-[80px] block">{dartArrival.destination}</span>
              <p className="text-[10px] text-slate-400">
                {dartArrival.dueInMinutes === 0 ? "Due now" : `${dartArrival.dueInMinutes} min`}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Traffic Near You Card ─────────────────────────────────────────────────
function TrafficNearYouCard() {
  const { location } = useUserLocation();
  const userLat = location?.lat ?? DUBLIN_CENTER.lat;
  const userLng = location?.lng ?? DUBLIN_CENTER.lng;

  const { data: trafficData, isLoading } = useGetTrafficIncidents({
    query: { refetchInterval: 120000 },
  });

  if (isLoading) return <CardSkeleton />;

  const nearbyIncidents = (trafficData?.incidents ?? [])
    .map((inc) => ({ ...inc, dist: distKm(userLat, userLng, inc.lat, inc.lng) }))
    .filter((inc) => inc.dist < 5)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 3);

  const severityColor = (s: string) => {
    if (s === "high") return "text-red-600 bg-red-50";
    if (s === "medium") return "text-amber-600 bg-amber-50";
    return "text-slate-500 bg-slate-50";
  };

  return (
    <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50">
      <div className="flex items-center gap-2 mb-3">
        <AlertTriangle className="w-4 h-4 text-slate-500" />
        <h3 className="font-semibold text-sm text-slate-700">Traffic Near You</h3>
        {nearbyIncidents.length === 0 && (
          <span className="ml-auto text-[10px] text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full">All clear</span>
        )}
      </div>

      {nearbyIncidents.length === 0 ? (
        <p className="text-xs text-slate-400">No disruptions within 5 km</p>
      ) : (
        <div className="space-y-2">
          {nearbyIncidents.map((inc) => (
            <div key={inc.id} className="flex items-start gap-2">
              <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 mt-0.5", severityColor(inc.severity))}>
                {inc.type}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-slate-700 leading-snug truncate">{inc.location}</p>
                <p className="text-[10px] text-slate-400">{fmtDist(inc.dist)} away</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Live Vehicles Near You ────────────────────────────────────────────────
function LiveVehiclesCard() {
  const { location } = useUserLocation();
  const userLat = location?.lat ?? DUBLIN_CENTER.lat;
  const userLng = location?.lng ?? DUBLIN_CENTER.lng;

  const { data: vehiclesData } = useGetLiveVehicles({ query: { refetchInterval: 60000 } });

  const nearby = (vehiclesData?.vehicles ?? [])
    .map((v) => ({ ...v, dist: distKm(userLat, userLng, v.lat, v.lng) }))
    .filter((v) => v.dist < 1)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 3);

  if (nearby.length === 0) return null;

  return (
    <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50">
      <div className="flex items-center gap-2 mb-3">
        <Navigation className="w-4 h-4 text-slate-500" />
        <h3 className="font-semibold text-sm text-slate-700">Buses Nearby</h3>
        <span className="ml-auto text-[10px] text-amber-600 font-semibold bg-amber-50 px-2 py-0.5 rounded-full">
          🚌 {nearby.length} within 1 km
        </span>
      </div>
      <div className="space-y-2">
        {nearby.map((v) => (
          <div key={v.id} className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-yellow-100 flex items-center justify-center shrink-0 text-sm">
              🚌
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold text-slate-700">
                Route {v.routeId || "—"}
              </p>
              <p className="text-[10px] text-slate-400">{fmtDist(v.dist)} away</p>
            </div>
            {v.speed != null && (
              <span className="text-[10px] text-slate-400">{Math.round(v.speed)} km/h</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Nearby Parking Card ───────────────────────────────────────────────────
const PARKING_SPOTS = [
  { name: "Drury St. Car Park", lat: 53.3405, lng: -6.2647, spaces: 875, rate: "€2/hr" },
  { name: "Jervis St. Car Park", lat: 53.3477, lng: -6.2719, spaces: 450, rate: "€2.50/hr" },
  { name: "ILAC Centre", lat: 53.3489, lng: -6.2627, spaces: 580, rate: "€2/hr" },
  { name: "Merrion Square", lat: 53.3388, lng: -6.2489, spaces: 320, rate: "€1.50/hr" },
  { name: "Wood Quay", lat: 53.3449, lng: -6.2731, spaces: 240, rate: "€2/hr" },
  { name: "Smithfield", lat: 53.3489, lng: -6.2796, spaces: 395, rate: "€1.80/hr" },
  { name: "Phibsborough", lat: 53.3614, lng: -6.2748, spaces: 180, rate: "€1.50/hr" },
  { name: "Ballsbridge", lat: 53.3277, lng: -6.2327, spaces: 290, rate: "€2/hr" },
];

function NearbyParkingCard() {
  const { location } = useUserLocation();
  const userLat = location?.lat ?? DUBLIN_CENTER.lat;
  const userLng = location?.lng ?? DUBLIN_CENTER.lng;

  const nearest = PARKING_SPOTS
    .map((p) => ({ ...p, dist: distKm(userLat, userLng, p.lat, p.lng) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 2);

  return (
    <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50">
      <div className="flex items-center gap-2 mb-3">
        <Car className="w-4 h-4 text-slate-500" />
        <h3 className="font-semibold text-sm text-slate-700">Nearby Parking</h3>
      </div>
      <div className="space-y-2">
        {nearest.map((p) => (
          <div key={p.name} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                <Car className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-800">{p.name}</p>
                <p className="text-[10px] text-slate-400">{fmtDist(p.dist)} away · {p.rate}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-bold text-slate-800 text-sm">{p.spaces}</p>
              <p className="text-[10px] text-slate-400">spaces</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Location Banner ──────────────────────────────────────────────────────
function LocationBanner() {
  const { location, isLocating, error, refresh } = useUserLocation();

  if (isLocating) {
    return (
      <div className="flex items-center gap-2 mb-4 bg-white/10 rounded-xl px-3 py-2 border border-white/10">
        <Loader2 className="w-3.5 h-3.5 text-teal-400 animate-spin" />
        <span className="text-[11px] text-white/60">Getting your location…</span>
      </div>
    );
  }

  if (error && !location) {
    return (
      <div className="flex items-center justify-between mb-4 bg-amber-500/10 rounded-xl px-3 py-2 border border-amber-500/20">
        <div className="flex items-center gap-2">
          <MapPin className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-[11px] text-amber-300">Showing default Dublin city data</span>
        </div>
        <button onClick={refresh} className="text-[10px] text-amber-400 font-semibold underline">
          Retry
        </button>
      </div>
    );
  }

  if (location) {
    return (
      <div className="flex items-center gap-2 mb-4 bg-white/10 rounded-xl px-3 py-2 border border-white/10">
        <LocateFixed className="w-3.5 h-3.5 text-teal-400" />
        <span className="text-[11px] text-white/60">
          Tailored to your location
          {location.accuracy && ` (±${Math.round(location.accuracy)} m)`}
        </span>
      </div>
    );
  }

  return null;
}

// ─── Main HomeScreen ───────────────────────────────────────────────────────
export default function HomeScreen() {
  const [, setLocation] = useLocation();

  return (
    <div className="px-5 pt-12 pb-6">
      <div className="flex items-center justify-between mb-1">
        <h1 className="font-display font-black text-3xl text-white tracking-tight">
          Totally Dublin
        </h1>
        <div className="w-10 h-10 rounded-full bg-teal-500/30 border-2 border-teal-400/50 flex items-center justify-center">
          <span className="text-sm font-bold text-white">TD</span>
        </div>
      </div>
      <p className="text-white/50 text-sm mb-4">
        {format(new Date(), "EEEE, MMMM d, h:mm a")}
      </p>

      <LocationBanner />

      <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 mb-5 border border-white/10">
        <h2 className="font-display font-bold text-xl text-white mb-1">{getGreeting()}</h2>
        <p className="text-white/60 text-sm">
          Here's what's happening around <span className="text-white font-semibold">Dublin</span> today:
        </p>
      </div>

      <div className="space-y-3">
        <WeatherImpactCard />
        <TransportReliabilityCard />
        <TrafficNearYouCard />
        <LiveVehiclesCard />
        <NearbyParkingCard />
      </div>

      <button
        onClick={() => setLocation("/commute-advisor")}
        className="w-full mt-5 bg-teal-500 hover:bg-teal-600 text-white font-semibold py-3.5 rounded-2xl transition-colors flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20"
      >
        <Train className="w-5 h-5" />
        Open Commute Advisor
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

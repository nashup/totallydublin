import { useGetWeather, useGetBusArrivals, useGetLuasForecasts } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Cloud, Droplets, Train, Bus, Wind, Car, ChevronRight } from "lucide-react";
import { useLocation } from "wouter";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning!";
  if (hour < 17) return "Good Afternoon!";
  return "Good Evening!";
}

function WeatherImpactCard() {
  const { data: weather, isLoading } = useGetWeather();

  if (isLoading || !weather) {
    return <CardSkeleton />;
  }

  const { current } = weather;
  const temp = Math.round(current.temperature);
  const hasRain = current.description?.toLowerCase().includes("rain");
  const tip = hasRain ? "Consider LUAS" : "Great day for cycling!";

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
              <span>{current.windSpeed} m/s</span>
              <Droplets className="w-3 h-3 ml-1" />
              <span>{current.humidity}%</span>
            </div>
          </div>
        </div>
        <span className="bg-teal-100 text-teal-700 text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap">
          {tip}
        </span>
      </div>
    </div>
  );
}

function TransportReliabilityCard() {
  const { data: busData } = useGetBusArrivals({}, { query: { refetchInterval: 30000 } });
  const { data: luasData } = useGetLuasForecasts({}, { query: { refetchInterval: 30000 } });

  const busRoute = busData?.stops?.[0]?.arrivals?.[0];
  const luasStation = luasData?.stations?.[0];
  const luasForecast = luasStation?.forecasts?.[0];

  const displayRoute = busRoute?.route || "46A";
  const delay = busRoute ? (busRoute.dueInMinutes > 5 ? `${busRoute.dueInMinutes - 5} min late` : "On time") : "5 min late";
  const hasDelay = delay !== "On time";

  return (
    <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50">
      <div className="flex items-center gap-2 mb-3">
        <Bus className="w-4 h-4 text-slate-500" />
        <h3 className="font-semibold text-sm text-slate-700">Transport Reliability</h3>
      </div>
      <div className="flex items-center gap-3">
        <div className="bg-yellow-100 rounded-lg px-3 py-1.5">
          <span className="font-bold text-yellow-800 text-sm">{displayRoute}</span>
        </div>
        <div className="flex-1 border-t border-dashed border-slate-300" />
        <span className={`text-xs font-semibold ${hasDelay ? "text-amber-600" : "text-emerald-600"}`}>
          {delay}
        </span>
      </div>
      {luasForecast && (
        <p className="text-xs text-slate-400 mt-2">
          Consider LUAS {luasStation?.line} line
          {luasForecast.dueInMinutes !== undefined && ` — next in ${luasForecast.dueInMinutes} min`}
        </p>
      )}
    </div>
  );
}

function AirQualityCard() {
  return (
    <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50">
      <div className="flex items-center gap-2 mb-3">
        <Wind className="w-4 h-4 text-slate-500" />
        <h3 className="font-semibold text-sm text-slate-700">Air Quality</h3>
      </div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-600">DAQI</span>
          <span className="font-bold text-slate-800">Good</span>
          <span className="bg-emerald-100 text-emerald-700 text-xs font-semibold px-2 py-0.5 rounded-full">22</span>
        </div>
        <span className="text-2xl">😊</span>
      </div>
    </div>
  );
}

function NearbyParkingCard() {
  return (
    <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50">
      <div className="flex items-center gap-2 mb-3">
        <Car className="w-4 h-4 text-slate-500" />
        <h3 className="font-semibold text-sm text-slate-700">Nearby Parking</h3>
      </div>
      <div className="flex items-center justify-between">
        <div>
          <p className="font-semibold text-slate-800 text-sm">Drury St. Car Park</p>
          <p className="text-xs text-slate-400">5 min away</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="bg-blue-100 rounded-lg p-1.5">
            <Car className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-right">
            <p className="font-bold text-slate-800 text-sm">125</p>
            <p className="text-xs text-slate-400">spots available</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function CardSkeleton() {
  return <div className="bg-white/60 rounded-2xl h-24 animate-pulse" />;
}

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
      <p className="text-white/50 text-sm mb-6">
        {format(new Date(), "EEEE, MMMM d, h:mm a")}
      </p>

      <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 mb-6 border border-white/10">
        <h2 className="font-display font-bold text-xl text-white mb-1">{getGreeting()}</h2>
        <p className="text-white/60 text-sm">
          Here's what's happening in <span className="text-white font-semibold">Dublin</span> today:
        </p>
      </div>

      <div className="space-y-3">
        <WeatherImpactCard />
        <TransportReliabilityCard />
        <AirQualityCard />
        <NearbyParkingCard />
      </div>

      <button
        onClick={() => setLocation("/commute-advisor")}
        className="w-full mt-6 bg-teal-500 hover:bg-teal-600 text-white font-semibold py-3.5 rounded-2xl transition-colors flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20"
      >
        <Train className="w-5 h-5" />
        Open Commute Advisor
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

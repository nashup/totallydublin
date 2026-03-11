import { useGetWeather } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Cloud, Wind, Droplets, Sunrise, Sunset, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function WeatherWidget() {
  const { data: weather, isLoading, isError } = useGetWeather();

  if (isLoading) {
    return (
      <div className="h-48 rounded-3xl bg-secondary/50 animate-pulse flex items-center justify-center border border-white/5">
        <Loader2 className="w-8 h-8 text-primary animate-spin opacity-50" />
      </div>
    );
  }

  if (isError || !weather) {
    return (
      <div className="p-6 rounded-3xl bg-destructive/10 border border-destructive/20 text-center">
        <Cloud className="w-10 h-10 text-destructive mx-auto mb-2 opacity-50" />
        <p className="text-sm text-destructive font-medium">Weather unavailable</p>
      </div>
    );
  }

  const { current, forecast } = weather;

  return (
    <div className="rounded-3xl overflow-hidden glass-panel relative group">
      {/* Background Gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-transparent to-purple-500/10 opacity-50 transition-opacity duration-500 group-hover:opacity-70" />
      
      <div className="relative p-6">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h2 className="text-sm font-semibold text-primary uppercase tracking-wider mb-1">Dublin, IE</h2>
            <div className="flex items-baseline gap-1">
              <span className="text-5xl font-display font-bold tracking-tighter text-foreground">
                {Math.round(current.temperature)}°
              </span>
              <span className="text-xl text-muted-foreground font-medium">C</span>
            </div>
            <p className="text-foreground/80 font-medium capitalize mt-1">{current.description}</p>
          </div>
          <div className="w-20 h-20 bg-black/20 rounded-full flex items-center justify-center backdrop-blur-md shadow-inner border border-white/10">
            <img 
              src={`https://openweathermap.org/img/wn/${current.icon}@2x.png`} 
              alt={current.description}
              className="w-full h-full object-cover scale-125"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="flex items-center gap-3 bg-black/20 rounded-2xl p-3 border border-white/5">
            <Wind className="w-5 h-5 text-blue-400" />
            <div>
              <p className="text-xs text-muted-foreground font-medium">Wind</p>
              <p className="text-sm font-semibold text-foreground">{current.windSpeed} m/s</p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-black/20 rounded-2xl p-3 border border-white/5">
            <Droplets className="w-5 h-5 text-cyan-400" />
            <div>
              <p className="text-xs text-muted-foreground font-medium">Humidity</p>
              <p className="text-sm font-semibold text-foreground">{current.humidity}%</p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-black/20 rounded-2xl p-3 border border-white/5">
            <Sunrise className="w-5 h-5 text-orange-400" />
            <div>
              <p className="text-xs text-muted-foreground font-medium">Sunrise</p>
              <p className="text-sm font-semibold text-foreground">
                {format(new Date(current.sunrise), "h:mm a")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-black/20 rounded-2xl p-3 border border-white/5">
            <Sunset className="w-5 h-5 text-rose-400" />
            <div>
              <p className="text-xs text-muted-foreground font-medium">Sunset</p>
              <p className="text-sm font-semibold text-foreground">
                {format(new Date(current.sunset), "h:mm a")}
              </p>
            </div>
          </div>
        </div>

        {/* Forecast Row */}
        <div className="pt-4 border-t border-white/10">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">5-Day Forecast</h3>
          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide snap-x">
            {forecast.map((day, idx) => (
              <div 
                key={idx} 
                className="flex flex-col items-center min-w-[70px] snap-center bg-black/10 rounded-2xl p-3 border border-white/5 hover:bg-black/30 transition-colors"
              >
                <span className="text-xs font-medium text-muted-foreground mb-1">
                  {format(new Date(day.time), "ha")}
                </span>
                <img 
                  src={`https://openweathermap.org/img/wn/${day.icon}.png`} 
                  alt={day.description}
                  className="w-10 h-10"
                />
                <span className="text-sm font-bold mt-1 text-foreground">{Math.round(day.temperature)}°</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

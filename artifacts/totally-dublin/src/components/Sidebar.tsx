import { WeatherWidget } from "./WeatherWidget";
import { TransportPanel } from "./TransportPanel";
import { EventsPanel } from "./EventsPanel";
import { TrafficPanel } from "./TrafficPanel";
import { cn } from "@/lib/utils";

export function Sidebar({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col h-full bg-sidebar/95 backdrop-blur-3xl border-r border-white/5 overflow-y-auto scrollbar-hide shadow-2xl z-20", className)}>
      <div className="p-6 pb-2 sticky top-0 bg-sidebar/80 backdrop-blur-xl z-30 border-b border-white/5 flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-primary to-emerald-400 p-0.5 shadow-lg shadow-primary/20">
          <div className="w-full h-full bg-card rounded-[14px] flex items-center justify-center overflow-hidden">
            <img src={`${import.meta.env.BASE_URL}images/logo.png`} alt="Logo" className="w-8 h-8 object-cover mix-blend-screen" />
          </div>
        </div>
        <div>
          <h1 className="font-display font-black text-2xl tracking-tight bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">Totally Dublin</h1>
          <p className="text-xs font-medium text-emerald-400 tracking-wide uppercase">Live City Dashboard</p>
        </div>
      </div>

      <div className="p-4 space-y-6 flex-1">
        <section>
          <WeatherWidget />
        </section>

        <section className="h-[400px]">
          <TransportPanel />
        </section>

        <section>
          <EventsPanel />
        </section>

        <section>
          <TrafficPanel />
        </section>
      </div>
    </div>
  );
}

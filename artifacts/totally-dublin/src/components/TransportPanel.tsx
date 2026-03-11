import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useGetBusArrivals, useGetLuasForecasts, useGetDartArrivals } from "@workspace/api-client-react";
import { Bus, Train, TrainFront, Loader2, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

type TabType = 'bus' | 'luas' | 'dart';

export function TransportPanel() {
  const [activeTab, setActiveTab] = useState<TabType>('bus');

  const { data: busData, isLoading: busLoading } = useGetBusArrivals({}, { query: { refetchInterval: 30000 } });
  const { data: luasData, isLoading: luasLoading } = useGetLuasForecasts({}, { query: { refetchInterval: 30000 } });
  const { data: dartData, isLoading: dartLoading } = useGetDartArrivals({}, { query: { refetchInterval: 30000 } });

  const tabs = [
    { id: 'bus', label: 'Dublin Bus', icon: Bus, color: 'text-transit-bus', bg: 'bg-transit-bus' },
    { id: 'luas', label: 'Luas', icon: TrainFront, color: 'text-transit-luas', bg: 'bg-transit-luas' },
    { id: 'dart', label: 'DART', icon: Train, color: 'text-transit-dart', bg: 'bg-transit-dart' },
  ] as const;

  return (
    <div className="flex flex-col h-full bg-card rounded-3xl border border-white/5 overflow-hidden shadow-2xl">
      <div className="p-4 border-b border-white/5 bg-black/20">
        <div className="flex space-x-2 bg-black/40 p-1.5 rounded-2xl relative">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "relative flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-xl z-10 transition-colors duration-300",
                  isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground/80"
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="transport-active-tab"
                    className={cn("absolute inset-0 rounded-xl opacity-20", tab.bg)}
                    initial={false}
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
                <Icon className={cn("w-4 h-4", isActive ? tab.color : "")} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <AnimatePresence mode="wait">
          {activeTab === 'bus' && (
            <motion.div
              key="bus"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              {busLoading ? (
                <LoadingSkeleton />
              ) : busData?.stops.length ? (
                busData.stops.map(stop => (
                  <div key={stop.stopId} className="bg-secondary/50 rounded-2xl p-4 border-l-4 border-l-transit-bus border-y border-r border-y-white/5 border-r-white/5 hover:bg-secondary transition-colors">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-transit-bus" />
                        <h4 className="font-bold text-foreground truncate max-w-[200px]">{stop.stopName}</h4>
                      </div>
                      <span className="text-xs font-medium px-2 py-1 bg-black/40 rounded-md text-muted-foreground">Stop {stop.stopId}</span>
                    </div>
                    <div className="space-y-2">
                      {stop.arrivals.slice(0, 3).map((arr, idx) => (
                        <div key={idx} className="flex items-center justify-between bg-black/20 p-2.5 rounded-xl">
                          <div className="flex items-center gap-3">
                            <span className="bg-transit-bus/20 text-transit-bus font-bold px-2 py-1 rounded-lg min-w-[3rem] text-center">
                              {arr.route}
                            </span>
                            <span className="text-sm font-medium text-foreground/90 truncate max-w-[120px]">{arr.destination}</span>
                          </div>
                          <div className="text-right">
                            {arr.dueInMinutes === 0 ? (
                              <span className="text-sm font-bold text-destructive animate-pulse">Due</span>
                            ) : (
                              <span className="text-sm font-bold text-foreground">{arr.dueInMinutes} <span className="text-xs font-medium text-muted-foreground">min</span></span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState icon={Bus} message="No live bus data nearby" />
              )}
            </motion.div>
          )}

          {activeTab === 'luas' && (
            <motion.div
              key="luas"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              {luasLoading ? (
                <LoadingSkeleton />
              ) : luasData?.stations.length ? (
                luasData.stations.map(station => (
                  <div key={station.code} className={cn(
                    "bg-secondary/50 rounded-2xl p-4 border-l-4 border-y border-r border-y-white/5 border-r-white/5 hover:bg-secondary transition-colors",
                    station.line === 'green' ? "border-l-emerald-500" : "border-l-rose-500"
                  )}>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <TrainFront className={cn("w-4 h-4", station.line === 'green' ? "text-emerald-500" : "text-rose-500")} />
                        <h4 className="font-bold text-foreground">{station.name}</h4>
                      </div>
                      <span className={cn(
                        "text-xs font-bold px-2 py-1 rounded-md capitalize",
                        station.line === 'green' ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400"
                      )}>
                        {station.line} Line
                      </span>
                    </div>
                    <div className="space-y-2">
                      {station.forecasts.map((fc, idx) => (
                        <div key={idx} className="flex items-center justify-between bg-black/20 p-2.5 rounded-xl">
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{fc.direction}</span>
                            <span className="text-sm font-medium text-foreground/90">{fc.destination}</span>
                          </div>
                          <div className="text-right">
                            {fc.dueInMinutes === 0 ? (
                              <span className="text-sm font-bold text-destructive animate-pulse">Due</span>
                            ) : (
                              <span className="text-sm font-bold text-foreground">{fc.dueInMinutes} <span className="text-xs font-medium text-muted-foreground">min</span></span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState icon={TrainFront} message="No Luas data available" />
              )}
            </motion.div>
          )}

          {activeTab === 'dart' && (
            <motion.div
              key="dart"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              {dartLoading ? (
                <LoadingSkeleton />
              ) : dartData?.stations.length ? (
                dartData.stations.map(station => (
                  <div key={station.code} className="bg-secondary/50 rounded-2xl p-4 border-l-4 border-l-transit-dart border-y border-r border-y-white/5 border-r-white/5 hover:bg-secondary transition-colors">
                    <div className="flex items-center mb-3 gap-2">
                      <Train className="w-4 h-4 text-transit-dart" />
                      <h4 className="font-bold text-foreground">{station.name}</h4>
                    </div>
                    <div className="space-y-2">
                      {station.trains.map((train, idx) => (
                        <div key={idx} className="flex items-center justify-between bg-black/20 p-2.5 rounded-xl">
                          <div>
                            <p className="text-sm font-medium text-foreground/90">{train.destination}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{train.status}</p>
                          </div>
                          <div className="text-right">
                            {train.dueInMinutes === 0 ? (
                              <span className="text-sm font-bold text-destructive animate-pulse">Due</span>
                            ) : (
                              <span className="text-sm font-bold text-foreground">{train.dueInMinutes} <span className="text-xs font-medium text-muted-foreground">min</span></span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState icon={Train} message="No DART data available" />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map(i => (
        <div key={i} className="h-32 bg-secondary/30 animate-pulse rounded-2xl border border-white/5" />
      ))}
    </div>
  );
}

function EmptyState({ icon: Icon, message }: { icon: any, message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="w-16 h-16 bg-black/20 rounded-full flex items-center justify-center mb-4 border border-white/5">
        <Icon className="w-8 h-8 text-muted-foreground opacity-50" />
      </div>
      <p className="text-muted-foreground font-medium">{message}</p>
    </div>
  );
}

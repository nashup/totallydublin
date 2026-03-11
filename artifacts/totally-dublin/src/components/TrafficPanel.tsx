import { useGetTrafficIncidents } from "@workspace/api-client-react";
import { format } from "date-fns";
import { AlertTriangle, MapPin, Loader2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export function TrafficPanel() {
  const { data: trafficRes, isLoading } = useGetTrafficIncidents();

  if (isLoading) {
    return (
      <div className="h-48 rounded-3xl bg-secondary/50 animate-pulse flex items-center justify-center border border-white/5">
        <Loader2 className="w-8 h-8 text-primary animate-spin opacity-50" />
      </div>
    );
  }

  const incidents = trafficRes?.incidents || [];

  return (
    <div className="bg-card rounded-3xl border border-white/5 p-4 shadow-2xl flex flex-col max-h-[400px]">
      <div className="flex items-center justify-between mb-4 px-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-destructive/20 flex items-center justify-center">
            <AlertTriangle className="w-4 h-4 text-destructive" />
          </div>
          <h3 className="font-display font-bold text-lg text-foreground">Traffic Disruptions</h3>
        </div>
        {incidents.length > 0 && (
          <span className="text-xs font-bold bg-destructive/20 text-destructive px-2 py-1 rounded-full">
            {incidents.length} active
          </span>
        )}
      </div>
      
      <div className="flex-1 overflow-y-auto space-y-3 pr-2 scrollbar-hide">
        {incidents.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground font-medium text-sm flex flex-col items-center gap-2">
            <Info className="w-6 h-6 opacity-50" />
            No major traffic disruptions.
          </div>
        ) : (
          incidents.map((inc) => {
            const isHigh = inc.severity === 'high';
            const isMedium = inc.severity === 'medium';
            return (
              <div 
                key={inc.id} 
                className={cn(
                  "p-3 rounded-2xl border bg-secondary/30 transition-colors",
                  isHigh ? "border-destructive/30 hover:bg-destructive/10" : 
                  isMedium ? "border-yellow-500/30 hover:bg-yellow-500/10" : 
                  "border-emerald-500/30 hover:bg-emerald-500/10"
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className={cn(
                        "text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-sm",
                        isHigh ? "bg-destructive text-destructive-foreground" :
                        isMedium ? "bg-yellow-500 text-yellow-950" :
                        "bg-emerald-500 text-emerald-950"
                      )}>
                        {inc.severity}
                      </span>
                      <span className="text-xs font-medium text-muted-foreground capitalize">
                        {inc.type}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-foreground/90 leading-snug">{inc.description}</p>
                    <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground truncate">
                      <MapPin className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate">{inc.location}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

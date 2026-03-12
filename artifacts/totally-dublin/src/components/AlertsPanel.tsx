import { useState } from "react";
import { AlertTriangle, X, ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AlertsResponse } from "@workspace/api-client-react";

interface AlertsPanelProps {
  data: AlertsResponse | undefined;
  isLoading: boolean;
}

const EFFECT_LABEL: Record<string, { label: string; color: string }> = {
  NO_SERVICE:          { label: "No Service",        color: "text-red-400 bg-red-500/15 border-red-500/30" },
  REDUCED_SERVICE:     { label: "Reduced Service",   color: "text-orange-400 bg-orange-500/15 border-orange-500/30" },
  SIGNIFICANT_DELAYS:  { label: "Significant Delays",color: "text-yellow-400 bg-yellow-500/15 border-yellow-500/30" },
  DETOUR:              { label: "Detour",             color: "text-yellow-400 bg-yellow-500/15 border-yellow-500/30" },
  MODIFIED_SERVICE:    { label: "Modified Service",  color: "text-blue-400 bg-blue-500/15 border-blue-500/30" },
  ADDITIONAL_SERVICE:  { label: "Extra Service",     color: "text-green-400 bg-green-500/15 border-green-500/30" },
  STOP_MOVED:          { label: "Stop Moved",         color: "text-blue-400 bg-blue-500/15 border-blue-500/30" },
  ACCESSIBILITY_ISSUE: { label: "Accessibility",      color: "text-purple-400 bg-purple-500/15 border-purple-500/30" },
};

function effectStyle(effect: string) {
  return EFFECT_LABEL[effect] ?? { label: effect.replace(/_/g, " "), color: "text-muted-foreground bg-white/5 border-white/10" };
}

function severityOrder(effect: string): number {
  const order: Record<string, number> = {
    NO_SERVICE: 0, SIGNIFICANT_DELAYS: 1, REDUCED_SERVICE: 2,
    DETOUR: 3, MODIFIED_SERVICE: 4, STOP_MOVED: 5,
    ADDITIONAL_SERVICE: 6, ACCESSIBILITY_ISSUE: 7,
  };
  return order[effect] ?? 99;
}

interface AlertItemProps {
  alert: AlertsResponse["alerts"][number];
}

function AlertItem({ alert }: AlertItemProps) {
  const [expanded, setExpanded] = useState(false);
  const { label, color } = effectStyle(alert.effect);
  const routes = alert.informedEntities
    .map((e) => e.routeId)
    .filter(Boolean)
    .slice(0, 6);

  return (
    <div className={cn("rounded-xl border p-3 transition-all", color)}>
      <button
        className="w-full text-left"
        onClick={() => setExpanded((e) => !e)}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className={cn("text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border", color)}>
                {label}
              </span>
              {routes.length > 0 && (
                <div className="flex gap-1 flex-wrap">
                  {routes.map((r) => (
                    <span key={r} className="text-[10px] font-mono font-bold bg-black/20 px-1.5 py-0.5 rounded text-foreground/80">
                      {r}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <p className="text-xs font-semibold text-foreground/90 leading-snug line-clamp-2">
              {alert.headerText}
            </p>
          </div>
          <div className="shrink-0 mt-0.5">
            {expanded ? <ChevronUp className="w-3.5 h-3.5 opacity-60" /> : <ChevronDown className="w-3.5 h-3.5 opacity-60" />}
          </div>
        </div>
      </button>

      {expanded && alert.descriptionText && (
        <p className="mt-2 text-[11px] text-foreground/70 leading-relaxed border-t border-white/10 pt-2">
          {alert.descriptionText}
        </p>
      )}
    </div>
  );
}

export function AlertsPanel({ data, isLoading }: AlertsPanelProps) {
  const [open, setOpen] = useState(false);

  const alerts = [...(data?.alerts ?? [])].sort(
    (a, b) => severityOrder(a.effect) - severityOrder(b.effect),
  );

  const alertCount = alerts.length;
  const hasHighSeverity = alerts.some((a) =>
    ["NO_SERVICE", "SIGNIFICANT_DELAYS"].includes(a.effect),
  );

  return (
    <>
      {/* Trigger badge — always visible on the map */}
      <button
        onClick={() => setOpen(true)}
        className={cn(
          "absolute bottom-6 left-6 z-10 flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold backdrop-blur-sm transition-all shadow-lg",
          alertCount === 0
            ? "bg-black/40 text-muted-foreground"
            : hasHighSeverity
              ? "bg-red-500/90 text-white animate-pulse"
              : "bg-yellow-500/90 text-black",
        )}
      >
        <AlertTriangle className="w-3.5 h-3.5" />
        {isLoading && alertCount === 0
          ? "Checking alerts…"
          : alertCount === 0
            ? "No active alerts"
            : `${alertCount} service alert${alertCount !== 1 ? "s" : ""}`}
      </button>

      {/* Slide-in panel */}
      {open && (
        <div className="absolute bottom-0 left-0 right-0 z-20 glass-panel rounded-t-3xl max-h-[65vh] flex flex-col shadow-2xl border-t border-white/10">
          {/* Handle bar */}
          <div className="flex justify-center pt-2 pb-1 shrink-0">
            <div className="w-10 h-1 rounded-full bg-white/20" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between px-5 pb-3 shrink-0 border-b border-white/10">
            <div className="flex items-center gap-2">
              <AlertTriangle className={cn("w-4 h-4", hasHighSeverity ? "text-red-400" : "text-yellow-400")} />
              <span className="font-bold text-sm">Live Service Alerts</span>
              {alertCount > 0 && (
                <span className="text-[10px] bg-white/10 text-muted-foreground px-1.5 py-0.5 rounded-full font-mono">
                  {alertCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              {data?.lastUpdated && (
                <span className="text-[10px] text-muted-foreground/50 flex items-center gap-1">
                  <RefreshCw className="w-3 h-3" />
                  {new Date(data.lastUpdated).toLocaleTimeString("en-IE", { hour: "2-digit", minute: "2-digit" })}
                  {data.cached && " (cached)"}
                </span>
              )}
              <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Alert list */}
          <div className="overflow-y-auto flex-1 px-4 py-3 space-y-2">
            {isLoading && alertCount === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">Loading alerts…</p>
            ) : alertCount === 0 ? (
              <div className="text-center py-8">
                <p className="text-green-400 font-bold text-sm mb-1">All clear</p>
                <p className="text-xs text-muted-foreground">No active service disruptions reported by NTA.</p>
              </div>
            ) : (
              alerts.map((alert) => <AlertItem key={alert.id} alert={alert} />)
            )}
          </div>

          <p className="shrink-0 text-[10px] text-muted-foreground/30 text-right px-4 pb-3">
            Source: NTA GTFS-RT · refreshes every 60 s
          </p>
        </div>
      )}
    </>
  );
}

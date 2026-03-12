import { useLocation } from "wouter";
import { format } from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  Train,
  Bus,
  AlertTriangle,
  CloudRain,
  Clock,
  Leaf,
  CheckCircle,
  Footprints,
} from "lucide-react";

export default function CommuteResults() {
  const [, setLocation] = useLocation();

  return (
    <div className="px-5 pt-12 pb-6">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setLocation("/commute-advisor")}
            className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display font-bold text-2xl text-white">Commute Advisor</h1>
        </div>
        <div className="w-10 h-10 rounded-full bg-teal-500/30 border-2 border-teal-400/50 flex items-center justify-center">
          <span className="text-sm font-bold text-white">TD</span>
        </div>
      </div>
      <p className="text-white/50 text-sm mb-6 ml-11">
        {format(new Date(), "EEEE, MMMM d, h:mm a")}
      </p>

      <div className="bg-amber-100/90 backdrop-blur-sm rounded-2xl p-4 mb-6 border border-amber-200/50">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-sm text-amber-800">Today's tip:</p>
            <p className="text-xs text-amber-700 mt-0.5">
              Heavy rain after 3PM. Take LUAS instead of bus.
            </p>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full bg-teal-400" />
          <h2 className="font-display font-bold text-lg text-white">Best Commute Today</h2>
        </div>

        <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
              <Train className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="font-bold text-slate-800">LUAS Green Line</p>
            </div>
          </div>

          <div className="flex items-center gap-2 mb-4 text-xs text-slate-500">
            <div className="flex items-center gap-1 bg-slate-100 rounded-lg px-2 py-1.5">
              <Footprints className="w-3 h-3" />
              <span>Walk 5 min</span>
            </div>
            <div className="flex-shrink-0 text-slate-300">→</div>
            <div className="flex items-center gap-1 bg-emerald-50 rounded-lg px-2 py-1.5 text-emerald-700 font-medium">
              <Train className="w-3 h-3" />
              <span>20 min Transit</span>
            </div>
            <div className="flex-shrink-0 text-slate-300">→</div>
            <div className="flex items-center gap-1 bg-slate-100 rounded-lg px-2 py-1.5">
              <Footprints className="w-3 h-3" />
              <span>Walk 5 min</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Clock className="w-3.5 h-3.5" />
              <span>Total: <span className="font-semibold text-slate-700">30 min</span></span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Leaf className="w-3.5 h-3.5 text-emerald-500" />
              <span>CO₂: <span className="font-semibold text-slate-700">Low</span></span>
            </div>
          </div>

          <div className="flex items-center gap-2 mb-4">
            <span className="bg-emerald-100 text-emerald-700 text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> Reliable today
            </span>
          </div>

          <button className="w-full bg-teal-500 hover:bg-teal-600 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm shadow-md shadow-teal-500/20">
            Start Navigation
          </button>
        </div>
      </div>

      <div className="mb-6">
        <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-yellow-100 flex items-center justify-center">
              <Bus className="w-5 h-5 text-yellow-600" />
            </div>
            <div>
              <p className="font-bold text-sm text-slate-800">Dublin Bus 46A</p>
              <p className="text-xs text-slate-400">Arrives at 9:22 AM</p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400" />
        </div>
      </div>

      <div className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full bg-blue-400" />
          <h2 className="font-display font-bold text-lg text-white">Transport Conditions</h2>
        </div>

        <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-700 font-medium">LUAS Green Line</span>
              <span className="bg-emerald-100 text-emerald-700 text-xs font-semibold px-2 py-0.5 rounded-full">Good</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-700 font-medium">Dublin Bus</span>
              <span className="bg-amber-100 text-amber-700 text-xs font-semibold px-2 py-0.5 rounded-full">Delays</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-700 font-medium">DART</span>
              <span className="bg-emerald-100 text-emerald-700 text-xs font-semibold px-2 py-0.5 rounded-full">On time</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full bg-purple-400" />
          <h2 className="font-display font-bold text-lg text-white">Weather Impact</h2>
        </div>

        <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span className="text-sm text-slate-700">Roadworks</span>
            </div>
            <span className="text-xs text-slate-400">Pearse St. area</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CloudRain className="w-4 h-4 text-blue-500" />
              <span className="text-sm text-slate-700">Rain forecast</span>
            </div>
            <span className="text-xs text-slate-400">After 3PM</span>
          </div>
        </div>
      </div>
    </div>
  );
}

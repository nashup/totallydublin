import { useState } from "react";
import { useLocation } from "wouter";
import { format } from "date-fns";
import { MapPin, Briefcase, Clock, ChevronRight, ChevronLeft, Train, Bus, CheckCircle } from "lucide-react";

export default function CommuteAdvisor() {
  const [, setLocation] = useLocation();
  const [currentLocation, setCurrentLocation] = useState("Current Location");
  const [destination, setDestination] = useState("Work – Saved Location");
  const [departureTime, setDepartureTime] = useState("08:30");

  return (
    <div className="px-5 pt-12 pb-6">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setLocation("/")}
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

      <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 shadow-sm border border-white/50 mb-6">
        <p className="text-xs text-slate-500 mb-4 font-medium">Smart commute suggestions for today</p>

        <div className="space-y-3">
          <button className="w-full flex items-center gap-3 p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors text-left">
            <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center flex-shrink-0">
              <MapPin className="w-4 h-4 text-teal-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-slate-400 font-medium">From</p>
              <p className="text-sm font-semibold text-slate-800 truncate">{currentLocation}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
          </button>

          <button className="w-full flex items-center gap-3 p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors text-left">
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
              <Briefcase className="w-4 h-4 text-blue-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-slate-400 font-medium">To</p>
              <p className="text-sm font-semibold text-slate-800 truncate">{destination}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
          </button>

          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50">
            <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-slate-400 font-medium">Departure Time</p>
              <input
                type="time"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="text-sm font-semibold text-slate-800 bg-transparent outline-none"
              />
            </div>
          </div>
        </div>

        <button
          onClick={() => setLocation("/commute-advisor/results")}
          className="w-full mt-4 bg-teal-500 hover:bg-teal-600 text-white font-semibold py-3 rounded-xl transition-colors shadow-md shadow-teal-500/20"
        >
          Find Best Commute
        </button>
      </div>

      <div className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full bg-teal-400" />
          <h2 className="font-display font-bold text-lg text-white">Best Commute Today</h2>
        </div>

        <div
          className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50 cursor-pointer hover:bg-white/95 transition-colors"
          onClick={() => setLocation("/commute-advisor/results")}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
              <Train className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <p className="font-semibold text-sm text-slate-800">LUAS Green Line</p>
              <p className="text-xs text-slate-400">Walk 5 min → LUAS → Walk 5 min</p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500 mb-3">
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>Total Time: <span className="font-semibold text-slate-700">32 min</span></span>
            </div>
            <span>Reliability: <span className="font-semibold text-slate-700">Medium</span></span>
          </div>

          <div className="flex gap-2">
            <span className="bg-emerald-100 text-emerald-700 text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> Reliable today
            </span>
            <span className="bg-blue-100 text-blue-700 text-xs font-semibold px-2 py-0.5 rounded-full">
              Covered transit
            </span>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full bg-amber-400" />
          <h2 className="font-display font-bold text-lg text-white">Alternate Routes</h2>
        </div>

        <div className="space-y-3">
          <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                <Train className="w-4 h-4 text-emerald-600" />
              </div>
              <div>
                <p className="font-semibold text-sm text-slate-800">LUAS Green Line</p>
                <div className="flex gap-1.5 mt-1">
                  <span className="bg-emerald-100 text-emerald-700 text-[10px] font-semibold px-1.5 py-0.5 rounded">Good</span>
                  <span className="bg-emerald-100 text-emerald-700 text-[10px] font-semibold px-1.5 py-0.5 rounded">Good</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </div>

          <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-white/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-yellow-100 flex items-center justify-center">
                <Bus className="w-4 h-4 text-yellow-600" />
              </div>
              <div>
                <p className="font-semibold text-sm text-slate-800">Dublin Bus 46A</p>
                <p className="text-xs text-slate-400 mt-0.5">+4 min</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </div>
        </div>
      </div>
    </div>
  );
}

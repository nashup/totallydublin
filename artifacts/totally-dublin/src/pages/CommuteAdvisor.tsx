import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { format } from "date-fns";
import { MapPin, Briefcase, Clock, ChevronLeft, ArrowUpDown, LocateFixed, Loader2 } from "lucide-react";
import { useGoogleMaps } from "@/context/GoogleMapsProvider";

export default function CommuteAdvisor() {
  const [, setLocation] = useLocation();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [departureTime, setDepartureTime] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  });
  const [locating, setLocating] = useState(false);

  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);
  const acAttached = useRef(false);

  const { isLoaded } = useGoogleMaps();

  // Attach Places Autocomplete once the API is loaded
  useEffect(() => {
    if (!isLoaded || acAttached.current) return;
    const fromEl = fromRef.current;
    const toEl = toRef.current;
    if (!fromEl || !toEl || !window.google?.maps?.places) return;

    acAttached.current = true;

    const dublinBounds = new window.google.maps.LatLngBounds(
      { lat: 53.18, lng: -6.60 },
      { lat: 53.58, lng: -5.95 },
    );
    const opts: google.maps.places.AutocompleteOptions = {
      componentRestrictions: { country: "ie" },
      bounds: dublinBounds,
      strictBounds: false,
      fields: ["formatted_address", "name"],
    };

    const fromAC = new window.google.maps.places.Autocomplete(fromEl, opts);
    const toAC = new window.google.maps.places.Autocomplete(toEl, opts);

    fromAC.addListener("place_changed", () => {
      const p = fromAC.getPlace();
      const addr = p.formatted_address ?? p.name ?? "";
      if (addr) setFrom(addr);
    });
    toAC.addListener("place_changed", () => {
      const p = toAC.getPlace();
      const addr = p.formatted_address ?? p.name ?? "";
      if (addr) setTo(addr);
    });
  }, [isLoaded]);

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const useCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const coords = `${latitude.toFixed(6)},${longitude.toFixed(6)}`;
        setFrom(coords);
        // Show friendly label in the input element
        if (fromRef.current) {
          fromRef.current.value = "My Location";
          fromRef.current.blur();
        }
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { timeout: 8000, maximumAge: 60000 }
    );
  }, []);

  const canSearch = from.trim().length > 2 && to.trim().length > 2;

  const handleSearch = () => {
    if (!canSearch) return;
    const params = new URLSearchParams({ from: from.trim(), to: to.trim(), time: departureTime });
    setLocation(`/commute-advisor/results?${params}`);
  };

  return (
    <div className="px-5 pt-12 pb-6">
      {/* Header */}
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

      {/* Input card */}
      <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 shadow-sm border border-white/50 mb-6">
        <p className="text-xs text-slate-500 mb-4 font-medium">Enter your journey details</p>

        <div className="space-y-2">
          {/* From */}
          <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100">
            <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center flex-shrink-0">
              <MapPin className="w-4 h-4 text-teal-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide mb-0.5">From</p>
              <input
                ref={fromRef}
                type="text"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && toRef.current?.focus()}
                placeholder="e.g. Dublin Airport"
                className="w-full text-sm font-semibold text-slate-800 bg-transparent outline-none placeholder:font-normal placeholder:text-slate-400"
                autoComplete="off"
              />
            </div>
            {/* Current location button */}
            <button
              onClick={useCurrentLocation}
              disabled={locating}
              title="Use my current location"
              className="shrink-0 w-8 h-8 rounded-full bg-teal-50 hover:bg-teal-100 flex items-center justify-center text-teal-600 transition-colors disabled:opacity-50"
            >
              {locating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Swap button */}
          <div className="flex justify-center">
            <button
              onClick={swap}
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"
              title="Swap"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
            </button>
          </div>

          {/* To */}
          <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100">
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
              <Briefcase className="w-4 h-4 text-blue-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide mb-0.5">To</p>
              <input
                ref={toRef}
                type="text"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder="e.g. Trinity College Dublin"
                className="w-full text-sm font-semibold text-slate-800 bg-transparent outline-none placeholder:font-normal placeholder:text-slate-400"
                autoComplete="off"
              />
            </div>
          </div>

          {/* Time */}
          <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100">
            <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="flex-1">
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide mb-0.5">Departure Time</p>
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
          onClick={handleSearch}
          disabled={!canSearch}
          className="w-full mt-4 bg-teal-500 hover:bg-teal-600 disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none text-white font-semibold py-3 rounded-xl transition-colors shadow-md shadow-teal-500/20"
        >
          Find Best Commute
        </button>
      </div>

      {/* Tips */}
      <div className="bg-white/10 rounded-2xl p-4 border border-white/10">
        <p className="text-xs text-white/60 font-medium mb-2">💡 Tips</p>
        <ul className="space-y-1.5 text-xs text-white/50">
          <li>• Type any Dublin address, landmark, or area name</li>
          <li>• Tap 📍 to use your current location as starting point</li>
          <li>• Results show real transit routes via Google Maps</li>
        </ul>
      </div>
    </div>
  );
}

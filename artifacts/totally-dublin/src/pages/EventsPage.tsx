import { useState, useMemo } from "react";
import { useGetEvents } from "@workspace/api-client-react";
import { format, isToday, isThisWeek, isThisMonth, parseISO } from "date-fns";
import { Calendar, MapPin, Ticket, ExternalLink, Search, SlidersHorizontal, X, ChevronDown, ChevronUp, LocateFixed } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUserLocation, distKm, fmtDist } from "@/context/LocationContext";

const DATE_FILTERS = ["All", "Today", "This Week", "This Month"] as const;
type DateFilter = (typeof DATE_FILTERS)[number];

const CATEGORY_COLORS: Record<string, string> = {
  Music: "bg-purple-100 text-purple-700",
  Sport: "bg-green-100 text-green-700",
  "Food & Drink": "bg-orange-100 text-orange-700",
  Food: "bg-orange-100 text-orange-700",
  Theatre: "bg-pink-100 text-pink-700",
  Festival: "bg-yellow-100 text-yellow-700",
  Technology: "bg-blue-100 text-blue-700",
  Conference: "bg-indigo-100 text-indigo-700",
  Family: "bg-teal-100 text-teal-700",
  Art: "bg-rose-100 text-rose-700",
  Community: "bg-cyan-100 text-cyan-700",
  Charity: "bg-lime-100 text-lime-700",
  Default: "bg-slate-100 text-slate-600",
};

function categoryColor(cat: string) {
  return CATEGORY_COLORS[cat] ?? CATEGORY_COLORS["Default"];
}

function severityDot(severity: string) {
  if (severity === "high") return "bg-red-500";
  if (severity === "medium") return "bg-amber-500";
  return "bg-slate-300";
}

interface EventCardProps {
  event: {
    id: string;
    name: string;
    venue: string;
    address: string;
    date: string;
    time: string;
    category: string;
    description?: string;
    image?: string;
    url?: string;
    price?: string;
    lat: number;
    lng: number;
    dist?: number;
  };
}

function EventCard({ event }: EventCardProps) {
  const [expanded, setExpanded] = useState(false);
  const eventDate = parseISO(event.date);
  const isUpcoming = eventDate >= new Date(new Date().setHours(0, 0, 0, 0));

  return (
    <div className="bg-white/90 backdrop-blur-sm rounded-2xl overflow-hidden shadow-sm border border-white/50">
      {event.image && (
        <img
          src={event.image}
          alt={event.name}
          className="w-full h-36 object-cover"
          onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
        />
      )}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full", categoryColor(event.category))}>
            {event.category}
          </span>
          {event.dist !== undefined && (
            <div className="flex items-center gap-1 text-[10px] text-teal-600 shrink-0">
              <LocateFixed className="w-2.5 h-2.5" />
              {fmtDist(event.dist)}
            </div>
          )}
        </div>

        <h3 className="font-bold text-sm text-slate-800 leading-snug mb-1">{event.name}</h3>

        <div className="space-y-1 mb-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <MapPin className="w-3 h-3 shrink-0" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Calendar className="w-3 h-3 shrink-0" />
            <span>
              {isToday(eventDate) ? "Today" : format(eventDate, "EEE, d MMM")} · {event.time}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Ticket className="w-3 h-3 shrink-0" />
            <span className={(event.price ?? "See website") === "Free" ? "text-emerald-600 font-semibold" : ""}>
              {event.price ?? "See website"}
            </span>
          </div>
        </div>

        {event.description && (
          <>
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-slate-600 transition-colors mb-2"
            >
              {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              {expanded ? "Less" : "More info"}
            </button>
            {expanded && (
              <p className="text-xs text-slate-500 mb-3 leading-relaxed">{event.description}</p>
            )}
          </>
        )}

        <a
          href={event.url ?? "#"}
          target={event.url ? "_blank" : "_self"}
          rel="noopener noreferrer"
          className={cn(
            "w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all",
            isUpcoming && event.url
              ? "bg-teal-500 hover:bg-teal-600 text-white"
              : "bg-slate-100 text-slate-400 pointer-events-none"
          )}
        >
          <ExternalLink className="w-3 h-3" />
          {isUpcoming ? "Get Tickets / Info" : "Past Event"}
        </a>
      </div>
    </div>
  );
}

export default function EventsPage() {
  const { data: eventsData, isLoading } = useGetEvents({ query: { refetchInterval: 300000 } });
  const { location } = useUserLocation();
  const [dateFilter, setDateFilter] = useState<DateFilter>("All");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [sortByDistance, setSortByDistance] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const rawEvents = eventsData?.events ?? [];

  // Get unique categories
  const categories = useMemo(() => {
    const cats = Array.from(new Set(rawEvents.map((e) => e.category))).sort();
    return ["All", ...cats];
  }, [rawEvents]);

  // Filter and sort events
  const filteredEvents = useMemo(() => {
    let events = rawEvents.map((e) => ({
      ...e,
      dist: location ? distKm(location.lat, location.lng, e.lat, e.lng) : undefined,
    }));

    // Date filter
    events = events.filter((e) => {
      const d = parseISO(e.date);
      if (dateFilter === "Today") return isToday(d);
      if (dateFilter === "This Week") return isThisWeek(d, { weekStartsOn: 1 });
      if (dateFilter === "This Month") return isThisMonth(d);
      return true;
    });

    // Category filter
    if (selectedCategory !== "All") {
      events = events.filter((e) => e.category === selectedCategory);
    }

    // Search filter
    if (search.trim()) {
      const q = search.toLowerCase();
      events = events.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.venue.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          e.address.toLowerCase().includes(q)
      );
    }

    // Sort
    if (sortByDistance && location) {
      events.sort((a, b) => (a.dist ?? 999) - (b.dist ?? 999));
    } else {
      events.sort((a, b) => a.date.localeCompare(b.date));
    }

    return events;
  }, [rawEvents, dateFilter, selectedCategory, search, sortByDistance, location]);

  return (
    <div className="px-5 pt-12 pb-6 min-h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-1">
        <div>
          <h1 className="font-display font-black text-3xl text-white tracking-tight">Events</h1>
          <p className="text-white/50 text-sm">{format(new Date(), "EEEE, MMMM d")}</p>
        </div>
        <div className="w-10 h-10 rounded-full bg-teal-500/30 border-2 border-teal-400/50 flex items-center justify-center">
          <span className="text-sm font-bold text-white">TD</span>
        </div>
      </div>

      {/* Search bar */}
      <div className="flex items-center gap-2 mt-4 mb-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events, venues…"
            className="w-full bg-white/10 border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-teal-400/50"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
            showFilters ? "bg-teal-500 text-white" : "bg-white/10 text-white/60 hover:bg-white/20"
          )}
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </div>

      {/* Filters panel */}
      {showFilters && (
        <div className="bg-white/10 rounded-2xl p-4 mb-4 border border-white/10 space-y-3">
          {/* Date filters */}
          <div>
            <p className="text-[10px] text-white/50 font-semibold uppercase tracking-wide mb-2">When</p>
            <div className="flex gap-2 flex-wrap">
              {DATE_FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setDateFilter(f)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-semibold transition-all",
                    dateFilter === f
                      ? "bg-teal-500 text-white"
                      : "bg-white/10 text-white/60 hover:bg-white/20"
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Category filters */}
          <div>
            <p className="text-[10px] text-white/50 font-semibold uppercase tracking-wide mb-2">Category</p>
            <div className="flex gap-2 flex-wrap">
              {categories.map((c) => (
                <button
                  key={c}
                  onClick={() => setSelectedCategory(c)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-semibold transition-all",
                    selectedCategory === c
                      ? "bg-teal-500 text-white"
                      : "bg-white/10 text-white/60 hover:bg-white/20"
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Sort */}
          {location && (
            <div className="flex items-center justify-between">
              <p className="text-xs text-white/60">Sort by distance</p>
              <button
                onClick={() => setSortByDistance(!sortByDistance)}
                className={cn(
                  "w-11 h-6 rounded-full transition-colors relative",
                  sortByDistance ? "bg-teal-500" : "bg-white/20"
                )}
              >
                <span className={cn(
                  "absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all",
                  sortByDistance ? "left-[22px]" : "left-0.5"
                )} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Quick date pills (always visible) */}
      {!showFilters && (
        <div className="flex gap-2 mb-4 overflow-x-auto scrollbar-hide pb-1">
          {DATE_FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setDateFilter(f)}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all shrink-0",
                dateFilter === f
                  ? "bg-teal-500 text-white"
                  : "bg-white/10 text-white/60 hover:bg-white/20"
              )}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      {/* Results count */}
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-white/40">
          {isLoading ? "Loading…" : `${filteredEvents.length} event${filteredEvents.length !== 1 ? "s" : ""}`}
        </p>
        {sortByDistance && location && (
          <div className="flex items-center gap-1 text-[10px] text-teal-400">
            <LocateFixed className="w-3 h-3" />
            Sorted by distance
          </div>
        )}
      </div>

      {/* Loading skeleton */}
      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white/60 rounded-2xl h-48 animate-pulse" />
          ))}
        </div>
      )}

      {/* Events list */}
      {!isLoading && filteredEvents.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Calendar className="w-12 h-12 text-white/20 mb-3" />
          <p className="text-white/50 font-semibold">No events found</p>
          <p className="text-white/30 text-sm mt-1">Try changing your filters</p>
          <button
            onClick={() => { setDateFilter("All"); setSelectedCategory("All"); setSearch(""); }}
            className="mt-4 text-teal-400 text-sm font-semibold underline"
          >
            Clear all filters
          </button>
        </div>
      )}

      {!isLoading && filteredEvents.length > 0 && (
        <div className="space-y-4">
          {filteredEvents.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </div>
  );
}

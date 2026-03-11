import { useGetEvents } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Calendar, MapPin, Loader2, Music, Ticket, Star } from "lucide-react";

export function EventsPanel() {
  const { data: eventsRes, isLoading } = useGetEvents();

  if (isLoading) {
    return (
      <div className="h-64 rounded-3xl bg-secondary/50 animate-pulse flex items-center justify-center border border-white/5">
        <Loader2 className="w-8 h-8 text-primary animate-spin opacity-50" />
      </div>
    );
  }

  const events = eventsRes?.events || [];

  return (
    <div className="bg-card rounded-3xl border border-white/5 p-4 shadow-2xl flex flex-col h-full max-h-[500px]">
      <div className="flex items-center gap-2 mb-4 px-2">
        <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
          <Star className="w-4 h-4 text-primary" />
        </div>
        <h3 className="font-display font-bold text-lg text-foreground">Featured Events</h3>
      </div>
      
      <div className="flex-1 overflow-y-auto space-y-3 pr-2 scrollbar-hide">
        {events.length === 0 ? (
          <div className="py-10 text-center text-muted-foreground font-medium text-sm">
            No upcoming events found.
          </div>
        ) : (
          events.map((event) => (
            <div key={event.id} className="group flex gap-4 bg-secondary/30 hover:bg-secondary/70 transition-colors p-3 rounded-2xl border border-white/5 cursor-pointer">
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-black/40 flex-shrink-0 relative border border-white/10">
                {event.image ? (
                  <img src={event.image} alt={event.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Music className="w-6 h-6 text-muted-foreground opacity-50" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-sm text-foreground truncate">{event.name}</h4>
                <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                  <Calendar className="w-3 h-3 text-primary" />
                  <span>{format(new Date(event.date), "MMM d, yyyy")} • {event.time}</span>
                </div>
                <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground truncate">
                  <MapPin className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                  <span className="truncate">{event.venue}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

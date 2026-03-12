import { Router, type IRouter } from "express";
import { GetEventsResponse } from "@workspace/api-zod";

const router: IRouter = Router();

// ─── Eventbrite category map ───────────────────────────────────────────────
const EB_CATEGORY_MAP: Record<string, string> = {
  "103": "Music", "104": "Film & Media", "105": "Performing Arts",
  "106": "Fashion", "107": "Food & Drink", "108": "Government",
  "109": "Charity", "110": "Health", "111": "Sport", "112": "Travel",
  "113": "Technology", "114": "Science", "115": "Conference",
  "116": "Festival", "117": "Community", "118": "Spirituality",
  "119": "Family", "120": "Holiday", "199": "Other",
};

interface EventbriteEvent {
  id: string;
  name: { text: string };
  description?: { text?: string };
  start: { local: string };
  url: string;
  category_id?: string;
  logo?: { url?: string };
  venue?: {
    name?: string;
    address?: {
      localized_address_display?: string;
      latitude?: string;
      longitude?: string;
    };
  };
  ticket_availability?: {
    minimum_ticket_price?: { display: string };
    maximum_ticket_price?: { display: string };
    is_free?: boolean;
  };
}

interface MeetupEvent {
  id: string;
  title: string;
  dateTime: string;
  eventUrl: string;
  description?: string;
  isOnline?: boolean;
  group?: { name: string; urlname: string };
  venue?: { lat?: number; lng?: number; name?: string; address?: string; city?: string };
}

// ─── Eventbrite fetch ──────────────────────────────────────────────────────
// Note: /v3/events/search is deprecated (returns 404). We try the discovery API.
async function fetchEventbrite(token: string): Promise<ReturnType<typeof getCuratedEvents>> {
  const today = new Date().toISOString().split("T")[0];

  // Eventbrite discovery/search endpoint variants
  const url = new URL("https://www.eventbriteapi.com/v3/events/search");
  url.searchParams.set("q", "Dublin");
  url.searchParams.set("location.address", "Dublin, Ireland");
  url.searchParams.set("location.within", "20km");
  url.searchParams.set("status", "live");
  url.searchParams.set("expand", "venue,ticket_availability");
  url.searchParams.set("start_date.range_start", `${today}T00:00:00`);
  url.searchParams.set("page_size", "20");
  url.searchParams.set("sort_by", "date");

  const resp = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    signal: AbortSignal.timeout(5000),
  });

  if (!resp.ok) {
    const body = await resp.text().catch(() => "");
    throw new Error(`HTTP ${resp.status}: ${body.slice(0, 150)}`);
  }

  const json = await resp.json() as { events?: EventbriteEvent[]; error?: string; error_description?: string };
  if (json.error) throw new Error(`${json.error}: ${json.error_description ?? ""}`);

  const events = json.events ?? [];
  return events
    .filter((e) => e.venue?.address?.latitude && e.venue?.address?.longitude)
    .slice(0, 15)
    .map((e) => {
      const startDate = new Date(e.start.local);
      const lat = parseFloat(e.venue!.address!.latitude!);
      const lng = parseFloat(e.venue!.address!.longitude!);
      const cat = EB_CATEGORY_MAP[e.category_id ?? ""] ?? "Event";
      const isFree = e.ticket_availability?.is_free;
      const minP = e.ticket_availability?.minimum_ticket_price?.display;
      const maxP = e.ticket_availability?.maximum_ticket_price?.display;
      const price = isFree ? "Free" : minP ? `${minP}${maxP && maxP !== minP ? `–${maxP}` : ""}` : "See website";
      return {
        id: `eb-${e.id}`,
        name: e.name.text,
        venue: e.venue!.name ?? "Dublin Venue",
        address: e.venue!.address!.localized_address_display ?? "Dublin",
        lat, lng,
        date: startDate.toISOString().split("T")[0],
        time: startDate.toTimeString().slice(0, 5),
        category: cat,
        description: e.description?.text?.slice(0, 200) ?? "",
        image: e.logo?.url ?? "",
        url: e.url,
        price,
      };
    });
}

// ─── Meetup GraphQL fetch ──────────────────────────────────────────────────
async function fetchMeetup(token: string): Promise<ReturnType<typeof getCuratedEvents>> {
  const query = `
    query {
      keywordSearch(
        filter: {
          query: "Dublin"
          lat: 53.3498
          lon: -6.2603
          radius: 25
          source: EVENTS
        }
        first: 20
      ) {
        edges {
          node {
            ... on Event {
              id
              title
              dateTime
              eventUrl
              description
              isOnline
              group { name urlname }
              venue { lat lng name address city }
            }
          }
        }
      }
    }
  `;

  const resp = await fetch("https://api.meetup.com/gql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(10000),
  });

  if (!resp.ok) {
    const body = await resp.text().catch(() => "");
    throw new Error(`Meetup HTTP ${resp.status}: ${body.slice(0, 200)}`);
  }

  const json = await resp.json() as {
    data?: { keywordSearch?: { edges?: Array<{ node?: MeetupEvent }> } };
    errors?: Array<{ message: string }>;
  };

  if (json.errors?.length) {
    throw new Error(`Meetup GraphQL errors: ${json.errors.map((e) => e.message).join(", ")}`);
  }

  const edges = json.data?.keywordSearch?.edges ?? [];
  const now = new Date();

  return edges
    .map((e) => e.node)
    .filter((n): n is MeetupEvent => !!n && !n.isOnline && !!n.venue?.lat && !!n.venue?.lng)
    .filter((n) => new Date(n.dateTime) >= now)
    .slice(0, 15)
    .map((n) => {
      const d = new Date(n.dateTime);
      return {
        id: `mu-${n.id}`,
        name: n.title,
        venue: n.venue!.name ?? n.group?.name ?? "Dublin Venue",
        address: [n.venue!.address, n.venue!.city].filter(Boolean).join(", ") || "Dublin",
        lat: n.venue!.lat!,
        lng: n.venue!.lng!,
        date: d.toISOString().split("T")[0],
        time: d.toTimeString().slice(0, 5),
        category: "Community",
        description: n.description?.slice(0, 200) ?? "",
        image: "",
        url: n.eventUrl,
        price: "Free",
      };
    });
}

// ─── Route handler ─────────────────────────────────────────────────────────
router.get("/events", async (_req, res) => {
  const ebToken = process.env["EVENTBRITE_TOKEN"];
  const muToken = process.env["MEETUP_KEY"];

  const results: ReturnType<typeof getCuratedEvents> = [];

  // 1. Eventbrite
  if (ebToken) {
    try {
      const eb = await fetchEventbrite(ebToken);
      results.push(...eb);
    } catch (err) {
      console.error("Eventbrite fetch error:", err instanceof Error ? err.message : String(err));
    }
  }

  // 2. Meetup
  if (muToken) {
    try {
      const mu = await fetchMeetup(muToken);
      results.push(...mu);
    } catch (err) {
      console.error("Meetup fetch error:", err instanceof Error ? err.message : String(err));
    }
  }

  // 3. Fill with curated if we have fewer than 5 real events
  const curated = getCuratedEvents();
  const existingIds = new Set(results.map((r) => r.id));
  const filteredCurated = curated.filter((c) => !existingIds.has(c.id));

  const combined = results.length >= 5
    ? results.slice(0, 20)
    : [...results, ...filteredCurated].slice(0, 15);

  // Deduplicate by name + date
  const seen = new Set<string>();
  const deduped = combined.filter((e) => {
    const key = `${e.name}|${e.date}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const data = GetEventsResponse.parse({ events: deduped });
  res.json(data);
});

// ─── Curated Dublin fallback events ───────────────────────────────────────
function getCuratedEvents() {
  return [
    {
      id: "cur-1",
      name: "The Script – Live at 3Arena",
      venue: "3Arena",
      address: "North Wall Quay, Dublin 1",
      lat: 53.3479, lng: -6.2296,
      date: "2026-03-15", time: "19:30",
      category: "Music",
      description: "The Script return to Dublin for a spectacular night of hits at the 3Arena.",
      image: "https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?w=400",
      url: "https://www.ticketmaster.ie",
      price: "€65–€95",
    },
    {
      id: "cur-2",
      name: "St Patrick's Festival Céilí",
      venue: "Merrion Square Park",
      address: "Merrion Square, Dublin 2",
      lat: 53.3398, lng: -6.2508,
      date: "2026-03-17", time: "12:00",
      category: "Festival",
      description: "Traditional Irish music, dancing and festivities in the heart of Dublin. Free entry.",
      image: "https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=400",
      url: "https://www.stpatricksfestival.ie",
      price: "Free",
    },
    {
      id: "cur-3",
      name: "Dublin Derby: Leinster vs Munster",
      venue: "Aviva Stadium",
      address: "Lansdowne Rd, Ballsbridge, Dublin 4",
      lat: 53.3353, lng: -6.2285,
      date: "2026-03-21", time: "17:00",
      category: "Sport",
      description: "Interprovincial rugby at Aviva – one of the biggest games of the season.",
      image: "https://images.unsplash.com/photo-1508098682722-e99c643e7f4b?w=400",
      url: "https://www.leinsterrugby.ie",
      price: "€25–€80",
    },
    {
      id: "cur-4",
      name: "Abbey Theatre: The Playboy of the Western World",
      venue: "Abbey Theatre",
      address: "26/27 Lower Abbey St, Dublin 1",
      lat: 53.3491, lng: -6.2551,
      date: "2026-03-19", time: "19:45",
      category: "Theatre",
      description: "Synge's classic masterpiece reimagined for the modern Dublin stage.",
      image: "https://images.unsplash.com/photo-1503095396549-807759245b35?w=400",
      url: "https://www.abbeytheatre.ie",
      price: "€15–€45",
    },
    {
      id: "cur-5",
      name: "Dublin Food & Wine Festival",
      venue: "Dublin Castle",
      address: "Dame St, Dublin 2",
      lat: 53.3430, lng: -6.2676,
      date: "2026-03-22", time: "13:00",
      category: "Food & Drink",
      description: "Celebrate Ireland's finest food and drink producers in the historic castle grounds.",
      image: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400",
      url: "https://www.dublincastle.ie",
      price: "€25",
    },
    {
      id: "cur-6",
      name: "Dublin Web Summit Afterparty",
      venue: "The Convention Centre Dublin",
      address: "Spencer Dock, Dublin 1",
      lat: 53.3484, lng: -6.2375,
      date: "2026-03-25", time: "19:00",
      category: "Technology",
      description: "Networking and talks for Dublin's vibrant tech community. Startups, VCs and makers welcome.",
      image: "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=400",
      url: "https://www.meetup.com",
      price: "Free",
    },
    {
      id: "cur-7",
      name: "Dublin Marathon Training Run",
      venue: "Phoenix Park",
      address: "Phoenix Park, Dublin 8",
      lat: 53.3566, lng: -6.3261,
      date: "2026-03-29", time: "08:00",
      category: "Sport",
      description: "Weekly group training run through Phoenix Park. All paces welcome, 5–20 km options.",
      image: "https://images.unsplash.com/photo-1552674605-db6ffd4facb5?w=400",
      url: "https://www.meetup.com",
      price: "Free",
    },
    {
      id: "cur-8",
      name: "Bram Stoker Festival",
      venue: "Various Dublin Venues",
      address: "City Centre, Dublin 1",
      lat: 53.3508, lng: -6.2617,
      date: "2026-04-24", time: "18:00",
      category: "Festival",
      description: "Dublin's annual gothic arts festival celebrating the city's most famous horror author.",
      image: "https://images.unsplash.com/photo-1509248961158-e54f6934749c?w=400",
      url: "https://www.bramstokerfestival.com",
      price: "Various",
    },
    {
      id: "cur-9",
      name: "Dublin React Meetup",
      venue: "Dogpatch Labs",
      address: "CHQ Building, IFSC, Dublin 1",
      lat: 53.3489, lng: -6.2400,
      date: "2026-03-26", time: "18:30",
      category: "Technology",
      description: "Monthly React.js meetup – talks, demos and networking in Dublin's startup hub.",
      image: "https://images.unsplash.com/photo-1516116216624-53e697fedbea?w=400",
      url: "https://www.meetup.com",
      price: "Free",
    },
    {
      id: "cur-10",
      name: "Irish Design Weekend",
      venue: "Royal Hibernian Academy",
      address: "15 Ely Place, Dublin 2",
      lat: 53.3363, lng: -6.2524,
      date: "2026-04-04", time: "10:00",
      category: "Art",
      description: "Showcasing Ireland's best contemporary design across furniture, fashion and graphics.",
      image: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400",
      url: "https://www.irishdesign.ie",
      price: "Free",
    },
    {
      id: "cur-11",
      name: "Forbidden Fruit Festival",
      venue: "Royal Hospital Kilmainham",
      address: "Military Rd, Kilmainham, Dublin 8",
      lat: 53.3413, lng: -6.3088,
      date: "2026-06-01", time: "12:00",
      category: "Music",
      description: "Ireland's premier urban music and arts festival set in the historic grounds of the RHK.",
      image: "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=400",
      url: "https://www.forbiddenfruit.ie",
      price: "€89–€149",
    },
    {
      id: "cur-12",
      name: "Dublin Comedy Improv Night",
      venue: "The Laughter Lounge",
      address: "4/8 Eden Quay, Dublin 1",
      lat: 53.3467, lng: -6.2572,
      date: "2026-03-27", time: "21:00",
      category: "Performing Arts",
      description: "Hilarious improv comedy from Dublin's best unscripted performers. Audience participation welcome.",
      image: "https://images.unsplash.com/photo-1527224857830-43a7acc85260?w=400",
      url: "https://www.thelaughterlounge.com",
      price: "€15",
    },
  ];
}

export default router;

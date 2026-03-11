import { useGetConfig, useGetBusArrivals, useGetLuasForecasts, useGetDartArrivals, useGetEvents } from "@workspace/api-client-react";
import { Sidebar } from "@/components/Sidebar";
import { DublinMap } from "@/components/DublinMap";
import { Loader2, AlertTriangle } from "lucide-react";

export default function Dashboard() {
  const { data: config, isLoading: configLoading, isError: configError } = useGetConfig();
  
  // Pre-fetch shared data here if needed, or rely on React Query caching within components
  // We fetch here to pass down to the map layer
  const { data: busData } = useGetBusArrivals({}, { query: { refetchInterval: 30000 } });
  const { data: luasData } = useGetLuasForecasts({}, { query: { refetchInterval: 30000 } });
  const { data: dartData } = useGetDartArrivals({}, { query: { refetchInterval: 30000 } });
  const { data: eventsData } = useGetEvents();

  if (configLoading) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-background relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/10 via-background to-background" />
        <Loader2 className="w-16 h-16 text-primary animate-spin mb-8 relative z-10" />
        <h1 className="font-display font-bold text-3xl tracking-tight text-foreground relative z-10 animate-pulse">
          Connecting to Dublin...
        </h1>
      </div>
    );
  }

  if (configError || !config?.googleMapsApiKey) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-background p-6 text-center">
        <div className="w-24 h-24 bg-destructive/10 rounded-full flex items-center justify-center mb-6">
          <AlertTriangle className="w-12 h-12 text-destructive" />
        </div>
        <h1 className="font-display font-bold text-3xl mb-2 text-foreground">API Configuration Missing</h1>
        <p className="text-muted-foreground max-w-md">
          The app couldn't retrieve the Google Maps API key from the backend. Please check the server logs and ensure keys are configured.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row h-screen w-full bg-background overflow-hidden selection:bg-primary/30">
      <div className="h-[45vh] md:h-full w-full md:flex-1 relative order-1 md:order-2">
        <DublinMap 
          apiKey={config.googleMapsApiKey} 
          busData={busData}
          luasData={luasData}
          dartData={dartData}
          eventsData={eventsData}
        />
      </div>
      
      <Sidebar className="h-[55vh] md:h-full w-full md:w-[420px] lg:w-[460px] order-2 md:order-1" />
    </div>
  );
}

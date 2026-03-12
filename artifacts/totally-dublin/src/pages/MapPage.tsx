import { useSearch } from "wouter";
import { useGetConfig, useGetBusArrivals, useGetLuasForecasts, useGetDartArrivals, useGetEvents } from "@workspace/api-client-react";
import { DublinMap } from "@/components/DublinMap";
import { Loader2, AlertTriangle } from "lucide-react";

export default function MapPage() {
  const { data: config, isLoading, isError } = useGetConfig();
  const { data: busData } = useGetBusArrivals({}, { query: { refetchInterval: 30000 } });
  const { data: luasData } = useGetLuasForecasts({}, { query: { refetchInterval: 30000 } });
  const { data: dartData } = useGetDartArrivals({}, { query: { refetchInterval: 30000 } });
  const { data: eventsData } = useGetEvents();

  const search = useSearch();
  const params = new URLSearchParams(search);
  const initialFrom = params.get("from") ?? undefined;
  const initialTo = params.get("to") ?? undefined;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-10 h-10 text-teal-400 animate-spin" />
      </div>
    );
  }

  if (isError || !config?.googleMapsApiKey) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 text-center">
        <AlertTriangle className="w-12 h-12 text-amber-400 mb-4" />
        <p className="text-white font-semibold">Map unavailable</p>
        <p className="text-white/50 text-sm mt-1">Could not load Google Maps API key</p>
      </div>
    );
  }

  return (
    <div className="h-full w-full">
      <DublinMap
        apiKey={config.googleMapsApiKey}
        busData={busData}
        luasData={luasData}
        dartData={dartData}
        eventsData={eventsData}
        initialFrom={initialFrom}
        initialTo={initialTo}
      />
    </div>
  );
}

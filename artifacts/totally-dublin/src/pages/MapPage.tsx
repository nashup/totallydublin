import { useSearch, useLocation } from "wouter";
import { useGetBusArrivals, useGetLuasForecasts, useGetDartArrivals, useGetEvents } from "@workspace/api-client-react";
import { DublinMap } from "@/components/DublinMap";

export default function MapPage() {
  const { data: busData } = useGetBusArrivals({}, { query: { refetchInterval: 30000 } });
  const { data: luasData } = useGetLuasForecasts({}, { query: { refetchInterval: 30000 } });
  const { data: dartData } = useGetDartArrivals({}, { query: { refetchInterval: 30000 } });
  const { data: eventsData } = useGetEvents();
  const [, setLocation] = useLocation();

  const search = useSearch();
  const params = new URLSearchParams(search);
  const initialFrom = params.get("from") ?? undefined;
  const initialTo = params.get("to") ?? undefined;

  const handleBack = (initialFrom && initialTo)
    ? () => {
        const p = new URLSearchParams({ from: initialFrom, to: initialTo });
        setLocation(`/commute-advisor/results?${p}`);
      }
    : undefined;

  return (
    <div className="h-full w-full">
      <DublinMap
        busData={busData}
        luasData={luasData}
        dartData={dartData}
        eventsData={eventsData}
        initialFrom={initialFrom}
        initialTo={initialTo}
        onBack={handleBack}
      />
    </div>
  );
}

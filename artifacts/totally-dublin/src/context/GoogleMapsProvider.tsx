import { createContext, useContext, ReactNode } from "react";
import { useJsApiLoader } from "@react-google-maps/api";
import { useGetConfig } from "@workspace/api-client-react";

interface GoogleMapsContextValue {
  isLoaded: boolean;
  apiKey: string;
}

const GoogleMapsContext = createContext<GoogleMapsContextValue>({
  isLoaded: false,
  apiKey: "",
});

export function useGoogleMaps() {
  return useContext(GoogleMapsContext);
}

const LIBRARIES: ("places")[] = ["places"];

// Inner component — only rendered when we have a real apiKey, so useJsApiLoader
// is always called with the same stable options (no "different options" error).
function MapsLoader({ apiKey, children }: { apiKey: string; children: ReactNode }) {
  const { isLoaded } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: apiKey,
    libraries: LIBRARIES,
  });

  return (
    <GoogleMapsContext.Provider value={{ isLoaded, apiKey }}>
      {children}
    </GoogleMapsContext.Provider>
  );
}

export function GoogleMapsProvider({ children }: { children: ReactNode }) {
  const { data: config } = useGetConfig();
  const apiKey = config?.googleMapsApiKey ?? "";

  // Don't mount MapsLoader until we have the key — avoids calling useJsApiLoader
  // with an empty key first and then again with the real key.
  if (!apiKey) {
    return (
      <GoogleMapsContext.Provider value={{ isLoaded: false, apiKey: "" }}>
        {children}
      </GoogleMapsContext.Provider>
    );
  }

  return <MapsLoader apiKey={apiKey}>{children}</MapsLoader>;
}

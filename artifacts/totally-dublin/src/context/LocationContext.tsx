import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from "react";

export interface UserLocation {
  lat: number;
  lng: number;
  accuracy?: number;
}

interface LocationContextValue {
  location: UserLocation | null;
  isLocating: boolean;
  error: string | null;
  refresh: () => void;
}

const LocationContext = createContext<LocationContextValue>({
  location: null,
  isLocating: false,
  error: null,
  refresh: () => {},
});

export function useUserLocation() {
  return useContext(LocationContext);
}

/** Haversine distance in km */
export function distKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Format distance to human-readable string */
export function fmtDist(km: number) {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setError("Geolocation not supported");
      return;
    }
    setIsLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setIsLocating(false);
      },
      (err) => {
        setError(err.message);
        setIsLocating(false);
      },
      { timeout: 10000, maximumAge: 300000, enableHighAccuracy: true }
    );
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  return (
    <LocationContext.Provider value={{ location, isLocating, error, refresh: locate }}>
      {children}
    </LocationContext.Provider>
  );
}

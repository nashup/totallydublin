import { useState, useCallback } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SplashScreen } from "@/components/SplashScreen";
import { MobileShell } from "@/components/MobileShell";
import { GoogleMapsProvider } from "@/context/GoogleMapsProvider";
import { LocationProvider } from "@/context/LocationContext";
import HomeScreen from "@/pages/HomeScreen";
import CommuteAdvisor from "@/pages/CommuteAdvisor";
import CommuteResults from "@/pages/CommuteResults";
import MapPage from "@/pages/MapPage";
import EventsPage from "@/pages/EventsPage";
import PlaceholderPage from "@/pages/PlaceholderPage";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 5000,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomeScreen} />
      <Route path="/commute-advisor" component={CommuteAdvisor} />
      <Route path="/commute-advisor/results" component={CommuteResults} />
      <Route path="/map" component={MapPage} />
      <Route path="/events" component={EventsPage} />
      <Route path="/search">{() => <PlaceholderPage page="search" />}</Route>
      <Route path="/alerts">{() => <PlaceholderPage page="alerts" />}</Route>
      <Route path="/more">{() => <PlaceholderPage page="more" />}</Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [showSplash, setShowSplash] = useState(true);

  const handleSplashFinished = useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <LocationProvider>
            <GoogleMapsProvider>
              {showSplash ? (
                <SplashScreen onFinished={handleSplashFinished} />
              ) : (
                <MobileShell>
                  <Router />
                </MobileShell>
              )}
            </GoogleMapsProvider>
          </LocationProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

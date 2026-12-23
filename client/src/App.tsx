import { Switch, Route, Router as WouterRouter } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { lazy, Suspense } from "react";
import { RouteMeta } from "@/components/RouteMeta";
import { Home } from "@/pages/Home";

// Secondary pages are split into their own chunks so the homepage loads only what it needs.
const Booking = lazy(() =>
  import("@/pages/Booking").then((m) => ({ default: m.Booking })),
);
const Articles = lazy(() =>
  import("@/pages/Articles").then((m) => ({ default: m.Articles })),
);
const Privacy = lazy(() =>
  import("@/pages/Privacy").then((m) => ({ default: m.Privacy })),
);
const Security = lazy(() =>
  import("@/pages/Security").then((m) => ({ default: m.Security })),
);
const TermsOfService = lazy(() =>
  import("@/pages/TermsOfService").then((m) => ({ default: m.TermsOfService })),
);
const ReportCard = lazy(() =>
  import("@/pages/ReportCard").then((m) => ({ default: m.ReportCard })),
);
const NotFound = lazy(() => import("@/pages/not-found"));
import { ScrollToTop } from "@/components/ScrollToTop";

function Router() {
  return (
    <>
      <ScrollToTop />
      <RouteMeta />
      <Suspense
        fallback={
          <div style={{ minHeight: "100dvh", background: "#f7f6f2" }} />
        }
      >
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/book" component={Booking} />
          <Route path="/articles" component={Articles} />
          <Route path="/privacy" component={Privacy} />
          <Route path="/security" component={Security} />
          <Route path="/terms" component={TermsOfService} />
          <Route path="/report-card" component={ReportCard} />
          <Route path="/solutions" component={Home} />{" "}
          {/* For now, route back to home anchor in real app */}
          <Route component={NotFound} />
        </Switch>
      </Suspense>
    </>
  );
}

function App({ ssrPath }: { ssrPath?: string }) {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <WouterRouter ssrPath={ssrPath}>
          <Router />
        </WouterRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

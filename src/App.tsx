import { lazy, Suspense, useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import { ThemeProvider } from "@/hooks/useTheme";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppShell } from "@/components/app/AppShell";
import { Navigate } from "react-router-dom";
import { ScrollToTop } from "@/components/ScrollToTop";
import { AuthRequiredModal } from "@/components/AuthRequiredModal";

const Index = lazy(() => import("./pages/Index.tsx"));
const Auth = lazy(() => import("./pages/Auth.tsx"));
const Onboarding = lazy(() => import("./pages/Onboarding.tsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.tsx"));
const Notes = lazy(() => import("./pages/Notes.tsx"));
const Tasks = lazy(() => import("./pages/Tasks.tsx"));
const CalendarPage = lazy(() => import("./pages/Calendar.tsx"));
const Feedback = lazy(() => import("./pages/Feedback.tsx"));
const QuizResults = lazy(() => import("./pages/QuizResults.tsx"));
const Solver = lazy(() => import("./pages/Solver.tsx"));
const Challenges = lazy(() => import("./pages/Challenges.tsx"));
const StudyPlan = lazy(() => import("./pages/StudyPlan.tsx"));
const PricingPage = lazy(() => import("./pages/PricingPage.tsx"));
const Terms = lazy(() => import("./pages/Terms.tsx"));
const Privacy = lazy(() => import("./pages/Privacy.tsx"));
const Refund = lazy(() => import("./pages/Refund.tsx"));
const BillingCancelled = lazy(() => import("./pages/BillingCancelled.tsx"));
const AdminPromoCodes = lazy(() => import("./pages/AdminPromoCodes.tsx"));
const Redeem = lazy(() => import("./pages/Redeem.tsx"));
const NotesShortcutsSettings = lazy(() => import("./pages/NotesShortcutsSettings.tsx"));
const LifetimeCardView = lazy(() => import("./pages/LifetimeCardView.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const GcalSyncComingSoonDialog = lazy(() =>
  import("@/components/billing/GcalSyncComingSoonDialog").then((module) => ({
    default: module.GcalSyncComingSoonDialog,
  })),
);

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="min-h-[50vh] rounded-2xl bg-background/20 backdrop-blur-sm" aria-label="Loading" />
);

// Wraps an authenticated page with both ProtectedRoute and AppShell so the
// dockable sidebar appears across the whole signed-in experience.
const AuthedShell = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute>
    <AppShell>
      <Suspense fallback={<RouteFallback />}>
        {children}
      </Suspense>
    </AppShell>
  </ProtectedRoute>
);

const PublicRoute = ({ children }: { children: React.ReactNode }) => (
  <Suspense fallback={<RouteFallback />}>
    {children}
  </Suspense>
);

const DeferredGcalDialog = () => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 1500);
    return () => window.clearTimeout(id);
  }, []);

  return ready ? <GcalSyncComingSoonDialog /> : null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ScrollToTop />
          <AuthProvider>
            <AuthRequiredModal />
            <Suspense fallback={null}>
              <DeferredGcalDialog />
            </Suspense>
            <Routes>
                <Route path="/" element={<PublicRoute><Index /></PublicRoute>} />
                <Route path="/auth" element={<PublicRoute><Auth /></PublicRoute>} />
                <Route
                  path="/onboarding"
                  element={
                    <ProtectedRoute requireOnboarded={false}>
                      <PublicRoute><Onboarding /></PublicRoute>
                    </ProtectedRoute>
                  }
                />
                <Route path="/dashboard" element={<AuthedShell><Dashboard /></AuthedShell>} />
                <Route path="/notes" element={<AuthedShell><Notes /></AuthedShell>} />
                <Route path="/tasks" element={<AuthedShell><Tasks /></AuthedShell>} />
                <Route path="/calendar" element={<AuthedShell><CalendarPage /></AuthedShell>} />
                <Route path="/feedback" element={<AuthedShell><Feedback /></AuthedShell>} />
                <Route path="/solver" element={<AuthedShell><Solver /></AuthedShell>} />
                <Route path="/challenges" element={<AuthedShell><Challenges /></AuthedShell>} />
                <Route path="/study-plan" element={<AuthedShell><StudyPlan /></AuthedShell>} />
                <Route path="/q/:slug" element={<PublicRoute><QuizResults /></PublicRoute>} />
                <Route path="/pricing" element={<PublicRoute><PricingPage /></PublicRoute>} />
                <Route path="/terms" element={<PublicRoute><Terms /></PublicRoute>} />
                <Route path="/privacy" element={<PublicRoute><Privacy /></PublicRoute>} />
                <Route path="/refund" element={<PublicRoute><Refund /></PublicRoute>} />
                {/* Legacy redirects so old links keep working */}
                <Route path="/terms-and-conditions" element={<Navigate to="/terms" replace />} />
                <Route path="/privacy-policy" element={<Navigate to="/privacy" replace />} />
                <Route path="/refund-policy" element={<Navigate to="/refund" replace />} />
                <Route path="/billing/cancelled" element={<PublicRoute><BillingCancelled /></PublicRoute>} />
                <Route path="/settings/shortcuts" element={<AuthedShell><NotesShortcutsSettings /></AuthedShell>} />
                <Route path="/admin/promo-codes" element={<AuthedShell><AdminPromoCodes /></AuthedShell>} />
                <Route path="/redeem/:code" element={<PublicRoute><Redeem /></PublicRoute>} />
                <Route path="/lifetime/:slug" element={<PublicRoute><LifetimeCardView /></PublicRoute>} />
                <Route path="*" element={<PublicRoute><NotFound /></PublicRoute>} />
              </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import { ThemeProvider } from "@/hooks/useTheme";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppShell } from "@/components/app/AppShell";
import Index from "./pages/Index.tsx";
import Auth from "./pages/Auth.tsx";
import Onboarding from "./pages/Onboarding.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import Notes from "./pages/Notes.tsx";
import Tasks from "./pages/Tasks.tsx";
import CalendarPage from "./pages/Calendar.tsx";
import Feedback from "./pages/Feedback.tsx";
import QuizResults from "./pages/QuizResults.tsx";
import Solver from "./pages/Solver.tsx";
import Challenges from "./pages/Challenges.tsx";
import StudyPlan from "./pages/StudyPlan.tsx";
import PricingPage from "./pages/PricingPage.tsx";
import Terms from "./pages/Terms.tsx";
import Privacy from "./pages/Privacy.tsx";
import Refund from "./pages/Refund.tsx";
import { Navigate } from "react-router-dom";
import BillingCancelled from "./pages/BillingCancelled.tsx";
import AdminPromoCodes from "./pages/AdminPromoCodes.tsx";
import Redeem from "./pages/Redeem.tsx";
import NotesShortcutsSettings from "./pages/NotesShortcutsSettings.tsx";
import LifetimeCardView from "./pages/LifetimeCardView.tsx";
import NotFound from "./pages/NotFound.tsx";
import { ScrollToTop } from "@/components/ScrollToTop";
import { AuthRequiredModal } from "@/components/AuthRequiredModal";
import { GcalSyncComingSoonDialog } from "@/components/billing/GcalSyncComingSoonDialog";

const queryClient = new QueryClient();

// Wraps an authenticated page with both ProtectedRoute and AppShell so the
// dockable sidebar appears across the whole signed-in experience.
const AuthedShell = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute>
    <AppShell>{children}</AppShell>
  </ProtectedRoute>
);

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
            <GcalSyncComingSoonDialog />
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/auth" element={<Auth />} />
              <Route
                path="/onboarding"
                element={
                  <ProtectedRoute requireOnboarded={false}>
                    <Onboarding />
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
              <Route path="/q/:slug" element={<QuizResults />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/refund" element={<Refund />} />
              {/* Legacy redirects so old links keep working */}
              <Route path="/terms-and-conditions" element={<Navigate to="/terms" replace />} />
              <Route path="/privacy-policy" element={<Navigate to="/privacy" replace />} />
              <Route path="/refund-policy" element={<Navigate to="/refund" replace />} />
              <Route path="/billing/cancelled" element={<BillingCancelled />} />
              <Route path="/settings/shortcuts" element={<AuthedShell><NotesShortcutsSettings /></AuthedShell>} />
              <Route path="/admin/promo-codes" element={<AuthedShell><AdminPromoCodes /></AuthedShell>} />
              <Route path="/redeem/:code" element={<Redeem />} />
              <Route path="/lifetime/:slug" element={<LifetimeCardView />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;

import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";

export const ProtectedRoute = ({ children, requireOnboarded = true }: { children: React.ReactNode; requireOnboarded?: boolean }) => {
  const { session, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen hero-bg grid place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!session) return <Navigate to="/auth" replace state={{ from: location }} />;
  if (requireOnboarded && profile && !profile.onboarded) {
    return <Navigate to="/onboarding" replace />;
  }
  return <>{children}</>;
};

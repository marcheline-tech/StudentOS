import { lazy, Suspense, useEffect } from "react";
import { Navbar } from "@/components/landing/Navbar";
import { AuroraBackdrop } from "@/components/landing/AuroraBackdrop";
import { Hero } from "@/components/landing/Hero";
import { capturePendingReferralFromUrl } from "@/lib/referrals";
import { useForceLightMode } from "@/hooks/useForceLightMode";

const Problem = lazy(() => import("@/components/landing/Problem").then((module) => ({ default: module.Problem })));
const Solution = lazy(() => import("@/components/landing/Solution").then((module) => ({ default: module.Solution })));
const Features = lazy(() => import("@/components/landing/Features").then((module) => ({ default: module.Features })));
const HowItWorks = lazy(() => import("@/components/landing/HowItWorks").then((module) => ({ default: module.HowItWorks })));
const Pricing = lazy(() => import("@/components/landing/Pricing").then((module) => ({ default: module.Pricing })));
const FinalCta = lazy(() => import("@/components/landing/FinalCta").then((module) => ({ default: module.FinalCta })));
const Footer = lazy(() => import("@/components/landing/Footer").then((module) => ({ default: module.Footer })));

const Index = () => {
  // Landing page is always presented in light mode — users pick their theme
  // from inside the app once signed in.
  useForceLightMode();
  // Capture ?ref= even when a visitor lands on the marketing site first
  // and only signs up later — the code persists in localStorage.
  useEffect(() => { capturePendingReferralFromUrl(); }, []);

  return (
    <main className="relative min-h-screen hero-bg">
      <AuroraBackdrop />
      <Navbar />
      <Hero />
      <Suspense fallback={null}>
        <Problem />
        <Solution />
        <Features />
        <HowItWorks />
        <Pricing />
        <FinalCta />
        <Footer />
      </Suspense>
    </main>
  );
};

export default Index;

import { useEffect } from "react";
import { Navbar } from "@/components/landing/Navbar";
import { AuroraBackdrop } from "@/components/landing/AuroraBackdrop";
import { Hero } from "@/components/landing/Hero";
import { Problem } from "@/components/landing/Problem";
import { Solution } from "@/components/landing/Solution";
import { Features } from "@/components/landing/Features";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Pricing } from "@/components/landing/Pricing";
import { FinalCta } from "@/components/landing/FinalCta";
import { Footer } from "@/components/landing/Footer";
import { capturePendingReferralFromUrl } from "@/lib/referrals";
import { useForceLightMode } from "@/hooks/useForceLightMode";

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
      <Problem />
      <Solution />
      <Features />
      <HowItWorks />
      <Pricing />
      <FinalCta />
      <Footer />
    </main>
  );
};

export default Index;

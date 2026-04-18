import { useEffect } from "react";
import { Navbar } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";
import { Features } from "@/components/landing/Features";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Pricing } from "@/components/landing/Pricing";
import { Footer } from "@/components/landing/Footer";
import { capturePendingReferralFromUrl } from "@/lib/referrals";

const Index = () => {
  // Capture ?ref= even when a visitor lands on the marketing site first
  // and only signs up later — the code persists in localStorage.
  useEffect(() => { capturePendingReferralFromUrl(); }, []);

  return (
    <main className="min-h-screen hero-bg">
      <Navbar />
      <Hero />
      <Features />
      <HowItWorks />
      <Pricing />
      <Footer />
    </main>
  );
};

export default Index;

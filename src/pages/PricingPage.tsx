import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { Pricing } from "@/components/landing/Pricing";
import { useEffect } from "react";

const PricingPage = () => {
  useEffect(() => {
    document.title = "Pricing · StudentOS";
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content =
      "Simple StudentOS pricing. Start free with 3 AI summaries & quizzes a day, or unlock unlimited study tools with Premium for $4/month.";
  }, []);

  return (
    <main className="min-h-screen hero-bg">
      <Navbar />
      <Pricing />
      <Footer />
    </main>
  );
};

export default PricingPage;

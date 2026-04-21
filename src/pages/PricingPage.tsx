import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { Pricing, FAQS } from "@/components/landing/Pricing";
import { AuroraBackdrop } from "@/components/landing/AuroraBackdrop";
import { useEffect } from "react";
import { useForceLightMode } from "@/hooks/useForceLightMode";

const JSONLD_ID = "studentos-pricing-faq-jsonld";

const PricingPage = () => {
  useForceLightMode();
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

    // FAQPage structured data so Google can render the FAQ as a rich result.
    const faqLd = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQS.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.a,
        },
      })),
    };

    let script = document.getElementById(JSONLD_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      script.id = JSONLD_ID;
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(faqLd);

    return () => {
      document.getElementById(JSONLD_ID)?.remove();
    };
  }, []);

  return (
    <main className="relative min-h-screen hero-bg">
      <AuroraBackdrop />
      <Navbar />
      <Pricing />
      <Footer />
    </main>
  );
};

export default PricingPage;

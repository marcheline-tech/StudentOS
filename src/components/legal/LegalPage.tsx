// Shared layout for public legal/policy pages. Includes the landing nav,
// a typographic content wrapper, and the footer so these pages stay
// consistent and on-brand with the rest of the marketing site.
import { ReactNode, useEffect } from "react";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { useForceLightMode } from "@/hooks/useForceLightMode";

type Props = {
  title: string;
  updated?: string;
  description?: string;
  children: ReactNode;
};

export function LegalPage({ title, updated, description, children }: Props) {
  // Public legal pages share the marketing experience — always light mode.
  useForceLightMode();
  useEffect(() => {
    const prev = document.title;
    document.title = `${title} · StudentOS`;
    if (description) {
      let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
      if (!meta) {
        meta = document.createElement("meta");
        meta.name = "description";
        document.head.appendChild(meta);
      }
      meta.content = description.slice(0, 158);
    }
    return () => {
      document.title = prev;
    };
  }, [title, description]);

  return (
    <main className="min-h-screen hero-bg">
      <Navbar />
      <section className="container py-16 md:py-24">
        <div className="mx-auto max-w-3xl">
          <header className="mb-10">
            <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">
              {title}
            </h1>
            {updated && (
              <p className="mt-3 text-sm text-muted-foreground">
                Last updated: {updated}
              </p>
            )}
          </header>

          <article className="glass rounded-2xl p-8 md:p-10 prose-legal">
            <p className="!mt-0 text-xs text-muted-foreground italic">
              This page is available in English only.
            </p>
            {children}
          </article>
        </div>
      </section>
      <Footer />
    </main>
  );
}

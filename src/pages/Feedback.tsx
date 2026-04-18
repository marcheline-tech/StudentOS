import { useState } from "react";
import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ArrowLeft, MessageSquareHeart } from "lucide-react";
import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { FeedbackHistory } from "@/components/feedback/FeedbackHistory";

export default function Feedback() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <main className="min-h-screen hero-bg">
      <header className="container pt-6">
        <nav className="glass rounded-2xl px-4 py-2.5 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/dashboard">
                <ArrowLeft className="h-4 w-4 mr-1.5" /> Dashboard
              </Link>
            </Button>
            <ThemeToggle />
          </div>
        </nav>
      </header>

      <section className="container max-w-2xl pt-10 pb-16 animate-fade-up">
        <div className="flex items-center gap-3 mb-2">
          <span className="h-10 w-10 grid place-items-center rounded-xl bg-primary-soft text-primary">
            <MessageSquareHeart className="h-5 w-5" />
          </span>
          <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">
            Send us <span className="text-gradient">feedback</span>
          </h1>
        </div>
        <p className="text-muted-foreground">
          Tell us what's working, what's broken, or what you wish existed. Real messages from real users
          shape what we ship next.
        </p>

        <div className="glass rounded-2xl p-6 md:p-8 mt-8">
          <FeedbackForm onSent={() => setRefreshKey((k) => k + 1)} />
        </div>

        <FeedbackHistory refreshKey={refreshKey} />
      </section>
    </main>
  );
}

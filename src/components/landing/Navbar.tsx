import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";

export const Navbar = () => {
  return (
    <header className="sticky top-0 z-50">
      <div className="container mt-4">
        <nav className="glass rounded-2xl px-4 py-2.5 flex items-center justify-between">
          <Logo />
          <div className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <Link to="/#features" className="hover:text-foreground transition">Features</Link>
            <Link to="/#how" className="hover:text-foreground transition">How it works</Link>
            <Link to="/pricing" className="hover:text-foreground transition">Pricing</Link>
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link to="/auth">Sign in</Link>
            </Button>
            <Button asChild size="sm" className="rounded-full shadow-soft">
              <Link to="/auth?mode=signup">Start free</Link>
            </Button>
          </div>
        </nav>
      </div>
    </header>
  );
};

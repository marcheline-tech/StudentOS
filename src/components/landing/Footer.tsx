import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";

export const Footer = () => (
  <footer className="container py-12">
    <div className="glass rounded-2xl p-8 flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <Logo />
        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground"
        >
          <Link to="/pricing" className="hover:text-foreground transition">
            Pricing
          </Link>
          <Link to="/terms-and-conditions" className="hover:text-foreground transition">
            Terms
          </Link>
          <Link to="/privacy-policy" className="hover:text-foreground transition">
            Privacy
          </Link>
          <Link to="/refund-policy" className="hover:text-foreground transition">
            Refund policy
          </Link>
          <a
            href="mailto:studentos.feedback@gmail.com"
            className="hover:text-foreground transition"
          >
            Contact
          </a>
        </nav>
      </div>
      <p className="text-xs text-muted-foreground text-center md:text-left">
        © {new Date().getFullYear()} StudentOS. Study smarter.
      </p>
    </div>
  </footer>
);

import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Logo } from "@/components/Logo";

export const Footer = () => {
  const { t } = useTranslation();
  return (
    <footer className="container py-12">
      <div className="glass rounded-2xl p-8 flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <Logo />
          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground"
          >
            <Link to="/pricing" className="hover:text-foreground transition">
              {t("footer.pricing")}
            </Link>
            <Link to="/terms-and-conditions" className="hover:text-foreground transition">
              {t("footer.terms")}
            </Link>
            <Link to="/privacy-policy" className="hover:text-foreground transition">
              {t("footer.privacy")}
            </Link>
            <Link to="/refund-policy" className="hover:text-foreground transition">
              {t("footer.refund")}
            </Link>
            <a
              href="mailto:studentos.feedback@gmail.com"
              className="hover:text-foreground transition"
            >
              {t("footer.contact")}
            </a>
          </nav>
        </div>
        <p className="text-xs text-muted-foreground text-center md:text-left">
          {t("footer.tagline", { year: new Date().getFullYear() })}
        </p>
      </div>
    </footer>
  );
};

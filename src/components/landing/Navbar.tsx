import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export const Navbar = () => {
  const { t } = useTranslation();
  return (
    <header className="sticky top-0 z-50">
      <div className="container mt-4">
        <nav className="glass rounded-2xl px-4 py-2.5 flex items-center justify-between">
          <Logo />
          <div className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <Link to="/#features" className="hover:text-foreground transition">
              {t("nav.features")}
            </Link>
            <Link to="/#how" className="hover:text-foreground transition">
              {t("nav.howItWorks")}
            </Link>
            <Link to="/pricing" className="hover:text-foreground transition">
              {t("nav.pricing")}
            </Link>
          </div>
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link to="/auth">{t("common.signIn")}</Link>
            </Button>
            <Button asChild size="sm" className="rounded-full shadow-soft">
              <Link to="/auth?mode=signup">{t("common.startFree")}</Link>
            </Button>
          </div>
        </nav>
      </div>
    </header>
  );
};

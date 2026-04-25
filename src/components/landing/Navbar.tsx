import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export const Navbar = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return false;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    history.replaceState(null, "", `/#${id}`);
    return true;
  };

  const goToHash = (id: string) => {
    if (location.pathname === "/") {
      scrollToSection(id);
    } else {
      navigate(`/#${id}`);
      let attempts = 0;
      const tick = () => {
        if (scrollToSection(id) || attempts++ > 20) return;
        setTimeout(tick, 50);
      };
      setTimeout(tick, 50);
    }
  };

  const handleHashClick =
    (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      goToHash(id);
    };

  const handleMobileHash = (id: string) => () => {
    setMobileOpen(false);
    // small delay so the sheet closes before we scroll, avoiding focus jank
    setTimeout(() => goToHash(id), 60);
  };

  return (
    <header className="sticky top-[env(safe-area-inset-top)] z-50">
      <div className="container mt-3 md:mt-4">
        <nav className="glass rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2 md:px-4">
          <Logo />
          <div className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <a
              href="/#features"
              onClick={handleHashClick("features")}
              className="hover:text-foreground transition"
            >
              {t("nav.features")}
            </a>
            <a
              href="/#how"
              onClick={handleHashClick("how")}
              className="hover:text-foreground transition"
            >
              {t("nav.howItWorks")}
            </a>
            <Link
              to="/pricing"
              onClick={() => window.scrollTo({ top: 0, behavior: "auto" })}
              className="hover:text-foreground transition"
            >
              {t("nav.pricing")}
            </Link>
          </div>
          <div className="flex items-center gap-1">
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link to="/auth">{t("common.signIn")}</Link>
            </Button>
            <Button asChild size="sm" className="h-11 rounded-full px-4 shadow-soft sm:h-9 sm:px-3">
              <Link to="/auth?mode=signup">{t("common.startFree")}</Link>
            </Button>

            {/* Mobile menu */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden ml-1 h-11 w-11"
                  aria-label={t("nav.openMenu", { defaultValue: "Open menu" })}
                >
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[88%] max-w-sm px-5 pt-safe">
                <SheetHeader>
                  <SheetTitle className="text-left">
                    <Logo />
                  </SheetTitle>
                </SheetHeader>
                <nav className="mt-8 flex flex-col gap-2 text-base">
                  <button
                    onClick={handleMobileHash("features")}
                    className="min-h-12 text-left rounded-xl px-3 py-3 hover:bg-muted/60 transition active:bg-muted"
                  >
                    {t("nav.features")}
                  </button>
                  <button
                    onClick={handleMobileHash("how")}
                    className="min-h-12 text-left rounded-xl px-3 py-3 hover:bg-muted/60 transition active:bg-muted"
                  >
                    {t("nav.howItWorks")}
                  </button>
                  <Link
                    to="/pricing"
                    onClick={() => {
                      setMobileOpen(false);
                      window.scrollTo({ top: 0, behavior: "auto" });
                    }}
                    className="min-h-12 rounded-xl px-3 py-3 hover:bg-muted/60 transition active:bg-muted"
                  >
                    {t("nav.pricing")}
                  </Link>
                  <div className="my-3 h-px bg-border" />
                  <Link
                    to="/auth"
                    onClick={() => setMobileOpen(false)}
                    className="min-h-12 rounded-xl px-3 py-3 hover:bg-muted/60 transition active:bg-muted"
                  >
                    {t("common.signIn")}
                  </Link>
                  <Button
                    asChild
                    className="mt-2 h-12 rounded-full shadow-soft"
                    onClick={() => setMobileOpen(false)}
                  >
                    <Link to="/auth?mode=signup">{t("common.startFree")}</Link>
                  </Button>
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </nav>
      </div>
    </header>
  );
};

// Compact account menu shown in the sidebar footer / bottom dock / mobile top bar.
// Triggers the avatar -> opens a dropdown with the user's email and a
// proper Sign out action that uses the AuthProvider's signOut().
// On mobile, the menu also exposes the language switcher and theme toggle so
// the top bar can stay uncluttered.
import { Crown, Globe, Languages, LogOut, Monitor, Moon, Palette, Sparkles, Sun, User as UserIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import {
  useAnimatedBackground,
  type BackgroundPalette,
} from "@/hooks/useAnimatedBackground";
import { useTheme, type ThemeMode } from "@/hooks/useTheme";
import { useIsMobile } from "@/hooks/use-mobile";
import { SUPPORTED_LANGS } from "@/i18n";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const PALETTE_OPTIONS: { value: BackgroundPalette; label: string; swatch: string }[] = [
  { value: "silk", label: "Silk", swatch: "bg-gradient-to-br from-indigo-200 via-rose-200 to-slate-400" },
  { value: "aurora", label: "Aurora", swatch: "bg-gradient-to-br from-emerald-300 via-cyan-300 to-violet-400" },
  { value: "monochrome", label: "Monochrome", swatch: "bg-gradient-to-br from-white via-neutral-400 to-black" },
  { value: "nocturne", label: "Nocturne", swatch: "bg-gradient-to-br from-blue-300 via-indigo-400 to-slate-700" },
  { value: "ember", label: "Ember", swatch: "bg-gradient-to-br from-amber-200 via-orange-300 to-rose-800" },
  { value: "sandstone", label: "Sandstone", swatch: "bg-gradient-to-br from-amber-100 via-orange-200 to-stone-600" },
  { value: "oceanic", label: "Oceanic", swatch: "bg-gradient-to-br from-cyan-200 via-sky-300 to-slate-700" },
  { value: "plum", label: "Plum", swatch: "bg-gradient-to-br from-pink-200 via-fuchsia-300 to-zinc-700" },
  { value: "forest", label: "Forest", swatch: "bg-gradient-to-br from-emerald-200 via-lime-300 to-emerald-900" },
  { value: "rose-gold", label: "Rose gold", swatch: "bg-gradient-to-br from-amber-100 via-rose-200 to-stone-500" },
  { value: "graphite", label: "Graphite", swatch: "bg-gradient-to-br from-slate-200 via-slate-400 to-slate-900" },
  { value: "haze", label: "Haze", swatch: "bg-gradient-to-br from-sky-300 via-pink-300 to-orange-200" },
  { value: "smoke", label: "Smoke", swatch: "bg-gradient-to-br from-cyan-200 via-violet-300 to-slate-800" },
  { value: "midnight", label: "Midnight", swatch: "bg-gradient-to-br from-blue-400 via-indigo-500 to-fuchsia-600" },
  { value: "twilight", label: "Twilight", swatch: "bg-gradient-to-br from-violet-400 via-pink-400 to-amber-300" },
];

interface Props {
  /** When true, renders just the avatar trigger (no inline name) — for the bottom dock. */
  compact?: boolean;
}

export const AccountMenu = ({ compact = false }: Props) => {
  const { t, i18n } = useTranslation();
  const { user, profile, signOut } = useAuth();
  const { enabled: bgEnabled, setEnabled: setBgEnabled, palette, setPalette } = useAnimatedBackground();
  const { mode: themeMode, setMode: setThemeMode } = useTheme();
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const currentLang = (i18n.resolvedLanguage || i18n.language || "en").slice(0, 2);

  if (!user) return null;

  const display = profile?.display_name?.trim() || user.email || "Account";
  const email = user.email ?? "";
  const initial = (profile?.display_name?.[0] || user.email?.[0] || "?").toUpperCase();
  const avatar = profile?.avatar_url ?? undefined;
  const isPremium = !!(
    profile?.is_premium ||
    (profile?.premium_until && new Date(profile.premium_until).getTime() > Date.now())
  );

  const handleSignOut = async () => {
    try {
      await signOut();
      toast.success("Signed out");
      navigate("/", { replace: true });
    } catch {
      toast.error("Couldn't sign out");
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={compact ? "icon" : "sm"}
          aria-label="Account menu"
          className={
            compact
              ? "rounded-full h-8 w-8 p-0"
              : "h-8 px-2 gap-2 rounded-full text-muted-foreground hover:text-foreground"
          }
        >
          <span className="relative inline-flex">
            <Avatar className="h-6 w-6">
              {avatar ? <AvatarImage src={avatar} alt={display} /> : null}
              <AvatarFallback className="text-[10px] font-semibold">{initial}</AvatarFallback>
            </Avatar>
            {isPremium && (
              <span
                aria-label="Premium"
                className="absolute -bottom-0.5 -right-0.5 h-3 w-3 grid place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-background"
              >
                <Crown className="h-2 w-2" />
              </span>
            )}
          </span>
          {!compact && <span className="truncate max-w-[8rem] text-xs">{display}</span>}
          {!compact && isPremium && (
            <span className="ml-0.5 inline-flex items-center gap-0.5 rounded-full bg-primary/10 text-primary text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5">
              <Crown className="h-2.5 w-2.5" />
              Pro
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="text-sm font-medium truncate flex items-center gap-1.5">
            {display}
            {isPremium && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/10 text-primary text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5">
                <Crown className="h-2.5 w-2.5" />
                Premium
              </span>
            )}
          </span>
          {email && <span className="text-[11px] text-muted-foreground truncate font-normal">{email}</span>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate("/dashboard")} className="gap-2">
          <UserIcon className="h-3.5 w-3.5" /> Dashboard
        </DropdownMenuItem>
        {isMobile && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="gap-2">
                <Globe className="h-3.5 w-3.5" />
                <span className="flex-1">{t("common.language")}</span>
                <span className="text-[11px] text-muted-foreground uppercase">{currentLang}</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent className="w-44">
                  <DropdownMenuRadioGroup
                    value={currentLang}
                    onValueChange={(v) => void i18n.changeLanguage(v)}
                  >
                    {SUPPORTED_LANGS.map((l) => (
                      <DropdownMenuRadioItem key={l.code} value={l.code} className="gap-2">
                        <span aria-hidden className="text-base leading-none">{l.flag}</span>
                        {l.label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="gap-2">
                {themeMode === "dark" ? (
                  <Moon className="h-3.5 w-3.5" />
                ) : themeMode === "light" ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Monitor className="h-3.5 w-3.5" />
                )}
                <span className="flex-1">Appearance</span>
                <span className="text-[11px] text-muted-foreground capitalize">{themeMode}</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent className="w-40">
                  <DropdownMenuRadioGroup
                    value={themeMode}
                    onValueChange={(v) => setThemeMode(v as ThemeMode)}
                  >
                    <DropdownMenuRadioItem value="light" className="gap-2">
                      <Sun className="h-3.5 w-3.5" /> Light
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="dark" className="gap-2">
                      <Moon className="h-3.5 w-3.5" /> Dark
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="system" className="gap-2">
                      <Monitor className="h-3.5 w-3.5" /> System
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault();
            setBgEnabled(!bgEnabled);
          }}
          className="gap-2 justify-between"
        >
          <span className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5" /> Animated background
          </span>
          <Switch
            checked={bgEnabled}
            onCheckedChange={setBgEnabled}
            aria-label="Toggle animated background"
            onClick={(e) => e.stopPropagation()}
          />
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger
            disabled={!bgEnabled}
            className="gap-2 data-[disabled]:opacity-50"
          >
            <Palette className="h-3.5 w-3.5" />
            <span className="flex-1">Background palette</span>
            <span
              aria-hidden
              className={`h-3.5 w-3.5 rounded-full border border-border ${
                PALETTE_OPTIONS.find((p) => p.value === palette)?.swatch ?? ""
              }`}
            />
          </DropdownMenuSubTrigger>
          <DropdownMenuPortal>
            <DropdownMenuSubContent className="w-44 max-h-80 overflow-y-auto">
              <DropdownMenuRadioGroup
                value={palette}
                onValueChange={(v) => setPalette(v as BackgroundPalette)}
              >
                {PALETTE_OPTIONS.map((opt) => (
                  <DropdownMenuRadioItem key={opt.value} value={opt.value} className="gap-2">
                    <span
                      aria-hidden
                      className={`h-3.5 w-3.5 rounded-full border border-border ${opt.swatch}`}
                    />
                    {opt.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(e) => { e.preventDefault(); void handleSignOut(); }}
          className="gap-2 text-destructive focus:text-destructive"
        >
          <LogOut className="h-3.5 w-3.5" /> {t("common.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

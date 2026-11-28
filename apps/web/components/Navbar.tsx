"use client";

import Link from "next/link";
import { useAuth } from "../hooks/useAuth";
import { Award, BarChart3, Bell, Building2, ChevronDown, CreditCard, Flame, Gamepad2, Globe, GraduationCap, Languages, LogIn, LogOut, Menu, MessageSquare, Moon, Settings, Shield, Sparkles, Sun, Tag, Trophy, User, UserPlus, Users, X, Zap } from "lucide-react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useId, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import { useReward } from "../contexts/RewardContext";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "../src/i18n/useTranslation";
import { useLanguage, type Lang } from "../src/i18n/LanguageContext";
import { getRealtimeUrl, getGameUrl } from "@/config/env";
import { useGlobalNotifications } from "./notifications/GlobalNotificationsProvider";
import { useThemeAsset } from "../hooks/useThemeAsset";
import { ThemeImage, THEME_IMAGE_SPRITE_KEYFRAMES } from "./ThemeImage";
import { AppIcon } from "./AppIcon";
import { RainbowButton } from "@/shared/ui/rainbow-button";
import { BoostMultiplierChip } from "@/features/boosts/BoostBanner";
import { CurrencyIcon } from "@/shared/ui/currency-icon";
import { RarityText } from "@/shared/ui/rarity-text";
import { codeStudioLink } from "@/features/codestudio/use-codestudio-summary";
import { NavPreviewPanel, type NavPreviewKind } from "./navbar/NavPreview";

const INACTIVE_MS = 5 * 60 * 1000;
const PRESENCE_SESSION_KEY = "codebuddies:presence-session-id";

const LANGUAGES = [
  { code: "es", short: "ES", label: "Español" },
  { code: "en-us", short: "EN", label: "English" },
  { code: "de", short: "DE", label: "Deutsch" },
];

const mobilePanelVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04, delayChildren: 0.04 } },
};

const mobileItemVariants = {
  hidden: { opacity: 0, y: -8 },
  show: { opacity: 1, y: 0 },
};

type Translate = ReturnType<typeof useTranslation>;

export default function Navbar() {
  const realtimeUrl = getRealtimeUrl();
  const { theme, setTheme } = useTheme();
  const t = useTranslation();

  const [mounted, setMounted] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const [rewardVisible, setRewardVisible] = useState(false);

  const languageContext = useLanguage();
  const lang = languageContext?.lang ?? "es";

  const { user, isAuthenticated, logout, loading } = useAuth();
  const { unreadCount, resetUnread } = useGlobalNotifications();
  const logoAsset = useThemeAsset("LOGO");
  const pathname = usePathname();
  const { reward } = useReward();
  const menuRef = useRef<HTMLDivElement>(null);
  const langMenuRef = useRef<HTMLDivElement>(null);
  const presenceRef = useRef<EventSource | null>(null);
  const inactiveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const changeLanguage = (newLang: string) => {
    languageContext?.changeLanguage(newLang as Lang);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
      if (langMenuRef.current && !langMenuRef.current.contains(event.target as Node)) {
        setIsLangMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const mountTimer = window.setTimeout(() => setMounted(true), 0);
    return () => window.clearTimeout(mountTimer);
  }, []);

  // Collapse the pill shell once the page scrolls past the top.
  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close every open panel whenever the route changes.
  useEffect(() => {
    setIsMobileOpen(false);
    setIsUserMenuOpen(false);
    setIsLangMenuOpen(false);
  }, [pathname]);

  // Lock body scroll while the mobile menu is open.
  useEffect(() => {
    document.body.style.overflow = isMobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileOpen(false);
        setIsUserMenuOpen(false);
        setIsLangMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const getPresenceSessionId = useCallback(() => {
    let sessionId = sessionStorage.getItem(PRESENCE_SESSION_KEY);
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      sessionStorage.setItem(PRESENCE_SESSION_KEY, sessionId);
    }
    return sessionId;
  }, []);

  const markOffline = useCallback(() => {
    const token = localStorage.getItem("token");
    const sessionId = sessionStorage.getItem(PRESENCE_SESSION_KEY);
    presenceRef.current?.close();
    presenceRef.current = null;
    if (token && sessionId) {
      navigator.sendBeacon?.(
        `${realtimeUrl}/realtime/offline?token=${encodeURIComponent(token)}&sessionId=${encodeURIComponent(sessionId)}`,
      );
    }
  }, []);

  const connectPresence = useCallback(() => {
    if (!isAuthenticated || !user) return;
    const token = localStorage.getItem("token");
    if (!token || presenceRef.current) return;

    const sessionId = getPresenceSessionId();
    const source = new EventSource(
      `${realtimeUrl}/realtime/events?token=${encodeURIComponent(token)}&sessionId=${encodeURIComponent(sessionId)}`,
    );
    presenceRef.current = source;

    [
      "presence:update",
      "friendship:request",
      "friendship:accepted",
      "message:new",
      "message:seen",
      "message:delivered",
      "message:typing",
      "message:reaction",
      "conversation:deleted",
      "notification:new",
    ].forEach((eventName) => {
      source.addEventListener(eventName, (event) => {
        window.dispatchEvent(
          new CustomEvent(`codebuddies:${eventName}`, {
            detail: JSON.parse((event as MessageEvent).data),
          }),
        );
      });
    });
  }, [getPresenceSessionId, isAuthenticated, user]);

  // Se dispara con cada mousemove/tecla: basta con reprogramar el
  // temporizador de inactividad como mucho una vez cada 5 s.
  const lastActivityRef = useRef(0);
  const resetPresenceInactivity = useCallback(() => {
    const now = Date.now();
    if (presenceRef.current && now - lastActivityRef.current < 5000) return;
    lastActivityRef.current = now;
    connectPresence();
    if (inactiveTimerRef.current) clearTimeout(inactiveTimerRef.current);
    inactiveTimerRef.current = setTimeout(markOffline, INACTIVE_MS);
  }, [connectPresence, markOffline]);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      markOffline();
      return;
    }

    connectPresence();
    resetPresenceInactivity();
    const activityEvents = ["mousemove", "keydown", "click", "touchstart", "visibilitychange"];
    activityEvents.forEach((name) =>
      window.addEventListener(name, resetPresenceInactivity, { passive: true }),
    );
    window.addEventListener("beforeunload", markOffline);

    return () => {
      activityEvents.forEach((name) =>
        window.removeEventListener(name, resetPresenceInactivity),
      );
      window.removeEventListener("beforeunload", markOffline);
      if (inactiveTimerRef.current) clearTimeout(inactiveTimerRef.current);
    };
  }, [
    connectPresence,
    isAuthenticated,
    markOffline,
    resetPresenceInactivity,
    user,
  ]);

  useEffect(() => {
    if (reward) {
      const showTimer = window.setTimeout(() => setRewardVisible(true), 0);

      const timer = setTimeout(() => {
        setRewardVisible(false);
      }, 3500);

      return () => {
        window.clearTimeout(showTimer);
        clearTimeout(timer);
      };
    }
  }, [reward]);

  if (!mounted) return null;

  const displayName = user?.username || user?.email?.split("@")[0] || t("referrals.user");
  const isAdmin = user?.role === "ADMIN";
  const handleLogout = () => {
    markOffline();
    logout();
  };

  // El logo ya lleva al inicio: el navbar solo muestra lo que se usa.
  const primaryLinks = [
    { href: "/courses", preview: "courses" as NavPreviewKind, label: t("navbar.courses"), icon: <AppIcon slot="ICON_COURSES" size={16} fallback={<GraduationCap size={16} />} /> },
    { href: codeStudioLink("guide"), preview: "studio" as NavPreviewKind, label: t("navbar.codestudio"), icon: <Building2 size={16} /> },
    { href: "/pricing", label: t("navbar.pricing"), icon: <Tag size={16} /> },
    { href: "/rankings", label: t("navbar.rankings"), icon: <AppIcon slot="ICON_RANKINGS" size={16} fallback={<BarChart3 size={16} />} /> },
  ];

  const currentLang = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];

  // Anchos medidos para que todo quepa (logo + links + Jugar + idioma +
  // cuenta + tema). Por debajo de xl el logo va sin texto y los links más
  // juntos; la cápsula de nivel/XP/monedas solo aparece desde 1700 px, donde
  // hay lugar (si un nombre largo no cabe, se recorta el nombre). Antes el contenido pedía ~1260 px en un navbar de 1184 y el botón
  // de tema quedaba afuera del borde.
  const shapeClass = isScrolled
    ? "w-[95%] max-w-[74rem] 2xl:max-w-[82rem] rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.35)]"
    : isMobileOpen
      ? "w-full max-w-7xl 2xl:max-w-[84rem] rounded-t-[2.6rem] rounded-b-3xl shadow-[0_15px_40px_rgba(0,0,0,0.25)]"
      : "w-full max-w-7xl 2xl:max-w-[84rem] rounded-[2.6rem] shadow-[0_15px_40px_rgba(0,0,0,0.25)]";

  return (
    <div className="fixed top-0 left-0 right-0 z-[100] flex justify-center pt-6 px-4 pointer-events-none">
      <nav
        className={`
        pointer-events-auto relative flex flex-col transition-[width,border-radius,box-shadow,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]
        backdrop-blur-xl
        bg-[rgba(var(--card),0.65)]
        ring-1 ring-white/10
        ${shapeClass}
        `}
      >
        <div className={`flex justify-between items-center h-[72px] gap-3 ${isScrolled ? "px-5 sm:px-6" : "px-6 sm:px-10 lg:px-6 xl:px-8"}`}>
          <style>{THEME_IMAGE_SPRITE_KEYFRAMES}</style>
          <Link href="/" aria-label={t("navbar.home")} className="flex shrink-0 items-center gap-3 group">
            <div className="relative w-10 h-10 overflow-hidden">
              <ThemeImage
                asset={logoAsset}
                fallbackSrc="/robot-head.png"
                alt={t("navbar.home")}
                size={40}
                className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-110"
              />
            </div>

            <span className="text-xl font-bold tracking-tight text-[rgb(var(--text))] lg:hidden xl:inline">
              {t("navbar.brandCode")}
              <span className="cb-fx-text-electric">{t("navbar.brandBuddies")}</span>
            </span>
          </Link>

          <div className="hidden lg:flex items-center gap-1">
            <span data-tour="nav-links" className="flex items-center gap-1">
            {primaryLinks.map((link) =>
              "preview" in link && link.preview ? (
                <NavItemWithPreview
                  key={link.href}
                  href={link.href}
                  active={pathname === link.href}
                  preview={link.preview}
                  label={link.label}
                  pathname={pathname}
                />
              ) : (
                <NavLink key={link.href} href={link.href} active={pathname === link.href}>
                  {link.label}
                </NavLink>
              ),
            )}
            </span>

            <span data-tour="nav-play" className="ml-1 inline-flex">
            <RainbowButton
              href={getGameUrl()}
              text={t("navbar.playGame")}
              icon={<AppIcon slot="ICON_PLAY" size={16} fallback={<Gamepad2 size={16} className="text-[rgb(var(--text))]" />} />}
            />
            </span>

            <div className="w-[1px] h-6 bg-[rgb(var(--border))] mx-2" />

            <div className="relative" ref={langMenuRef}>
              <button
                onClick={() => setIsLangMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={isLangMenuOpen}
                aria-label={t("navbar.language")}
                className="flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold text-[rgb(var(--secondary-text))] hover:text-[rgb(var(--text))] hover:bg-[rgba(var(--background),0.6)] transition-colors"
              >
                <Globe size={15} />
                {currentLang.short}
                <ChevronDown
                  size={13}
                  className={`transition-transform duration-200 ${isLangMenuOpen ? "rotate-180" : ""}`}
                />
              </button>

              <AnimatePresence>
                {isLangMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute top-full right-0 mt-2 w-40 rounded-xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] shadow-[0_18px_60px_rgba(0,0,0,0.45)] py-1.5 z-50"
                  >
                    {LANGUAGES.map((l) => (
                      <button
                        key={l.code}
                        onClick={() => {
                          changeLanguage(l.code);
                          setIsLangMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-sm font-semibold transition-colors ${
                          lang === l.code
                            ? "text-[rgb(var(--primary))] bg-[rgb(var(--primary))]/10"
                            : "text-[rgb(var(--text))] hover:bg-[rgba(var(--background),0.6)]"
                        }`}
                      >
                        <span className="w-6 font-mono text-[11px] font-black opacity-70">{l.short}</span> {l.label}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {loading ? (
              <div className="flex items-center gap-3 animate-pulse ml-2">
                <div className="w-8 h-8 bg-gray-700 rounded-full" />
                <div className="w-24 h-4 bg-gray-700 rounded" />
              </div>
            ) : isAuthenticated && user ? (
              <div className="relative flex min-w-0 items-center gap-2 ml-1" ref={menuRef}>
                <StatsPill user={user} pulse={rewardVisible} />

                <button
                  onClick={() => setIsUserMenuOpen((open) => !open)}
                  aria-haspopup="menu"
                  aria-expanded={isUserMenuOpen}
                  className="flex min-w-0 items-center gap-2 px-4 py-2 bg-[rgb(var(--background)/0.7)] border border-[rgb(var(--border))] rounded-full hover:border-[rgb(var(--primary))] transition-colors"
                >
                  <AppIcon slot="ICON_PROFILE" size={14} fallback={<User size={14} className="text-[rgb(var(--primary))]" />} />

                  <RarityText
                    effect={user?.username ? user?.nameEffectId : null}
                    as="span"
                    className="text-xs font-bold uppercase truncate max-w-[100px]"
                  >
                    {displayName}
                  </RarityText>
                </button>

                <AnimatePresence>
                  {isUserMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.97 }}
                      transition={{ duration: 0.15 }}
                      className="absolute top-full right-0 mt-3 w-56 rounded-xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] shadow-[0_18px_60px_rgba(0,0,0,0.45)] py-2 z-50 before:absolute before:-top-2 before:right-8 before:h-3 before:w-3 before:rotate-45 before:border-l before:border-t before:border-[rgb(var(--border))] before:bg-[rgb(var(--card))]"
                    >
                      <AccountMenuContent
                        username={user.username}
                        isAdmin={isAdmin}
                        unreadCount={unreadCount}
                        resetUnread={resetUnread}
                        handleLogout={handleLogout}
                        t={t}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex items-center gap-2 ml-1">
                <Link
                  href="/login"
                  className="px-5 py-2 text-sm font-semibold hover:text-[rgb(var(--primary))]"
                >
                  {t("navbar.login")}
                </Link>

                <Link
                  href="/register"
                  className="px-6 py-2.5 bg-[rgb(var(--button))] text-[rgb(var(--button-text))] rounded-full text-sm font-bold shadow-lg"
                >
                  {t("navbar.register")}
                </Link>
              </div>
            )}

            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={t("navbar.theme")}
              className="ml-2 shrink-0 p-2.5 bg-[rgb(var(--background)/0.7)] border border-[rgb(var(--border))] rounded-full hover:border-[rgb(var(--primary))] transition-colors"
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>

          <button
            onClick={() => setIsMobileOpen((open) => !open)}
            aria-label={isMobileOpen ? t("navbar.closeMenu") : t("navbar.openMenu")}
            aria-expanded={isMobileOpen}
            className="lg:hidden p-2 text-[rgb(var(--text))]"
          >
            {isMobileOpen ? <X size={28} /> : <Menu size={28} />}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {isMobileOpen && (
            <motion.div
              key="mobile-panel"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="lg:hidden overflow-hidden"
            >
              <motion.div
                variants={mobilePanelVariants}
                initial="hidden"
                animate="show"
                className="flex flex-col gap-2 mx-2 mb-2 rounded-3xl bg-[rgb(var(--card)/0.97)] px-3 py-3 max-h-[75vh] overflow-y-auto"
              >
                {isAuthenticated && user && (
                  <motion.div variants={mobileItemVariants}>
                    <Link
                      href="/dashboard"
                      className="flex items-center gap-3 rounded-2xl bg-[rgba(var(--background),0.6)] p-3"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[rgb(var(--primary))]/15 text-[rgb(var(--primary))]">
                        <AppIcon slot="ICON_PROFILE" size={18} fallback={<User size={18} />} />
                      </span>
                      <span className="flex flex-col overflow-hidden">
                        <RarityText
                          effect={user?.username ? user?.nameEffectId : null}
                          as="span"
                          className="truncate text-sm font-bold"
                        >
                          {displayName}
                        </RarityText>
                        <span className="text-xs text-[rgb(var(--secondary-text))]">
                          {t("navbar.account")}
                        </span>
                      </span>
                    </Link>
                    <div className="mt-2">
                      <StatsPill user={user} pulse={rewardVisible} fullWidth />
                    </div>
                  </motion.div>
                )}

                <motion.div variants={mobileItemVariants}>
                  <RainbowButton
                    href={getGameUrl()}
                    text={t("navbar.playGame")}
                    icon={<AppIcon slot="ICON_PLAY" size={18} fallback={<Gamepad2 size={18} className="text-[rgb(var(--text))]" />} />}
                    className="w-full rounded-2xl py-3"
                  />
                </motion.div>

                <motion.div variants={mobileItemVariants} className="flex flex-col gap-1">
                  <DropdownSection title={t("navbar.navigation")} />
                  {primaryLinks.map((link) => (
                    <MobileNavLink key={link.href} href={link.href} icon={link.icon} active={pathname === link.href}>
                      {link.label}
                    </MobileNavLink>
                  ))}
                </motion.div>

                {isAuthenticated && user ? (
                  <motion.div
                    variants={mobileItemVariants}
                    className="flex flex-col gap-1 rounded-2xl bg-[rgba(var(--background),0.5)] py-1"
                  >
                    <AccountMenuContent
                      username={user.username}
                      isAdmin={isAdmin}
                      unreadCount={unreadCount}
                      resetUnread={resetUnread}
                      handleLogout={handleLogout}
                      t={t}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    variants={mobileItemVariants}
                    className="flex flex-col gap-2 rounded-2xl bg-[rgba(var(--background),0.6)] p-4"
                  >
                    <p className="text-sm font-semibold text-[rgb(var(--secondary-text))]">
                      {t("navbar.guestCta")}
                    </p>
                    <div className="flex gap-2">
                      <Link
                        href="/login"
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[rgb(var(--border))] px-4 py-2.5 text-sm font-bold text-[rgb(var(--text))]"
                      >
                        <LogIn size={14} /> {t("navbar.login")}
                      </Link>
                      <Link
                        href="/register"
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[rgb(var(--button))] px-4 py-2.5 text-sm font-bold text-[rgb(var(--button-text))]"
                      >
                        <UserPlus size={14} /> {t("navbar.register")}
                      </Link>
                    </div>
                  </motion.div>
                )}

                <motion.div
                  variants={mobileItemVariants}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[rgba(var(--background),0.5)] p-2"
                >
                  <div className="flex items-center gap-1 rounded-xl bg-[rgba(var(--card),0.8)] p-1">
                    {LANGUAGES.map((l) => (
                      <button
                        key={l.code}
                        onClick={() => changeLanguage(l.code)}
                        className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                          lang === l.code
                            ? "bg-[rgb(var(--primary))] text-white"
                            : "text-[rgb(var(--secondary-text))]"
                        }`}
                      >
                        <Languages size={13} /> {l.short}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                    className="flex items-center gap-2 rounded-xl bg-[rgba(var(--card),0.8)] px-3 py-2 text-xs font-bold text-[rgb(var(--text))]"
                  >
                    {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
                    {t("navbar.theme")}
                  </button>
                </motion.div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </nav>
    </div>
  );
}

// Total en vivo de nivel/XP/monedas/racha, siempre visible en el navbar
// (antes solo existía en /dashboard y /u/[username], lejos del momento en
// que se gana algo). `pulse` reacciona al mismo estado que ya usa el banner
// de recompensa para que el número "salte" cuando cambia.
function StatsPill({
  user,
  pulse,
  fullWidth,
}: {
  user: { level?: number; experience?: number; coins?: number; streak?: number };
  pulse: boolean;
  fullWidth?: boolean;
}) {
  return (
    <div
      data-tour={fullWidth ? undefined : "nav-stats"}
      className={`
        hidden min-[1700px]:flex shrink-0 items-center gap-2 px-3.5 py-2
        bg-[rgb(var(--background)/0.7)] border border-[rgb(var(--border))] rounded-full
        text-xs font-black transition-all duration-300
        ${fullWidth ? "!flex w-full justify-center" : ""}
        ${pulse ? "scale-110 ring-2 ring-yellow-400/70 shadow-[0_0_20px_rgba(250,204,21,0.4)]" : ""}
      `}
    >
      <span className="flex items-center gap-1 text-[rgb(var(--primary))]">
        <AppIcon slot="ACHIEVEMENT_ICON" size={13} fallback={<Trophy size={13} />} /> {user.level ?? 1}
      </span>
      <span className="w-px h-3 bg-[rgb(var(--border))]" />
      <span className="flex items-center gap-1 text-yellow-400">
        <AppIcon slot="ICON_XP" size={13} fallback={<Zap size={13} />} /> {(user.experience ?? 0).toLocaleString()}
      </span>
      <span className="w-px h-3 bg-[rgb(var(--border))]" />
      <span className="flex items-center gap-1">
        <CurrencyIcon currency="coins" size={13} />
        <RarityText effect="goldRank">{(user.coins ?? 0).toLocaleString()}</RarityText>
        <BoostMultiplierChip />
      </span>
      {(user.streak ?? 0) > 0 && (
        <>
          <span className="w-px h-3 bg-[rgb(var(--border))]" />
          <span className="flex items-center gap-1 text-orange-400">
            <AppIcon slot="ICON_STREAK" size={13} fallback={<Flame size={13} />} /> {user.streak}
          </span>
        </>
      )}
    </div>
  );
}

function AccountMenuContent({
  username,
  isAdmin,
  unreadCount,
  resetUnread,
  handleLogout,
  t,
}: {
  username: string;
  isAdmin: boolean;
  unreadCount: number;
  resetUnread: () => void;
  handleLogout: () => void;
  t: Translate;
}) {
  // Menú corto: pase de batalla, misiones, logros, insignias, recompensas y
  // referidos ya están en el botón de recompensas (RewardsHub) de cada página.
  return (
    <>
      <DropdownItem href="/dashboard" icon={<AppIcon slot="ICON_PROFILE" size={16} fallback={<User size={16} />} />} label={t("navbar.profile")} />
      <DropdownItem href={`/u/${username}`} icon={<AppIcon slot="ICON_PROFILE" size={16} fallback={<User size={16} />} />} label={t("navbar.publicProfile")} />
      <DropdownItem href="/certificates" icon={<AppIcon slot="ICON_BADGES" size={16} fallback={<Award size={16} />} />} label={t("navbar.certificates")} />
      <DropdownDivider />
      <DropdownItem
        href="/notifications"
        icon={<AppIcon slot="ICON_NOTIFICATIONS" size={16} fallback={<Bell size={16} />} />}
        label={t("navbar.notifications")}
        badge={unreadCount}
        onClick={resetUnread}
      />
      <DropdownItem href="/messages" icon={<AppIcon slot="ICON_MESSAGES" size={16} fallback={<MessageSquare size={16} />} />} label={t("navbar.messages")} />
      <DropdownItem href="/friends" icon={<AppIcon slot="ICON_FRIENDS" size={16} fallback={<Users size={16} />} />} label={t("navbar.friends")} />
      <DropdownDivider />
      <DropdownItem href="/settings" icon={<AppIcon slot="ICON_SETTINGS" size={16} fallback={<Settings size={16} />} />} label={t("navbar.settings")} />
      <DropdownItem href="/account/billing" icon={<CreditCard size={16} />} label={t("navbar.billing")} />
      {isAdmin && <DropdownItem href="/admin" icon={<Shield size={16} />} label={t("navbar.adminPanel")} />}
      <DropdownDivider />
      <button
        onClick={handleLogout}
        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-bold text-red-500 hover:bg-red-500/10 transition-colors"
      >
        <AppIcon slot="ICON_LOGOUT" size={16} fallback={<LogOut size={16} />} /> {t("navbar.logout")}
      </button>
    </>
  );
}

function DropdownItem({
  href,
  icon,
  label,
  badge,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  badge?: number;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-[rgb(var(--text))] hover:bg-[rgb(var(--primary))]/10 hover:text-[rgb(var(--primary))] transition-colors"
    >
      {icon} {label}
      {badge ? (
        <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[rgb(var(--primary))] px-1.5 text-xs font-bold text-white">
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </Link>
  );
}

function DropdownDivider() {
  return <div className="my-1 h-px bg-[rgb(var(--border))]" role="separator" />;
}

function DropdownSection({ title }: { title: string }) {
  return (
    <div className="px-4 pb-1 pt-2 text-[10px] font-black uppercase tracking-wide text-[rgb(var(--secondary-text))]">
      {title}
    </div>
  );
}

function NavLink({
  href,
  children,
  active,
  open = false,
  suffix,
  ...rest
}: {
  href: string;
  children: React.ReactNode;
  active: boolean;
  open?: boolean;
  suffix?: React.ReactNode;
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "children">) {
  // Hover como en red.org: una píldora clara y translúcida aparece suave
  // detrás del texto (fundido + leve escala), sin mover el link.
  return (
    <Link
      href={href}
      {...rest}
      className={`group relative isolate inline-flex items-center gap-1 px-2.5 xl:px-3 py-2 text-sm font-medium whitespace-nowrap rounded-full transition-colors duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--primary))] ${
        active
          ? "text-[rgb(var(--primary))]"
          : open
            ? "text-[rgb(var(--text))]"
            : "text-[rgb(var(--secondary-text))] hover:text-[rgb(var(--text))] focus-visible:text-[rgb(var(--text))]"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-0 -z-10 rounded-full transition-[opacity,transform,background-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          active
            ? "scale-100 bg-[rgb(var(--primary)/0.12)] opacity-100 group-hover:bg-[rgb(var(--primary)/0.18)]"
            : open
              ? "scale-100 bg-[rgb(var(--text)/0.1)] opacity-100"
              : "scale-90 bg-[rgb(var(--text)/0.1)] opacity-0 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
        }`}
      />
      {children}
      {suffix}
    </Link>
  );
}

// Link con vista previa al pasar el mouse (como los menús de red.org). Se
// abre con una pequeña demora para que no parpadee al cruzar el navbar, y se
// cierra un poco después de salir para poder llevar el mouse hasta el panel.
// También responde al teclado: se abre con el foco y se cierra con Escape.
function NavItemWithPreview({
  href,
  label,
  active,
  preview,
  pathname,
}: {
  href: string;
  label: string;
  active: boolean;
  preview: NavPreviewKind;
  pathname: string;
}) {
  // Guardar la ruta en la que se abrió: al navegar, el panel queda cerrado solo.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelId = useId();

  const schedule = (next: boolean, ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpenOn(next ? pathname : null), ms);
  };
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <div
      className="relative"
      onMouseEnter={() => schedule(true, 90)}
      onMouseLeave={() => schedule(false, 160)}
      onFocus={() => schedule(true, 0)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) schedule(false, 0);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") schedule(false, 0);
      }}
    >
      <NavLink
        href={href}
        active={active}
        open={open}
        aria-expanded={open}
        aria-controls={panelId}
        suffix={
          <ChevronDown
            size={13}
            aria-hidden="true"
            className={`opacity-70 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
        }
      >
        {label}
      </NavLink>
      <AnimatePresence>
        {open && (
          <div id={panelId} className="absolute left-1/2 top-full z-50 -translate-x-1/2 pt-3">
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="w-[34rem] rounded-2xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] p-2 shadow-[0_18px_60px_rgba(0,0,0,0.45)]"
            >
              <NavPreviewPanel kind={preview} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MobileNavLink({
  href,
  icon,
  children,
  active,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
        active
          ? "bg-[rgb(var(--primary))]/10 text-[rgb(var(--primary))]"
          : "text-[rgb(var(--text))] hover:bg-[rgba(var(--background),0.6)]"
      }`}
    >
      <span className={active ? "text-[rgb(var(--primary))]" : "text-[rgb(var(--secondary-text))]"}>{icon}</span>
      {children}
    </Link>
  );
}

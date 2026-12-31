"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { Ico, ICON_EXT } from "./ui";
import BrandLockup from "./BrandLockup";
import { BRAND } from "@/lib/brand";
import CommandPalette from "./CommandPalette";
import { useTheme } from "@/components/ThemeProvider";
import RegisterInterest, { openRegisterInterest } from "./RegisterInterest";

const openPalette = () => window.dispatchEvent(new Event("wl:palette"));

const NAV_LINKS = [
  { label: "Features", href: "#features", id: "features" },
  { label: "How It Works", href: "#how-it-works", id: "how-it-works" },
  { label: "Pricing", href: "/pricing", id: "pricing" },
  { label: "Integrations", href: "#integrations", id: "integrations" },
  { label: "Security", href: "#security", id: "security" },
  { label: "FAQ", href: "#faq", id: "faq" },
  { label: "Docs", href: "/docs", id: "docs", external: true },
];
const SPY_IDS = NAV_LINKS.filter((l) => !l.external).map((l) => l.id);

export default function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const { authState } = useAuth();
  const { toggle: toggleTheme } = useTheme();
  const authed = authState === "authenticated";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Scroll-spy: highlight the section that crosses the middle of the viewport.
  useEffect(() => {
    const els = SPY_IDS.map((id) => document.getElementById(id)).filter(
      Boolean,
    ) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id);
        });
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    const onTop = () => window.scrollY < 300 && setActive(null);
    window.addEventListener("scroll", onTop, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onTop);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const extra = (l: (typeof NAV_LINKS)[number]) =>
    l.external ? { target: "_blank", rel: "noopener noreferrer" } : {};

  return (
    <>
      <header
        className={`lp-nav${scrolled ? " scrolled" : ""}${open ? " open" : ""}`}
      >
        <nav aria-label="Primary" className="lp-nav-bar">
          <Link
            href="/"
            className="shrink-0 group"
            aria-label={`${BRAND.name} home`}
          >
            <BrandLockup size={34} priority />
          </Link>

          <div className="lp-nav-links">
            {NAV_LINKS.map((l) => (
              <a
                key={l.label}
                href={l.href}
                {...extra(l)}
                className="lp-nav-link"
                aria-current={active === l.id ? "true" : undefined}
              >
                {l.label}
                {l.external && <Ico d={ICON_EXT} sw={2} />}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2">
          <button
            type="button"
            className="lp-theme-toggle"
            onClick={toggleTheme}
            aria-label="Switch between light and dark theme"
          >
            <svg className="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
            </svg>
            <svg className="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" />
            </svg>
          </button>
          <div className="lp-nav-actions">
            {authed ? (
              <Link
                href="/app"
                className="landing-btn-primary"
                style={{ padding: "9px 20px", fontSize: 13 }}
              >
                Open App
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  target="_blank"
                  className="lp-nav-link"
                  style={{ fontWeight: 600 }}
                >
                  Log in
                </Link>
                <button
                  type="button"
                  onClick={openRegisterInterest}
                  className="landing-btn-primary"
                  aria-label="Register your interest"
                  style={{ padding: "9px 18px", fontSize: 13, whiteSpace: "nowrap" }}
                >
                  {/* The full label does not fit narrow desktop windows. */}
                  Register<span className="hidden min-[1040px]:contents">&nbsp;your interest</span>
                </button>
              </>
            )}
          </div>

          <button
            className="lp-burger"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              className="w-5 h-5"
            >
              <path
                d={open ? "M18 6 6 18M6 6l12 12" : "M4 7h16M4 12h16M4 17h16"}
              />
            </svg>
          </button>
          </div>
        </nav>

        {open && (
          <div id="mobile-menu" className="lp-sheet">
            {NAV_LINKS.map((l) => (
              <a
                key={l.label}
                href={l.href}
                {...extra(l)}
                onClick={() => setOpen(false)}
                className="lp-sheet-link"
                aria-current={active === l.id ? "true" : undefined}
              >
                {l.label}
                {l.external && (
                  <Ico d={ICON_EXT} sw={2} className="w-4 h-4 opacity-60" />
                )}
              </a>
            ))}
            <button
              type="button"
              className="lp-sheet-link"
              style={{ width: "100%", textAlign: "left" }}
              onClick={() => {
                setOpen(false);
                setTimeout(openPalette, 50);
              }}
            >
              Search the page
              <kbd
                className="lp-search"
                style={{
                  display: "inline-flex",
                  height: "auto",
                  padding: "3px 7px",
                }}
              >
                /
              </kbd>
            </button>
            <div className="h-px my-2 " style={{ background: "var(--lp-line)" }} />
            <div className="flex flex-col gap-2 p-1">
              {authed && (
                <Link href="/app" onClick={() => setOpen(false)} className="landing-btn-primary" style={{ padding: "13px 18px", fontSize: 14 }}>
                  Open App
                </Link>
              )}
              {!authed && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      openRegisterInterest();
                    }}
                    className="landing-btn-primary"
                    style={{ padding: "13px 18px", fontSize: 14 }}
                  >
                    Register your interest
                  </button>
                  <Link href="/login" onClick={() => setOpen(false)} className="lp-sheet-link" style={{ textAlign: "center" }}>
                    Log in
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>
      <CommandPalette />
      <RegisterInterest />
    </>
  );
}

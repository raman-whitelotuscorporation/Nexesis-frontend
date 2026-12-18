"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { Ico, ICON_EXT } from "./ui";
import BrandLockup from "./BrandLockup";
import { BRAND } from "@/lib/brand";
import CommandPalette from "./CommandPalette";

const openPalette = () => window.dispatchEvent(new Event("wl:palette"));

const NAV_LINKS = [
  { label: "Features", href: "#features", id: "features" },
  { label: "How It Works", href: "#how-it-works", id: "how-it-works" },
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
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  target="_blank"
                  className="landing-btn-primary"
                  style={{ padding: "9px 20px", fontSize: 13 }}
                >
                  Get Started
                </Link>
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
            <div className="h-px my-2 bg-white/10" />
            <div className="flex flex-col gap-2 p-1">
              <Link
                href={authed ? "/app" : "/signup"}
                onClick={() => setOpen(false)}
                className="landing-btn-primary"
                style={{ padding: "13px 18px", fontSize: 14 }}
              >
                {authed ? "Open App" : "Get Started Free"}
              </Link>
              {!authed && (
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="landing-btn-secondary"
                  style={{ padding: "13px 18px", fontSize: 14 }}
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        )}
      </header>
      <CommandPalette />
    </>
  );
}

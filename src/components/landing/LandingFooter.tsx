import Link from "next/link";
import { Ico, ICON_EXT, ICON_UP } from "./ui";
import BrandLockup from "./BrandLockup";
import { BRAND } from "@/lib/brand";

type NavLink = { label: string; href: string; external?: boolean; disabled?: boolean };
type NavCol = { heading: string; links: NavLink[] };

const COLS: NavCol[] = [
  {
    heading: "Product",
    links: [
      { label: "Features", href: "/#features" },
      { label: "How It Works", href: "/#how-it-works" },
      { label: "Integrations", href: "/#integrations" },
      { label: "Docs", href: "/docs", external: true },
    ],
  },
  {
    heading: "Account",
    links: [
      { label: "Sign In", href: "/login", external: true },
      { label: "Get Started", href: "/signup", external: true },
      { label: "Open App", href: "/app", external: true },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Privacy Policy", href: "#", disabled: true },
      { label: "Terms of Service", href: "#", disabled: true },
    ],
  },
];

export default function LandingFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        <div className="lp-footer-grid">
          <div className="lp-footer-brand">
            <Link href="/" className="inline-flex items-center mb-4 group" aria-label={`${BRAND.name} home`}>
              <BrandLockup size={38} />
            </Link>
            <p className="text-sm leading-relaxed max-w-xs" style={{ color: "rgba(255,255,255,.55)" }}>
              AI assistant for businesses. Ask questions across your company documents and connected tools in one conversational interface.
            </p>
          </div>

          {COLS.map((col) => (
            <nav key={col.heading} aria-label={col.heading}>
              <h4>{col.heading}</h4>
              <ul>
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.disabled ? (
                      <span aria-disabled="true" className="lp-fsoon">
                        {l.label} <small>Soon</small>
                      </span>
                    ) : (
                      <Link
                        href={l.href}
                        target={l.external ? "_blank" : undefined}
                        rel={l.external ? "noopener noreferrer" : undefined}
                        className="lp-flink"
                      >
                        {l.label}
                        {l.external && <Ico d={ICON_EXT} sw={2} />}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="lp-footer-bar">
          <p>
            © <span suppressHydrationWarning>{new Date().getFullYear()}</span> {BRAND.name}. All rights reserved.
          </p>
          <a href="#top" className="lp-totop">
            Back to top
            <Ico d={ICON_UP} sw={2} />
          </a>
        </div>
      </div>
      <div className="lp-wordmark" aria-hidden>{BRAND.name}</div>
    </footer>
  );
}

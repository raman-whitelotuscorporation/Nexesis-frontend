"use client";
import { useId, useRef, useState } from "react";
import { useReveal } from "@/hooks/useReveal";
import { Ico, ICON_EXT, SectionHead } from "./ui";
import { BRAND } from "@/lib/brand";

const FAQS = [
  {
    q: `What is ${BRAND.name}?`,
    a: "An enterprise intelligence platform designed to connect information, investigate complex questions and deliver evidence-backed insights.",
  },
  {
    q: "How is it different from conventional AI assistants?",
    a: "It is designed around cross-system investigation, contextual reasoning and evidence traceability.",
  },
  {
    q: "Is it designed for a specific industry?",
    a: "No. Its domain-independent architecture is designed to support diverse industries, functions and workflows.",
  },
  {
    q: "Can it investigate historical business issues?",
    a: "It is designed to analyze available historical information, reconstruct events and trace decisions.",
  },
  {
    q: "Can I verify the findings?",
    a: "Source references are provided where supported by integrations, allowing users to review original information.",
  },
  {
    q: `Which AI models does ${BRAND.name} use?`,
    a: "GPT-OSS 120B for planning, reasoning and tool calling; Qwen 3.5 9B for final response generation.",
  },
  {
    q: "How does it handle information access?",
    a: "The platform is designed to operate within authorized integration permissions and respect granted access.",
  },
];

export default function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);
  const ref = useRef<HTMLElement>(null);
  const uid = useId();
  useReveal(ref);
  return (
    <section id="faq" ref={ref} className="lp-sec">
      <div className="lp-wrap lp-faq">
        <div className="lp-faq-side">
          <SectionHead kicker="FAQ" lead="Straight answers about hosting, models, file types and setup.">
            <span className="block">Common questions</span>
            <span className="block landing-gradient-text lp-h2-line2">answered simply.</span>
          </SectionHead>
          <a href="/docs" target="_blank" rel="noopener noreferrer" className="lp-faq-link reveal-hidden reveal-d2">
            Read the docs
            <Ico d={ICON_EXT} sw={2} />
          </a>
        </div>
        <div className="lp-faq-list reveal-hidden reveal-d2">
          {FAQS.map((faq, i) => {
            const isOpen = open === i;
            return (
              <div key={faq.q} className="lp-glass lp-faq-item" data-open={isOpen}>
                <button
                  className="lp-faq-q"
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  aria-controls={`${uid}-a${i}`}
                  id={`${uid}-q${i}`}
                >
                  <span>{faq.q}</span>
                  <Ico d="M12 5v14M5 12h14" sw={2} />
                </button>
                <div className="lp-faq-a" id={`${uid}-a${i}`} role="region" aria-labelledby={`${uid}-q${i}`}>
                  <div>
                    <p>{faq.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

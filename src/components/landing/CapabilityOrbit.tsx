import type { CSSProperties } from "react";
import Image from "next/image";

interface CapabilityOrbitProps {
  active: number;
  onSelect: (index: number) => void;
}

const CAPABILITIES = ["Knowledge", "Integrations", "Tool selection", "Grounded answers", "Control", "Memory"];

export default function CapabilityOrbit({ active, onSelect }: CapabilityOrbitProps) {
  return (
    <div className="capability-orbit">
      <div className="capability-orbit__halo" aria-hidden="true" />
      <div className="capability-orbit__track capability-orbit__track--one" aria-hidden="true" />
      <div className="capability-orbit__track capability-orbit__track--two" aria-hidden="true" />
      <div className="capability-orbit__center" aria-hidden="true">
        <span className="capability-orbit__center-glow" />
        <Image
          src="/branding/ai-thinking-brain.webp"
          alt=""
          width={300}
          height={300}
          className="capability-orbit__brain"
          sizes="(max-width: 640px) 150px, 190px"
        />
        <span className="capability-orbit__center-label">THINKING CORE</span>
      </div>
      <div className="capability-orbit__nodes" role="group" aria-label="Explore capabilities">
        {CAPABILITIES.map((label, index) => {
          const angle = `${index * 60 - 90}deg`;
          const counterAngle = `${90 - index * 60}deg`;
          return (
            <button
              key={label}
              type="button"
              className={`capability-orbit__node${active === index ? " is-active" : ""}${active > index ? " is-complete" : ""}`}
              style={{ "--node-angle": angle, "--node-counter-angle": counterAngle } as CSSProperties}
              aria-label={`Show ${label}`}
              aria-pressed={active === index}
              onClick={() => onSelect(index)}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>
            </button>
          );
        })}
      </div>
      <p className="capability-orbit__caption">{active >= 0 ? CAPABILITIES[active] : "Connected intelligence"}</p>
    </div>
  );
}

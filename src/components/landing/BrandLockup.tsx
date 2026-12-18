import Image from "next/image";
import { BRAND } from "@/lib/brand";

interface BrandLockupProps {
  size?: number;
  showName?: boolean;
  className?: string;
  priority?: boolean;
}

/** Shared logo/name lockup used by every landing-page brand placement. */
export default function BrandLockup({
  size = 36,
  showName = true,
  className = "",
  priority = false,
}: BrandLockupProps) {
  return (
    <span className={`brand-lockup ${className}`.trim()}>
      <span className="brand-lockup__image" style={{ width: size, height: size }}>
        <Image
          src={BRAND.logo}
          alt={showName ? "" : `${BRAND.name} logo`}
          width={size}
          height={size}
          priority={priority}
          sizes={`${size}px`}
          className="brand-lockup__asset"
        />
      </span>
      {showName && <span className="brand-lockup__name">{BRAND.name}</span>}
    </span>
  );
}

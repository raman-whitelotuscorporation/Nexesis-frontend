import LandingFx from "@/components/landing/LandingFx";
import LandingNav from "@/components/landing/LandingNav";
import HeroSection from "@/components/landing/HeroSection";
import BusinessIntelligenceSection from "@/components/landing/BusinessIntelligenceSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import ContextGraph from "@/components/landing/ContextGraph";
import DemoSection from "@/components/landing/DemoSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import IntegrationsSection from "@/components/landing/IntegrationsSection";
import SecuritySection from "@/components/landing/SecuritySection";
import FaqSection from "@/components/landing/FaqSection";
import CtaSection from "@/components/landing/CtaSection";
import LandingFooter from "@/components/landing/LandingFooter";
import { BRAND } from "@/lib/brand";

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: BRAND.name,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Self-hosted (Docker Compose)",
  description: BRAND.description,
};

export default function LandingPage() {
  return (
    <div className="landing" id="top">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <LandingFx />
      <LandingNav />
      <main>
        <HeroSection />
        <DemoSection />
        <BusinessIntelligenceSection />
        <HowItWorksSection />
        <FeaturesSection />
        <ContextGraph />
        <IntegrationsSection />
        <SecuritySection />
        <FaqSection />
        <CtaSection />
      </main>
      <LandingFooter />
    </div>
  );
}

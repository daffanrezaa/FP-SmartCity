import { NodeViewer } from "@/components/node-viewer/NodeViewer";
import { FloatingNav } from "./_landing/FloatingNav";
import { HeroShowcase } from "./_landing/HeroShowcase";
import { InteractiveFeatures } from "./_landing/InteractiveFeatures";
import { PublicMonitorSection } from "./_landing/PublicMonitorSection";
import { RevealSection } from "./_landing/RevealSection";

export default function Home() {
  return (
    <div
      className="min-h-screen text-n-900"
      style={{
        backgroundColor: "#eaf6ff",
        backgroundImage:
          "radial-gradient(60% 42% at 10% 6%, rgb(56 189 248 / 0.34), transparent 65%), radial-gradient(50% 40% at 90% 8%, rgb(250 204 21 / 0.36), transparent 64%), radial-gradient(50% 38% at 85% 90%, rgb(14 165 233 / 0.2), transparent 68%), linear-gradient(160deg, #dff2fe 0%, #f4faff 48%, #fef9c3 100%)",
      }}
    >
      <FloatingNav />

      <main>
        <HeroShowcase />

        <PublicMonitorSection />

        <InteractiveFeatures />

        <RevealSection
          id="bedah"
          ariaLabelledBy="bedah-heading"
          className="mx-auto max-w-[1680px] scroll-mt-20 px-4 py-10 sm:px-6 sm:py-12 lg:px-10"
        >
          <h2
            id="bedah-heading"
            className="font-heading text-[24px] leading-8 font-bold tracking-[-0.02em] text-n-900 sm:text-[32px] sm:leading-9"
          >
            Bedah Prototipe
          </h2>

          <div className="mt-4" role="region" aria-label="Bedah 3D komponen node pantau rob">
            <NodeViewer />
          </div>
        </RevealSection>

        <footer className="mx-auto max-w-[1680px] px-4 py-10 text-caption text-n-500 sm:px-6 lg:px-10">
          Prototipe frontend Pantau Pesisir Kota Semarang. Data sensor dibangkitkan simulator di peramban dan spesifikasi perangkat merupakan target rancangan.
        </footer>
      </main>
    </div>
  );
}

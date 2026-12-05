import { Hero } from '../components/Hero';
import { DeviceShowcase } from '../components/DeviceShowcase';
import { TechSection } from '../components/tech/TechSection';
import { AboutSection } from '../components/about/AboutSection';
import { Footer } from '../components/Footer';

export function HomePage() {
  return (
    <div className="relative overflow-x-hidden font-body text-text">
      <div className="r4-stage-bg" aria-hidden="true" />
      {/* Sin z-index propio a propósito: así la pantalla completa del
          dispositivo (fixed, z 999-1001) queda por encima del nav (z-50). */}
      <div className="relative">
        <Hero />
        <DeviceShowcase />
        <TechSection />
        <AboutSection />
        <Footer />
      </div>
    </div>
  );
}

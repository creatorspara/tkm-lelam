import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { BrandKitShowcase } from '@/components/brand/BrandKitShowcase';

export default function BrandPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0F]">
      <SiteHeaderServer />
      <main id="main-content" className="flex-1">
        <BrandKitShowcase />
      </main>
      <SiteFooter />
    </div>
  );
}

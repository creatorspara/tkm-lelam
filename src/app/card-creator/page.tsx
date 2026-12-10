import { SiteHeaderServer } from '@/components/layout/SiteHeaderServer';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { CardCreatorStudio } from '@/components/cards/CardCreatorStudio';

export const metadata = {
  title: 'Card Creator Studio',
  description:
    'Design custom TKM LELAM football auction cards with interactive photo positioning, stadium presets, chamfered frames, and 768×1086 PNG download.',
};

export default function CardCreatorPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeaderServer />
      <main id="main-content" className="flex-1">
        <CardCreatorStudio />
      </main>
      <SiteFooter />
    </div>
  );
}

import Link from 'next/link';
import { TkmLelamLogo } from '@/components/brand/TkmLelamLogo';
import { EquipoKromiumLogo } from '@/components/brand/EquipoKromiumLogo';
import { PRODUCT_BRAND } from '@/brand/tokens';

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-[#292936] bg-[#0A0A0F]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Product Identity Column */}
          <div className="md:col-span-5 space-y-4">
            <TkmLelamLogo variant="primary" size="md" showTagline />
            <p className="max-w-sm text-xs leading-relaxed text-[#9292A3]">
              Centralized football auction and multi-tournament management platform built for{' '}
              {PRODUCT_BRAND.institution}. {PRODUCT_BRAND.tagline}
            </p>
            <p className="font-malayalam text-sm font-semibold text-[#D1C4FF]">
              {PRODUCT_BRAND.malayalamExpression}
            </p>
          </div>

          {/* Navigation Links */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D1C4FF]">
              Platform
            </h4>
            <ul className="space-y-2 text-xs text-[#9292A3]">
              <li>
                <Link href="/tournaments" className="hover:text-[#F5F5F7] transition-colors">
                  Published Tournaments
                </Link>
              </li>
              <li>
                <Link href="/join" className="hover:text-[#F5F5F7] transition-colors">
                  Claim Team via Code
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-[#F5F5F7] transition-colors">
                  Workspace Portal
                </Link>
              </li>
              <li>
                <Link href="/brand" className="hover:text-[#F5F5F7] transition-colors">
                  TKM LELAM Brand Kit
                </Link>
              </li>
            </ul>
          </div>

          {/* Developer Identity Column (Equipo Kromium) */}
          <div className="md:col-span-4 rounded-xl border border-[#292936] bg-[#12121A] p-5 space-y-3">
            <span className="inline-block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A78BFA]">
              {PRODUCT_BRAND.developerCredit}
            </span>
            <div>
              <EquipoKromiumLogo variant="horizontal" size="md" showTagline />
            </div>
            <p className="text-xs leading-relaxed text-[#9292A3]">
              Engineered and maintained by Equipo Kromium — student-led open software builders.
            </p>
            <Link
              href="/about"
              className="inline-block text-xs font-medium text-[#D1C4FF] hover:text-[#F5F5F7] underline underline-offset-4"
            >
              About Equipo Kromium &amp; Architecture →
            </Link>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#292936]/70 pt-6 text-[11px] text-[#6B6B7D] sm:flex-row sm:items-center">
          <p>
            © 2026 TKM LELAM (<span className="font-malayalam">TKM ലേലം</span>).{' '}
            {PRODUCT_BRAND.developerCredit}
          </p>
          <p className="tracking-wide uppercase">
            {PRODUCT_BRAND.tagline}
          </p>
        </div>
      </div>
    </footer>
  );
}

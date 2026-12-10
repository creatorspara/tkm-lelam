import type { Metadata } from 'next';
import { Sora, Noto_Sans_Malayalam, JetBrains_Mono, Black_Ops_One } from 'next/font/google';
import { MotionConfig } from 'motion/react';
import { ToastProvider } from '@/components/ui/Toast';
import { PRODUCT_BRAND } from '@/brand/tokens';
import './globals.css';

const sora = Sora({
  variable: '--font-sora',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

const notoMalayalam = Noto_Sans_Malayalam({
  variable: '--font-malayalam',
  subsets: ['malayalam'],
  weight: ['500', '600', '700'],
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-jetbrains-mono',
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  display: 'swap',
});

const blackOpsOne = Black_Ops_One({
  variable: '--font-stencil',
  subsets: ['latin'],
  weight: ['400'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: `${PRODUCT_BRAND.name} (${PRODUCT_BRAND.malayalamName}) — ${PRODUCT_BRAND.subtitle}`,
    template: `%s | ${PRODUCT_BRAND.name}`,
  },
  description: `${PRODUCT_BRAND.tagline} Centralized real-time football auction and tournament management platform for ${PRODUCT_BRAND.institution}. ${PRODUCT_BRAND.developerCredit}`,
  applicationName: PRODUCT_BRAND.name,
  icons: {
    icon: '/icon.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${sora.variable} ${notoMalayalam.variable} ${jetbrainsMono.variable} ${blackOpsOne.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#0A0A0F] text-[#F5F5F7]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-[#6C4DFF] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#F5F5F7]"
        >
          Skip to main content
        </a>
        <MotionConfig reducedMotion="user">
          <ToastProvider>{children}</ToastProvider>
        </MotionConfig>
      </body>
    </html>
  );
}

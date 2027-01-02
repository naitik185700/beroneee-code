import type { Metadata } from 'next';
import { Cormorant_Garamond, Inter } from 'next/font/google';
import { CartProvider } from '@/components/shared/CartProvider';
import { SilverLogoIntro } from '@/components/storefront/SilverLogoIntro';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3002'),
  title: {
    default: 'BERONEE — Every Discovery Begins with the Unknown.',
    template: '%s | BERONEE',
  },
  description:
    'BERONEE is a handcrafted, limited-edition luxury clothing house where every collection unfolds as an original story world. Made once. Remembered forever.',
  openGraph: {
    type: 'website',
    siteName: 'BERONEE',
    title: 'BERONEE — Every Discovery Begins with the Unknown.',
    description:
      'Handcrafted, limited-edition luxury fashion house combining editorial storytelling, heritage-inspired worlds, and permanent archival editions.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${cormorant.variable}`}>
      <body className="min-h-screen bg-[#0c0c0c] text-[#F1EBDD] antialiased">
        <SilverLogoIntro />
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}

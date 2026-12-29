import './globals.css';
import SmoothScroll from '@/components/SmoothScroll';

export const metadata = {
  metadataBase: new URL(process.env.SITE_URL || 'http://localhost:3000'),
  title: 'Sound Masters Events | DJ, sunet și lumini în Timișoara',
  alternates: { canonical: '/' },
  description: 'DJ, sonorizare și lumini de scenă pentru baluri, nunți, petreceri și evenimente corporate în Timișoara. Vezi ce DJ e liber la data ta.',
  openGraph: {
    title: 'Sound Masters Events',
    description: 'DJ, sunet și lumini pentru evenimente în Timișoara.',
    images: ['/posters/intro.jpg'],
    locale: 'ro_RO',
    type: 'website',
  },
};

export const viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover', // ca meniul de jos să știe cât loc ocupă bara iPhone-ului
};

const FONTS = ['instrument-sans-latin', 'instrument-sans-latin-ext', 'big-shoulders-latin', 'big-shoulders-latin-ext'];

export default function RootLayout({ children }) {
  return (
    <html lang="ro">
      <head>
        {FONTS.map((f) => (
          <link key={f} rel="preload" href={`/fonts/${f}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
      </head>
      <body>
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}

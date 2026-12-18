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
};

export default function RootLayout({ children }) {
  return (
    <html lang="ro">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@800;900&display=swap" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&display=swap" />
      </head>
      <body>
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}

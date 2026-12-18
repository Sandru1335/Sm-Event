// /robots.txt: motoarele de căutare văd site-ul public, nu și zonele interne sau linkurile trimise clienților.
import { siteUrl } from '@/lib/mail';

export default function robots() {
  const base = siteUrl();
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/echipa', '/boss', '/admin', '/api/', '/oferta/', '/chestionar/', '/client/'] }],
    ...(base ? { sitemap: `${base}/sitemap.xml`, host: base } : {}),
  };
}

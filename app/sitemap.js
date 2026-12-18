// /sitemap.xml: prima pagină și confidențialitatea. Zonele echipei, boss-ului și linkurile clienților nu apar.
import { getMembers } from '@/lib/store';
import { siteUrl } from '@/lib/mail';

export const dynamic = 'force-dynamic';

export default async function sitemap() {
  const base = siteUrl() || 'http://localhost:3000';
  const members = (await getMembers()).filter((m) => m.visible);
  const latest = members.reduce((a, m) => (m.updatedAt > a ? m.updatedAt : a), '');
  return [
    { url: `${base}/`, lastModified: latest || undefined, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/confidentialitate`, changeFrequency: 'yearly', priority: 0.2 },
  ];
}

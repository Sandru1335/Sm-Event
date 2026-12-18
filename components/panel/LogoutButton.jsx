'use client';

import { useRouter } from 'next/navigation';

export default function LogoutButton({ to = '/echipa/intra' }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="adm-link"
      onClick={async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        router.replace(to);
        router.refresh();
      }}
    >
      Ieși
    </button>
  );
}

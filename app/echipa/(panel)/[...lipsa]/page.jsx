import { notFound } from 'next/navigation';

// O adresă greșită din panou rămâne în panou, cu meniul la îndemână.
export default function Missing() {
  notFound();
}

import { redirect } from 'next/navigation';

export default async function LegacyMemberLoginRedirect({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await searchParams;
  const nextParam = sp.next ? `?next=${encodeURIComponent(sp.next)}` : '';
  redirect(`/auth${nextParam}`);
}

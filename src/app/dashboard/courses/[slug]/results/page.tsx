'use client';

import { redirect, useParams } from 'next/navigation';

export default function LegacyCourseResultsPage() {
  const { slug } = useParams<{ slug: string }>();
  redirect(`/dashboard/grades/${encodeURIComponent(slug)}`);
}

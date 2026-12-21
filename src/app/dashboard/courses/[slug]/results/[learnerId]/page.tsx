'use client';

import { redirect, useParams } from 'next/navigation';

export default function LegacyCourseLearnerResultPage() {
  const { slug, learnerId } = useParams<{ slug: string; learnerId: string }>();
  redirect(`/dashboard/grades/${encodeURIComponent(slug)}/${encodeURIComponent(learnerId)}`);
}

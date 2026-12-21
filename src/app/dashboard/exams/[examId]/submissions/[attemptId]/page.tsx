'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

/** Deep links open the split submissions workspace with the attempt selected. */
export default function ExamSubmissionDeepLinkPage() {
  const params = useParams<{ examId: string; attemptId: string }>();
  const router = useRouter();

  useEffect(() => {
    router.replace(
      `/dashboard/exams/${params.examId}/submissions?attempt=${encodeURIComponent(params.attemptId)}`,
    );
  }, [params.attemptId, params.examId, router]);

  return null;
}
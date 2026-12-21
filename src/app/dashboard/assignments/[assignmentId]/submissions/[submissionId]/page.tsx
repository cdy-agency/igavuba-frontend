'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

/** Deep links open the split submissions workspace with the submission selected. */
export default function AssignmentSubmissionDeepLinkPage() {
  const params = useParams<{ assignmentId: string; submissionId: string }>();
  const router = useRouter();

  useEffect(() => {
    router.replace(
      `/dashboard/assignments/${params.assignmentId}/submissions?submission=${encodeURIComponent(params.submissionId)}`,
    );
  }, [params.assignmentId, params.submissionId, router]);

  return null;
}
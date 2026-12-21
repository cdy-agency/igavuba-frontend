'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { getAssignment, getAssignmentSubmission } from '@/api/assignment.api';
import { getExam } from '@/api/exam.api';
import { getApiErrorMessage } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

interface CourseAssessmentRedirectProps {
  courseSlug: string;
  assessmentId: string;
}

function isNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const status = (error as { response?: { status?: number } }).response?.status;
  return status === 404;
}

export function CourseAssessmentRedirect({
  courseSlug,
  assessmentId,
}: CourseAssessmentRedirectProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const childId = searchParams.get('submission') ?? searchParams.get('attempt');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        await getAssignment(assessmentId);
        if (cancelled) return;
        const base = `/dashboard/assignments/${assessmentId}/submissions`;
        router.replace(childId ? `${base}/${childId}` : base);
        return;
      } catch (error) {
        if (!isNotFoundError(error)) {
          if (!cancelled) {
            setErrorMessage(getApiErrorMessage(error, 'Unable to open this assignment.'));
          }
          return;
        }
      }

      try {
        await getExam(assessmentId);
        if (cancelled) return;
        const base = `/dashboard/exams/${assessmentId}/submissions`;
        router.replace(childId ? `${base}/${childId}` : base);
        return;
      } catch (error) {
        if (!isNotFoundError(error)) {
          if (!cancelled) {
            setErrorMessage(getApiErrorMessage(error, 'Unable to open this assessment.'));
          }
          return;
        }
      }

      try {
        const submissionResponse = await getAssignmentSubmission(assessmentId);
        const assignmentId = submissionResponse.data.assignment.id;
        if (cancelled) return;
        router.replace(
          `/dashboard/assignments/${assignmentId}/submissions/${submissionResponse.data.submission.id}`,
        );
        return;
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(
            isNotFoundError(error)
              ? 'This assessment could not be found. It may have been removed or you may not have access.'
              : getApiErrorMessage(error, 'Unable to open this assessment.'),
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [assessmentId, childId, router]);

  if (errorMessage) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="max-w-md text-sm text-muted-foreground">{errorMessage}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" variant="outline" size="sm" asChild>
            <Link href={`/dashboard/courses/${courseSlug}`}>Back to course</Link>
          </Button>
          <Button type="button" size="sm" asChild>
            <Link href="/dashboard/assessments?tab=assignments">All assignments</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">Opening submissions…</p>
    </div>
  );
}
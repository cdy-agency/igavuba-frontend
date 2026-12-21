'use client';

import { useEffect, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  useAssignmentSubmissions,
  usePublishAllAssignmentResults,
} from '@/hooks/use-assignment-submission';
import type { LecturerAssignmentSubmission } from '@/types/assignment-submission.types';
import { buildAssessmentsPath } from '@/lib/course-builder-navigation';
import { AssignmentSubmissionStatus } from '@/types/assignment.types';
import {
  AssessmentGradingWorkspace,
  GradingWorkspaceBreadcrumbs,
  type GradingWorkspaceLearnerRow,
} from '@/components/dashboard/assessments/assessment-grading-workspace';
import { AssignmentSubmissionReview } from '@/components/dashboard/assignments/assignment-submission-review';

function mapAssignmentRow(submission: LecturerAssignmentSubmission): GradingWorkspaceLearnerRow {
  const needsGrading =
    submission.status === AssignmentSubmissionStatus.SUBMITTED ||
    (submission.status === AssignmentSubmissionStatus.GRADED &&
      submission.publishedAt == null);
  return {
    id: submission.id,
    name: submission.learner.name ?? submission.learner.email,
    email: submission.learner.email,
    submittedAt: submission.submittedAt,
    scorePercent:
      submission.score !== null && submission.score !== undefined
        ? submission.score
        : null,
    passed: submission.passed,
    statusLabel:
      submission.status === AssignmentSubmissionStatus.PUBLISHED
        ? 'Published'
        : submission.status === AssignmentSubmissionStatus.GRADED
          ? 'Graded'
          : submission.status === AssignmentSubmissionStatus.SUBMITTED
            ? 'Submitted'
            : submission.status,
    ungradedCount: submission.status === AssignmentSubmissionStatus.SUBMITTED ? 1 : 0,
    needsGrading,
    isPublished: submission.status === AssignmentSubmissionStatus.PUBLISHED,
    gradingMode: 'manual',
  };
}

export function AssignmentSubmissionsList({
  assignmentId,
  initialSubmissionId,
}: {
  assignmentId: string;
  initialSubmissionId?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data, isPending } = useAssignmentSubmissions(assignmentId, Boolean(assignmentId));
  const publishAll = usePublishAllAssignmentResults(assignmentId);

  const submissions = data?.submissions ?? [];
  const rows = useMemo(() => submissions.map(mapAssignmentRow), [submissions]);
  const gradedCount = submissions.filter(
    (entry: LecturerAssignmentSubmission) => entry.status === AssignmentSubmissionStatus.GRADED,
  ).length;

  const selectedId =
    searchParams.get('submission') ?? initialSubmissionId ?? (rows[0]?.id ?? null);

  const selectSubmission = (id: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set('submission', id);
    router.replace(`${pathname}?${next.toString()}`);
  };

  useEffect(() => {
    if (!submissions.length || searchParams.get('submission') || initialSubmissionId) return;
    selectSubmission(submissions[0]!.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed first selection once
  }, [submissions.length]);

  if (isPending) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <AssessmentGradingWorkspace
      title={data?.assignment.title ?? 'Assignment submissions'}
      breadcrumbs={
        <GradingWorkspaceBreadcrumbs
          items={[
            { label: 'Assessments', href: buildAssessmentsPath('assignments') },
            { label: 'Assignments', href: buildAssessmentsPath('assignments') },
            { label: 'Submissions' },
          ]}
        />
      }
      rows={rows}
      selectedId={selectedId}
      onSelectId={selectSubmission}
      publishAction={
        gradedCount > 0 ? (
          <Button type="button" onClick={() => publishAll.mutate()} disabled={publishAll.isPending}>
            {publishAll.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            Publish all graded ({gradedCount})
          </Button>
        ) : null
      }
      detail={
        selectedId ? (
          <AssignmentSubmissionReview
            assignmentId={assignmentId}
            submissionId={selectedId}
            embedded
            highlightUngraded
          />
        ) : null
      }
    />
  );
}
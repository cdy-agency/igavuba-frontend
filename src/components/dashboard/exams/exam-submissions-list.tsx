'use client';

import { useEffect, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  useExamSubmissions,
  usePublishAllExamResults,
  useExamDetail,
} from '@/hooks/use-exam';
import { buildAssessmentsPath } from '@/lib/course-builder-navigation';
import type { ExamSubmissionListItem } from '@/types/exam.types';
import {
  AssessmentGradingWorkspace,
  GradingWorkspaceBreadcrumbs,
  type GradingWorkspaceLearnerRow,
} from '@/components/dashboard/assessments/assessment-grading-workspace';
import { ExamSubmissionReview } from '@/components/dashboard/exams/exam-submission-review';

function mapExamRow(submission: ExamSubmissionListItem): GradingWorkspaceLearnerRow {
  const needsManual =
    submission.status === 'PENDING_MANUAL_REVIEW' ||
    (submission.essayQuestions > 0 && submission.status !== 'PUBLISHED' && submission.status !== 'GRADED');
  return {
    id: submission.id,
    name: submission.student.name ?? submission.student.email,
    email: submission.student.email,
    submittedAt: submission.submittedAt,
    scorePercent: submission.percentage,
    passed: submission.passed,
    statusLabel: submission.status.replaceAll('_', ' '),
    ungradedCount: needsManual ? Math.max(submission.essayQuestions, 1) : 0,
    needsGrading: needsManual,
    isPublished: submission.status === 'PUBLISHED',
    gradingMode: submission.essayQuestions > 0 ? 'mixed' : 'auto',
  };
}

export function ExamSubmissionsList({
  examId,
  initialAttemptId,
}: {
  examId: string;
  initialAttemptId?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: exam } = useExamDetail(examId);
  const { data: submissions = [], isPending } = useExamSubmissions(examId);
  const publishAll = usePublishAllExamResults(examId);

  const rows = useMemo(() => submissions.map(mapExamRow), [submissions]);

  const selectedId =
    searchParams.get('attempt') ?? initialAttemptId ?? (rows[0]?.id ?? null);

  const selectAttempt = (id: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set('attempt', id);
    router.replace(`${pathname}?${next.toString()}`);
  };

  useEffect(() => {
    if (!submissions.length || searchParams.get('attempt') || initialAttemptId) return;
    selectAttempt(submissions[0]!.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed first selection once
  }, [submissions.length]);

  return (
    <AssessmentGradingWorkspace
      title={exam?.assessment.title ?? 'Exam submissions'}
      breadcrumbs={
        <GradingWorkspaceBreadcrumbs
          items={[
            { label: 'Assessments', href: buildAssessmentsPath('exams') },
            { label: 'Exams', href: buildAssessmentsPath('exams') },
            { label: 'Submissions' },
          ]}
        />
      }
      rows={rows}
      selectedId={selectedId}
      onSelectId={selectAttempt}
      isLoading={isPending}
      publishAction={
        <Button
          type="button"
          onClick={() => publishAll.mutate()}
          disabled={publishAll.isPending || submissions.length === 0}
        >
          Publish all results ({submissions.length})
        </Button>
      }
      detail={
        selectedId ? (
          <ExamSubmissionReview examId={examId} attemptId={selectedId} embedded highlightUngraded />
        ) : null
      }
    />
  );
}
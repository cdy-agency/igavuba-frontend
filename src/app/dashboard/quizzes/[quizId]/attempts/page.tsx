'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { RoleGuard } from '@/guards/role-guard';
import { UserRole } from '@/types/enum';
import { QuizAttemptsList } from '@/components/dashboard/quizzes/quiz-attempts-list';

const QUIZ_MANAGER_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.INSTITUTION_ADMIN,
  UserRole.LECTURER,
];

function QuizAttemptsPageContent() {
  const params = useParams<{ quizId: string }>();
  return <QuizAttemptsList quizId={params.quizId} />;
}

export default function QuizAttemptsPage() {
  return (
    <RoleGuard allowedRoles={QUIZ_MANAGER_ROLES}>
      <Suspense
        fallback={
          <div className="flex min-h-[240px] items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        }
      >
        <QuizAttemptsPageContent />
      </Suspense>
    </RoleGuard>
  );
}
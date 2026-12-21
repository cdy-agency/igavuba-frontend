'use client';

import { useParams } from 'next/navigation';
import { RoleGuard } from '@/guards/role-guard';
import { UserRole } from '@/types/enum';
import { CourseLearnerResultPage } from '@/components/dashboard/course-results/course-learner-result-page';

export default function GradebookLearnerPage() {
  const { slug, learnerId } = useParams<{ slug: string; learnerId: string }>();
  return <RoleGuard allowedRoles={[UserRole.INSTITUTION_ADMIN, UserRole.LECTURER]}><CourseLearnerResultPage courseSlug={slug} learnerId={learnerId} /></RoleGuard>;
}

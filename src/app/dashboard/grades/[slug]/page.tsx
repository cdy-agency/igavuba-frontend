'use client';

import { useParams } from 'next/navigation';
import { RoleGuard } from '@/guards/role-guard';
import { UserRole } from '@/types/enum';
import { CourseResultsPage } from '@/components/dashboard/course-results/course-results-page';

export default function GradebookCoursePage() {
  const { slug } = useParams<{ slug: string }>();
  return <RoleGuard allowedRoles={[UserRole.INSTITUTION_ADMIN, UserRole.LECTURER]}><CourseResultsPage courseSlug={slug} /></RoleGuard>;
}

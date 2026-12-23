'use client';

import { useState } from 'react';
import { Upload, UserPlus } from 'lucide-react';
import { RoleGuard } from '@/guards/role-guard';
import { UserRole } from '@/types/enum';
import { UsersTable } from '@/components/dashboard/users/users-table';
import { InviteUserModal } from '@/components/dashboard/users/invite-user-modal';
import { ImportStudentsModal } from '@/components/dashboard/students/import-students-modal';
import { useDashboard } from '@/contexts/dashboard-context';
import { PageHeader } from '@/components/dashboard/page-header';
import { Button } from '@/components/ui/button';
import {
  canBulkInviteLearners,
  canInviteUsers,
} from '@/lib/user-invite-permissions';
import { dashboardActionGroupClass } from '@/lib/dashboard-action-button';

const USERS_VIEWER_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.INSTITUTION_ADMIN,
  UserRole.SUPPORT_AGENT,
  UserRole.LECTURER,
  UserRole.DATA_MANAGER,
];

export function UsersPage() {
  const { role } = useDashboard();
  const isSuperAdmin = role === UserRole.SUPER_ADMIN;
  const isLecturer = role === UserRole.LECTURER;
  const [inviteOpen, setInviteOpen] = useState(false);
  const [bulkInviteOpen, setBulkInviteOpen] = useState(false);
  const showBulkInvite = canBulkInviteLearners(role);

  const description = isSuperAdmin
    ? 'Browse all platform users. Filter by role, learner type, or status.'
    : isLecturer
      ? 'View learners in your courses and invite new students to your institution.'
      : role === UserRole.DATA_MANAGER
        ? 'View internal learners at your institution.'
        : 'Browse institution staff and learners, including public learners enrolled in your courses.';

  return (
    <RoleGuard allowedRoles={USERS_VIEWER_ROLES}>
      <div className="space-y-6">
        <PageHeader
          title="Users"
          description={description}
          actions={
            canInviteUsers(role) ? (
              <div className={dashboardActionGroupClass}>
                {showBulkInvite ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setBulkInviteOpen(true)}
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    Bulk invite
                  </Button>
                ) : null}
                <Button type="button" size="sm" onClick={() => setInviteOpen(true)}>
                  <UserPlus className="mr-2 h-4 w-4" />
                  {isLecturer ? 'Invite student' : 'Invite user'}
                </Button>
              </div>
            ) : null
          }
        />
        <UsersTable />
        <InviteUserModal
          open={inviteOpen}
          onOpenChange={setInviteOpen}
          onOpenBulkInvite={
            showBulkInvite
              ? () => {
                  setInviteOpen(false);
                  setBulkInviteOpen(true);
                }
              : undefined
          }
        />
        {showBulkInvite ? (
          <ImportStudentsModal open={bulkInviteOpen} onOpenChange={setBulkInviteOpen} />
        ) : null}
      </div>
    </RoleGuard>
  );
}
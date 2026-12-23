import { UserRole } from '@/types/enum';

const ROLE_LABEL: Record<UserRole, string> = {
  [UserRole.SUPER_ADMIN]: 'Super Admin',
  [UserRole.INSTITUTION_ADMIN]: 'Institution Admin',
  [UserRole.LECTURER]: 'Lecturer',
  [UserRole.LEARNER]: 'Learner',
  [UserRole.DATA_MANAGER]: 'Data Manager',
  [UserRole.CONTENT_REVIEWER]: 'Content Reviewer',
  [UserRole.SUPPORT_AGENT]: 'Support Agent',
};

/** Roles with a working invite flow in the product today. */
const IMPLEMENTED_INVITE_ROLES = new Set<UserRole>([
  UserRole.INSTITUTION_ADMIN,
  UserRole.LECTURER,
  UserRole.LEARNER,
  UserRole.DATA_MANAGER,
]);

const SUPER_ADMIN_INVITE_ROLES: UserRole[] = [
  UserRole.INSTITUTION_ADMIN,
  UserRole.LECTURER,
  UserRole.LEARNER,
  UserRole.DATA_MANAGER,
  UserRole.CONTENT_REVIEWER,
  UserRole.SUPPORT_AGENT,
  UserRole.SUPER_ADMIN,
];

const INSTITUTION_ADMIN_INVITE_ROLES: UserRole[] = [
  UserRole.LECTURER,
  UserRole.LEARNER,
  UserRole.DATA_MANAGER,
];

const LECTURER_INVITE_ROLES: UserRole[] = [UserRole.LEARNER];

export function getInviteRoleLabel(role: UserRole): string {
  return ROLE_LABEL[role];
}

export function getInvitableRoles(viewerRole: UserRole | null): UserRole[] {
  const roles =
    viewerRole === UserRole.SUPER_ADMIN
      ? SUPER_ADMIN_INVITE_ROLES
      : viewerRole === UserRole.INSTITUTION_ADMIN
        ? INSTITUTION_ADMIN_INVITE_ROLES
        : viewerRole === UserRole.LECTURER
          ? LECTURER_INVITE_ROLES
          : [];

  return roles.filter((role) => IMPLEMENTED_INVITE_ROLES.has(role));
}

export function isInstitutionScopedInviteRole(role: UserRole): boolean {
  return (
    role === UserRole.INSTITUTION_ADMIN ||
    role === UserRole.LECTURER ||
    role === UserRole.LEARNER ||
    role === UserRole.DATA_MANAGER
  );
}

export function canInviteUsers(viewerRole: UserRole | null): boolean {
  return getInvitableRoles(viewerRole).length > 0;
}

/** CSV/Excel roster invite for internal learners (institution admin & super admin). */
export function canBulkInviteLearners(viewerRole: UserRole | null): boolean {
  return getInvitableRoles(viewerRole).includes(UserRole.LEARNER);
}

export function isUsersReadOnlyViewer(viewerRole: UserRole | null): boolean {
  return viewerRole === UserRole.LECTURER || viewerRole === UserRole.DATA_MANAGER;
}
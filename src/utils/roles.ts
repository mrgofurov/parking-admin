import { UserRole } from '../types';

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPERADMIN: 'Superadmin',
  ADMIN: 'Administrator',
  OPERATOR: 'Operator',
};

export const isAdminRole = (role?: UserRole | null) => role === 'SUPERADMIN' || role === 'ADMIN';

// Mirrors domain.UserRole.CanManage on the backend: SUPERADMIN manages admins
// and operators, ADMIN manages operators. The SUPERADMIN account itself is
// managed only through the backend .env.
export const canManageRole = (actor: UserRole | undefined, target: UserRole): boolean => {
  if (actor === 'SUPERADMIN') return target === 'ADMIN' || target === 'OPERATOR';
  if (actor === 'ADMIN') return target === 'OPERATOR';
  return false;
};

// Roles the actor may assign when creating / editing someone else.
export const assignableRoles = (actor: UserRole | undefined): UserRole[] =>
  (['OPERATOR', 'ADMIN'] as UserRole[]).filter((r) => canManageRole(actor, r));

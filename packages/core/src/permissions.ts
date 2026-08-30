import type { Enums } from './db/database.types.js';

export type MemberRole = Enums<'member_role'>;

/**
 * Mirrors public.role_rank() in the database. The database is the enforcement
 * point; this copy exists so the UI can hide what a user cannot do instead of
 * letting them click it and get a 403.
 */
export const ROLE_RANK: Record<MemberRole, number> = {
  primary_owner: 4,
  owner: 3,
  manager: 2,
  site_manager: 1,
};

export const ROLE_LABEL: Record<MemberRole, string> = {
  primary_owner: 'Primary owner',
  owner: 'Owner',
  manager: 'Manager',
  site_manager: 'Site manager',
};

export const ROLE_DESCRIPTION: Record<MemberRole, string> = {
  primary_owner:
    'Full control, including transferring ownership and deleting the business. There is exactly one primary owner.',
  owner:
    'Everything a manager can do, plus adding and removing people and changing their roles.',
  manager:
    'Edit business information, hours, photos, products, services and bookings. Cannot manage people.',
  site_manager:
    'Reply to reviews and messages, publish posts, upload photos and answer questions. Cannot change business information.',
};

/** Every distinct thing a person can attempt in the dashboard. */
export type Capability =
  | 'view_dashboard'
  | 'view_insights'
  | 'reply_to_reviews'
  | 'manage_messages'
  | 'manage_posts'
  | 'manage_photos'
  | 'answer_questions'
  | 'edit_business_info'
  | 'manage_hours'
  | 'manage_products'
  | 'manage_services'
  | 'manage_menu'
  | 'manage_bookings'
  | 'manage_verification'
  | 'manage_members'
  | 'transfer_ownership'
  | 'delete_location';

/** The minimum role each capability requires. Kept in step with the RLS policies. */
const REQUIRED: Record<Capability, MemberRole> = {
  view_dashboard: 'site_manager',
  view_insights: 'site_manager',
  reply_to_reviews: 'site_manager',
  manage_messages: 'site_manager',
  manage_posts: 'site_manager',
  manage_photos: 'site_manager',
  answer_questions: 'site_manager',
  edit_business_info: 'manager',
  manage_hours: 'manager',
  manage_products: 'manager',
  manage_services: 'manager',
  manage_menu: 'manager',
  manage_bookings: 'manager',
  manage_verification: 'manager',
  manage_members: 'owner',
  transfer_ownership: 'primary_owner',
  delete_location: 'owner',
};

export function can(role: MemberRole | null | undefined, capability: Capability): boolean {
  if (!role) return false;
  return ROLE_RANK[role] >= ROLE_RANK[REQUIRED[capability]];
}

export function requiredRoleFor(capability: Capability): MemberRole {
  return REQUIRED[capability];
}

/** Roles a given role is allowed to hand out. Nobody can grant above themselves. */
export function assignableRoles(role: MemberRole | null | undefined): MemberRole[] {
  if (!role) return [];
  const all: MemberRole[] = ['owner', 'manager', 'site_manager'];
  return all.filter((r) => ROLE_RANK[r] <= ROLE_RANK[role]);
}

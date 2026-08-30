import type { Capability } from './permissions.js';

/**
 * The dashboard's table of contents, in one place.
 *
 * The web sidebar, the mobile tab bar and the docs all read this array, so
 * "what is in the dashboard" has exactly one answer and adding a section means
 * adding one entry here.
 */
export interface DashboardSection {
  /** URL segment: /dashboard/:locationId/<id> */
  id: string;
  label: string;
  /** Shown under the title at the top of the section. */
  blurb: string;
  icon: IconName;
  capability: Capability;
  group: 'overview' | 'engage' | 'profile' | 'sell' | 'admin';
  /** Show a count/dot badge sourced from this key on the dashboard summary. */
  badgeKey?: 'unreplied_reviews' | 'unread_messages' | 'unanswered_questions' | 'pending_bookings' | 'suggested_edits';
  /** Surfaced as a bottom tab in the mobile app (space for five). */
  mobileTab?: number;
}

export type IconName =
  | 'home' | 'chart' | 'star' | 'chat' | 'image' | 'megaphone' | 'box' | 'list'
  | 'menu' | 'calendar' | 'help' | 'info' | 'pin' | 'users' | 'badge' | 'bell'
  | 'settings' | 'activity';

export const SECTION_GROUPS: { id: DashboardSection['group']; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'engage', label: 'Customers' },
  { id: 'profile', label: 'Your profile' },
  { id: 'sell', label: 'What you sell' },
  { id: 'admin', label: 'Account' },
];

export const DASHBOARD_SECTIONS: DashboardSection[] = [
  {
    id: '',
    label: 'Home',
    blurb: 'Everything that needs you today, and how the last 28 days went.',
    icon: 'home',
    capability: 'view_dashboard',
    group: 'overview',
    mobileTab: 1,
  },
  {
    id: 'performance',
    label: 'Performance',
    blurb: 'How people find you, what they do next, and what they searched for.',
    icon: 'chart',
    capability: 'view_insights',
    group: 'overview',
  },
  {
    id: 'reviews',
    label: 'Reviews',
    blurb: 'Read and reply to every review. Unreplied ones come first.',
    icon: 'star',
    capability: 'reply_to_reviews',
    group: 'engage',
    badgeKey: 'unreplied_reviews',
    mobileTab: 2,
  },
  {
    id: 'messages',
    label: 'Messages',
    blurb: 'Chat with customers who message you from your profile.',
    icon: 'chat',
    capability: 'manage_messages',
    group: 'engage',
    badgeKey: 'unread_messages',
    mobileTab: 3,
  },
  {
    id: 'questions',
    label: 'Q&A',
    blurb: 'Answer public questions. Your answer is badged as the owner’s.',
    icon: 'help',
    capability: 'answer_questions',
    group: 'engage',
    badgeKey: 'unanswered_questions',
  },
  {
    id: 'bookings',
    label: 'Bookings',
    blurb: 'Appointments, staff, availability and no-shows.',
    icon: 'calendar',
    capability: 'manage_bookings',
    group: 'engage',
    badgeKey: 'pending_bookings',
  },
  {
    id: 'posts',
    label: 'Posts',
    blurb: 'Updates, offers and events that show on your profile.',
    icon: 'megaphone',
    capability: 'manage_posts',
    group: 'profile',
    mobileTab: 4,
  },
  {
    id: 'photos',
    label: 'Photos',
    blurb: 'Your logo, cover and every photo, plus what customers uploaded.',
    icon: 'image',
    capability: 'manage_photos',
    group: 'profile',
  },
  {
    id: 'info',
    label: 'Business information',
    blurb: 'Name, category, address, hours, contact details and attributes.',
    icon: 'info',
    capability: 'edit_business_info',
    group: 'profile',
    badgeKey: 'suggested_edits',
  },
  {
    id: 'products',
    label: 'Products',
    blurb: 'A browsable catalogue on your profile, grouped into collections.',
    icon: 'box',
    capability: 'manage_products',
    group: 'sell',
  },
  {
    id: 'services',
    label: 'Services',
    blurb: 'What you do, how long it takes and what it costs.',
    icon: 'list',
    capability: 'manage_services',
    group: 'sell',
  },
  {
    id: 'menu',
    label: 'Menu',
    blurb: 'Sections, dishes, prices and dietary tags.',
    icon: 'menu',
    capability: 'manage_menu',
    group: 'sell',
  },
  {
    id: 'locations',
    label: 'Locations',
    blurb: 'Every listing in this account, and the groups they sit in.',
    icon: 'pin',
    capability: 'view_dashboard',
    group: 'admin',
  },
  {
    id: 'users',
    label: 'Users & permissions',
    blurb: 'Who has access, what they can do, and pending invitations.',
    icon: 'users',
    capability: 'manage_members',
    group: 'admin',
  },
  {
    id: 'verification',
    label: 'Verification',
    blurb: 'Prove the business is yours so the listing goes fully live.',
    icon: 'badge',
    capability: 'manage_verification',
    group: 'admin',
  },
  {
    id: 'notifications',
    label: 'Notifications',
    blurb: 'Choose what reaches you, and where.',
    icon: 'bell',
    capability: 'view_dashboard',
    group: 'admin',
  },
  {
    id: 'activity',
    label: 'Activity log',
    blurb: 'Who changed what, and when.',
    icon: 'activity',
    capability: 'edit_business_info',
    group: 'admin',
  },
  {
    id: 'settings',
    label: 'Settings',
    blurb: 'Account details, transfer of ownership and closing the listing.',
    icon: 'settings',
    capability: 'view_dashboard',
    group: 'admin',
  },
];

export function sectionById(id: string): DashboardSection | undefined {
  return DASHBOARD_SECTIONS.find((s) => s.id === id);
}

export const MOBILE_TABS = DASHBOARD_SECTIONS
  .filter((s) => s.mobileTab !== undefined)
  .sort((a, b) => (a.mobileTab ?? 99) - (b.mobileTab ?? 99));

/**
 * Sections that are NOT on the mobile tab bar. The phone shows four primary
 * tabs plus a "More" tab listing everything else -- past four or five, a tab bar
 * stops being navigation and starts being a menu.
 */
export const MOBILE_MORE_SECTIONS = DASHBOARD_SECTIONS.filter((s) => s.mobileTab === undefined);

/** The tabs the PUBLIC profile page shows, in order. */
export const PROFILE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'photos', label: 'Photos' },
  { id: 'menu', label: 'Menu' },
  { id: 'products', label: 'Products' },
  { id: 'services', label: 'Services' },
  { id: 'updates', label: 'Updates' },
  { id: 'questions', label: 'Q&A' },
  { id: 'about', label: 'About' },
] as const;

export type ProfileTabId = (typeof PROFILE_TABS)[number]['id'];

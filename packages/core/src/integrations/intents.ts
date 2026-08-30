/**
 * What a business owner can say, and what it turns into.
 *
 * The point of the platform is that somebody talks to it — "we're shutting at
 * three on Christmas Eve", "put the new number on" — and the right thing
 * happens. That needs three things written down, and this is where they live:
 *
 *   1. what the instruction is about (which of our fields),
 *   2. what it takes to be allowed to do it (a capability we already enforce),
 *   3. whether it can be done silently or has to be read back first.
 *
 * Point 3 is the one that matters most out loud. A misheard opening time is an
 * inconvenience; a misheard business name goes back to Google for review, and a
 * misheard "we've closed" takes the listing off the map. Anything a customer
 * sees, or that is expensive to undo, is read back before it is done.
 */

import type { Capability } from '../permissions.js';
import { mappingFor } from './gbp-field-map.js';

export type IntentConfirmation =
  /** Do it, then say what was done. */
  | 'none'
  /** Read the change back and wait for a yes. */
  | 'read-back'
  /** Say what it will cost — review, re-verification, going dark — and wait. */
  | 'explain-cost';

export interface Intent {
  id: string;
  /** Things a person actually says. Training and matching examples, not a grammar. */
  utterances: string[];
  /** Which of our fields it writes. Keys into GBP_FIELD_MAP. */
  targets: string[];
  /** The capability the speaker must hold. Already enforced by RLS underneath. */
  capability: Capability;
  confirmation: IntentConfirmation;
  /** What the agent says back when it is done. */
  done: string;
  /** Anything the agent has to know before it acts. */
  caution?: string;
}

export const INTENTS: Intent[] = [
  // -------------------------------------------------------------- the basics
  {
    id: 'set-hours',
    utterances: [
      'we open at seven on weekdays now',
      'change Saturday to nine till two',
      'we are closed Mondays',
    ],
    targets: ['business_hours (regular)'],
    capability: 'edit_business_info',
    confirmation: 'read-back',
    done: 'Hours updated.',
    caution: 'Read back the whole week, not just the day that changed — people often mean more than they say.',
  },
  {
    id: 'set-special-hours',
    utterances: [
      'we shut at three on Christmas Eve',
      'closed all day on the bank holiday',
      'open late this Friday',
    ],
    targets: ['special_hours'],
    capability: 'edit_business_info',
    confirmation: 'read-back',
    done: 'Holiday hours set.',
    caution: 'Resolve the date out loud. "Next Friday" is ambiguous and worth asking about.',
  },
  {
    id: 'set-phone',
    utterances: ['our new number is', 'change the phone number to', 'take the second number off'],
    targets: ['locations.primary_phone', 'locations.additional_phones'],
    capability: 'edit_business_info',
    confirmation: 'read-back',
    done: 'Phone number updated.',
    caution: 'Always read digits back one at a time.',
  },
  {
    id: 'set-website',
    utterances: ['our website has moved to', 'point the website at'],
    targets: ['locations.website_url'],
    capability: 'edit_business_info',
    confirmation: 'read-back',
    done: 'Website updated.',
  },
  {
    id: 'set-description',
    utterances: ['change what it says about us', 'rewrite the description', 'add that we do catering'],
    targets: ['locations.description'],
    capability: 'edit_business_info',
    confirmation: 'read-back',
    done: 'Description updated.',
    caution: '750 characters, and Google rejects promotional wording and links.',
  },
  {
    id: 'set-address',
    utterances: ['we have moved to', 'the address is wrong, it should be'],
    targets: [
      'locations.address_line1', 'locations.address_line2',
      'locations.locality', 'locations.administrative_area', 'locations.postal_code',
    ],
    capability: 'edit_business_info',
    confirmation: 'explain-cost',
    done: 'Address updated.',
    caution: 'A move usually means re-verification, and the listing can go quiet until it clears. Say so first.',
  },
  {
    id: 'set-name',
    utterances: ['we have changed our name to', 'rename the business'],
    targets: ['locations.name'],
    capability: 'edit_business_info',
    confirmation: 'explain-cost',
    done: 'Name updated.',
    caution: 'Name changes go back to Google for review. Say that before doing it.',
  },
  {
    id: 'set-categories',
    utterances: ['we are a bakery now', 'add barbershop as a category'],
    targets: ['location_categories (primary)', 'location_categories (additional)'],
    capability: 'edit_business_info',
    confirmation: 'read-back',
    done: 'Categories updated.',
    caution: 'The primary category changes which attributes and hours types are even legal. Warn if it drops any that are set.',
  },
  {
    id: 'set-attributes',
    utterances: ['we have step-free access', 'we take contactless now', 'we do not do delivery any more'],
    targets: ['location_attributes'],
    capability: 'edit_business_info',
    confirmation: 'none',
    done: 'Noted.',
    caution: 'Check the attribute is available for this category and country before promising it.',
  },
  {
    id: 'close-temporarily',
    utterances: ['we are shut for refurbishment', 'closed until the fifteenth'],
    targets: ['locations.temporarily_closed_until'],
    capability: 'edit_business_info',
    confirmation: 'explain-cost',
    done: 'Marked temporarily closed.',
    caution: 'Customers see this immediately. Confirm the reopening date and set a reminder.',
  },
  {
    id: 'close-permanently',
    utterances: ['we have closed down', 'shut the listing'],
    targets: ['locations.is_permanently_closed'],
    capability: 'delete_location',
    confirmation: 'explain-cost',
    done: 'Marked permanently closed.',
    caution: 'This is close to irreversible on Google. Never act on a first pass — confirm twice.',
  },

  // -------------------------------------------------------------- customers
  {
    id: 'reply-to-review',
    utterances: ['reply to that review', 'thank her for the five stars', 'apologise and offer to fix it'],
    targets: ['review_replies'],
    capability: 'reply_to_reviews',
    confirmation: 'read-back',
    done: 'Reply posted.',
    caution: 'It is public and permanent-looking. Read the whole reply back before posting.',
  },
  {
    id: 'answer-question',
    utterances: ['answer that question', 'tell them yes we have parking'],
    targets: ['answers'],
    capability: 'answer_questions',
    confirmation: 'read-back',
    done: 'Answer posted.',
  },
  {
    id: 'reply-to-message',
    utterances: ['tell them we open at nine', 'reply saying yes'],
    targets: ['conversations / messages'],
    capability: 'manage_messages',
    confirmation: 'read-back',
    done: 'Sent.',
    caution: 'Messaging is ours alone — Google retired its messaging API, so this never appears on Google.',
  },
  {
    id: 'publish-post',
    utterances: ['post that we have a new special', 'put up an offer for the weekend'],
    targets: ['posts'],
    capability: 'manage_posts',
    confirmation: 'read-back',
    done: 'Posted.',
    caution: 'Offers need dates and events need a title — ask for what is missing rather than guessing.',
  },
  {
    id: 'add-photo',
    utterances: ['add this photo', 'use this as the cover'],
    targets: ['media'],
    capability: 'manage_photos',
    confirmation: 'none',
    done: 'Photo added.',
  },
  {
    id: 'confirm-booking',
    utterances: ['confirm that appointment', 'turn down the two o clock'],
    targets: ['bookings / availability_rules / resources'],
    capability: 'manage_bookings',
    confirmation: 'read-back',
    done: 'Booking updated.',
    caution: 'Local only — this never reaches Google.',
  },

  // ------------------------------------------------------------ what you sell
  {
    id: 'update-services',
    utterances: ['we do beard trims now', 'take the wash and cut off the list', 'a haircut is thirty pounds'],
    targets: ['services'],
    capability: 'manage_services',
    confirmation: 'read-back',
    done: 'Services updated.',
  },
  {
    id: 'update-products',
    utterances: ['add a new product', 'change the price of the tote bag'],
    targets: ['products'],
    capability: 'manage_products',
    confirmation: 'none',
    done: 'Products updated.',
    caution: 'Local only — Google has no product API, so say it will not appear on Google.',
  },
  {
    id: 'update-menu',
    utterances: ['add a dish', 'the soup is off today'],
    targets: ['menus / menu_sections / menu_items'],
    capability: 'manage_menu',
    confirmation: 'none',
    done: 'Menu updated.',
    caution: 'Local only.',
  },

  // ---------------------------------------------------------------- account
  {
    id: 'invite-person',
    utterances: ['give Sam access', 'let Deb manage the reviews'],
    targets: ['invitations'],
    capability: 'manage_members',
    confirmation: 'read-back',
    done: 'Invitation sent.',
    caution: 'Read back the email address and the role. Never grant a role above the speaker’s own.',
  },
  {
    id: 'start-verification',
    utterances: ['verify us', 'send the postcard'],
    targets: ['verifications'],
    capability: 'manage_verification',
    confirmation: 'read-back',
    done: 'Verification started.',
    caution: 'Which methods are offered depends on category and country. Ask Google first, then offer only those.',
  },

  // -------------------------------------------------------------- read-backs
  {
    id: 'how-are-we-doing',
    utterances: ['how did we do last month', 'are calls up', 'how many people found us'],
    targets: ['metrics_daily'],
    capability: 'view_insights',
    confirmation: 'none',
    done: '',
    caution: 'Answer with one number and its direction. A spoken list of nine metrics is unusable.',
  },
  {
    id: 'what-needs-me',
    utterances: ['what needs doing', 'anything waiting on me'],
    targets: ['notifications'],
    capability: 'view_dashboard',
    confirmation: 'none',
    done: '',
    caution: 'Unreplied reviews, unanswered questions, pending bookings, suggestions, expiring posts — in that order.',
  },
];

export function intent(id: string): Intent | undefined {
  return INTENTS.find((i) => i.id === id);
}

/** The intents a given role can actually carry out, given what they may do. */
export function intentsFor(can: (c: Capability) => boolean): Intent[] {
  return INTENTS.filter((i) => can(i.capability));
}

/**
 * Whether carrying out an intent will reach Google, or stop at our database.
 * The agent has to be able to say which, because "done" means different things.
 */
export function reachesGoogle(i: Intent): boolean {
  return i.targets.some((t) => {
    const m = mappingFor(t);
    return m?.access === 'push' || m?.access === 'create-only';
  });
}

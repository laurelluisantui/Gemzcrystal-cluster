import type { DateKey } from '@/lib/time';

export type ID = string;

export type Category = 'service' | 'collab' | 'content' | 'trade' | 'selfCare' | 'custom';
export const CATEGORIES: Category[] = ['service', 'collab', 'content', 'trade', 'selfCare', 'custom'];

export type EventStatus = 'tentative' | 'confirmed' | 'completed' | 'cancelled';
export type BookingSource = 'internal' | 'external';

export interface Recurrence {
  freq: 'daily' | 'weekly' | 'monthly';
  interval: number; // every N units
  until?: DateKey; // inclusive, in owner tz
  count?: number;
}

export interface ImageRef {
  id: ID;
  /** data: URL in demo mode; storage path in Supabase mode (served via signed URL) */
  src: string;
  alt: string;
}

export interface CalendarEvent {
  id: ID;
  ownerId: ID;
  title: string;
  category: Category;
  emoji?: string;
  color?: string; // custom hex overrides category color
  allDay: boolean;
  /** UTC ISO. For all-day events, the start of startDate in owner tz. */
  start: string;
  /** UTC ISO, exclusive. */
  end: string;
  /** all-day only: inclusive date keys */
  startDate?: DateKey;
  endDate?: DateKey;
  provider?: string;
  creatorId?: ID;
  location?: string;
  cost?: number; // actual cash cost (USD)
  notes?: string;
  status: EventStatus;
  bookingSource: BookingSource;
  bookingLink?: string;
  /** user explicitly recorded that an external booking was confirmed */
  confirmationReceived?: boolean;
  reminders: number[]; // minutes before start
  recurrence?: Recurrence;
  /** occurrence start ISO strings removed from a series */
  exdates?: string[];
  images: ImageRef[];
  tradeId?: ID;
  googleEventId?: string; // stable mapping for sync
  createdAt: string;
  updatedAt: string;
}

/** A concrete rendered occurrence (series expanded). */
export interface Occurrence {
  key: string; // `${eventId}::${startIso}`
  event: CalendarEvent;
  start: number; // ms
  end: number; // ms
  isRecurring: boolean;
}

export type StickerKind =
  | 'heart'
  | 'crown'
  | 'cherries'
  | 'bow'
  | 'star'
  | 'lips'
  | 'nails'
  | 'hair'
  | 'makeup'
  | 'camera'
  | 'trade'
  | 'sparkle';

export interface Sticker {
  id: ID;
  ownerId: ID;
  kind: StickerKind;
  /** decorative stickers are pinned to a calendar week page, never to events */
  weekStart: DateKey;
  x: number; // 0..1 of canvas width
  y: number; // 0..1 of canvas height
  rotation: number;
  scale: number;
  createdAt: string;
}

export type CreatorCategory =
  | 'Hairstylist'
  | 'Wig specialist'
  | 'Braider'
  | 'Nail tech'
  | 'Lash artist'
  | 'Brow artist'
  | 'Makeup artist'
  | 'Esthetician'
  | 'Massage therapist'
  | 'Photographer'
  | 'Fashion stylist'
  | 'Content creator'
  | 'Other';

export const CREATOR_CATEGORIES: CreatorCategory[] = [
  'Hairstylist',
  'Wig specialist',
  'Braider',
  'Nail tech',
  'Lash artist',
  'Brow artist',
  'Makeup artist',
  'Esthetician',
  'Massage therapist',
  'Photographer',
  'Fashion stylist',
  'Content creator',
  'Other',
];

export interface Creator {
  id: ID;
  ownerId: ID;
  name: string;
  businessName?: string;
  category: CreatorCategory;
  specialties: string[];
  instagram?: string; // handle without @
  tiktok?: string; // handle without @
  website?: string;
  bookingLink?: string;
  phone?: string;
  email?: string;
  location?: string;
  rates?: string;
  portfolio: ImageRef[];
  tags: string[];
  favorite: boolean;
  rating?: number; // 1-5 personal experience
  collabPreferences?: string;
  servicesICanOffer?: string;
  servicesIWant?: string;
  stageId: ID;
  priority: 'low' | 'medium' | 'high';
  proposedCollab?: string;
  nextAction?: string;
  lastContact?: DateKey;
  nextFollowUp?: DateKey;
  avatarColor: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Stored separately so it can never be included in a shared projection. */
export interface PrivateNote {
  id: ID;
  ownerId: ID;
  creatorId: ID;
  body: string;
  updatedAt: string;
}

export interface PipelineStage {
  id: ID;
  ownerId: ID;
  name: string;
  position: number;
  color: string;
}

export interface Activity {
  id: ID;
  ownerId: ID;
  creatorId?: ID;
  kind: 'stage_change' | 'note' | 'message' | 'trade' | 'event' | 'follow_up' | 'created';
  summary: string;
  at: string;
}

export interface Task {
  id: ID;
  ownerId: ID;
  title: string;
  done: boolean;
  due?: DateKey;
  creatorId?: ID;
  createdAt: string;
}

export type TradeStatus = 'proposed' | 'agreed' | 'in_progress' | 'completed' | 'cancelled';

export interface Deliverable {
  id: ID;
  title: string;
  owedBy: 'me' | 'them';
  due?: DateKey;
  done: boolean;
}

export interface Trade {
  id: ID;
  ownerId: ID;
  creatorId: ID;
  iProvide: string;
  iProvideValue: number;
  iReceive: string;
  iReceiveValue: number;
  /** positive = cash owed; who pays is cashPaidBy */
  cashDifference: number;
  cashPaidBy: 'me' | 'them' | 'none';
  proposedDates: DateKey[];
  status: TradeStatus;
  deliverables: Deliverable[];
  myFulfilled: boolean;
  theirFulfilled: boolean;
  contentRequirements?: string;
  recurring?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type Channel = 'instagram' | 'tiktok' | 'email' | 'sms' | 'in_person' | 'other';

export interface Message {
  id: ID;
  direction: 'sent' | 'received' | 'note';
  body: string;
  at: string;
  /** Always true until an approved platform API is connected. */
  loggedManually: true;
}

export interface Thread {
  id: ID;
  ownerId: ID;
  creatorId: ID;
  channel: Channel;
  subject: string;
  messages: Message[];
  unread: number;
  updatedAt: string;
}

export interface Template {
  id: ID;
  ownerId: ID;
  name: string;
  body: string;
}

export type ShareableField = 'name' | 'trade_terms' | 'proposed_dates' | 'deliverables' | 'owner_message';

export interface Invitation {
  id: ID;
  ownerId: ID;
  creatorId: ID;
  tradeId?: ID;
  /** Demo: raw token. Supabase: only a SHA-256 hash is stored server-side. */
  token: string;
  sharedFields: ShareableField[];
  message?: string;
  expiresAt: string;
  status: 'sent' | 'viewed' | 'accepted' | 'declined' | 'revoked';
  createdAt: string;
}

export interface BoardItem {
  id: ID;
  kind: 'image' | 'link';
  src?: string;
  url?: string;
  caption?: string;
  attachedEventId?: ID;
  attachedCreatorId?: ID;
}

export interface Board {
  id: ID;
  ownerId: ID;
  name: string;
  items: BoardItem[];
  createdAt: string;
}

export type ContentType = 'reel' | 'tiktok' | 'story' | 'collab_post' | 'photos' | 'before_after';
export interface ContentOpportunity {
  id: ID;
  ownerId: ID;
  title: string;
  type: ContentType;
  eventId?: ID;
  creatorId?: ID;
  due?: DateKey;
  status: 'idea' | 'planned' | 'shot' | 'edited' | 'posted';
  brandTags?: string;
  usagePermission?: string;
  approval: 'not_needed' | 'pending' | 'approved';
  createdAt: string;
}

export interface Settings {
  ownerId: ID;
  displayName: string;
  title: string;
  timezone: string;
  weekStartsOn: 1;
  dayStartHour: number;
  defaultReminders: number[];
  firedReminders: string[];
}

export interface SyncLog {
  id: ID;
  ownerId: ID;
  integration: 'google_calendar' | 'los';
  level: 'info' | 'warn' | 'error';
  message: string;
  at: string;
}

export interface ClubState {
  version: 1;
  ownerId: ID;
  mode: 'demo' | 'empty';
  settings: Settings;
  events: CalendarEvent[];
  stickers: Sticker[];
  creators: Creator[];
  privateNotes: PrivateNote[];
  stages: PipelineStage[];
  activities: Activity[];
  tasks: Task[];
  trades: Trade[];
  threads: Thread[];
  templates: Template[];
  invitations: Invitation[];
  boards: Board[];
  content: ContentOpportunity[];
  syncLogs: SyncLog[];
}

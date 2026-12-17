/**
 * FICTIONAL DEMO DATA. Every name, handle, brand and date below is invented
 * for demonstration and is regenerated relative to the current week.
 */
import { addDays, startOfWeek, todayKey, zonedToUtc, type DateKey } from '@/lib/time';
import type { CalendarEvent, Category, ClubState, Creator, PipelineStage, Settings } from './types';

export const DEFAULT_STAGES: { name: string; color: string }[] = [
  { name: 'Discovered', color: '#C9BAF5' },
  { name: 'Interested', color: '#E3DAFB' },
  { name: 'Contacted', color: '#F7B7D2' },
  { name: 'Awaiting response', color: '#FFD9C2' },
  { name: 'In discussion', color: '#F49AC2' },
  { name: 'Trade proposed', color: '#FBC0B2' },
  { name: 'Agreed', color: '#ECF9B5' },
  { name: 'Booked', color: '#DDF477' },
  { name: 'Completed', color: '#C8EBC0' },
  { name: 'Ongoing', color: '#B9E4F2' },
  { name: 'Archived', color: '#E5E0DA' },
];

export function makeStages(ownerId: string): PipelineStage[] {
  return DEFAULT_STAGES.map((s, i) => ({ id: `stage_${i}_${ownerId}`, ownerId, name: s.name, position: i, color: s.color }));
}

export function makeSettings(ownerId: string, tz: string): Settings {
  return {
    ownerId,
    displayName: 'Club Founder',
    title: 'Club Founder',
    timezone: tz,
    weekStartsOn: 1,
    dayStartHour: 8,
    defaultReminders: [60],
    firedReminders: [],
  };
}

export function emptyState(ownerId: string, tz: string): ClubState {
  return {
    version: 1,
    ownerId,
    mode: 'empty',
    settings: makeSettings(ownerId, tz),
    events: [],
    stickers: [],
    creators: [],
    privateNotes: [],
    stages: makeStages(ownerId),
    activities: [],
    tasks: [],
    trades: [],
    threads: [],
    templates: defaultTemplates(ownerId),
    invitations: [],
    boards: [],
    content: [],
    syncLogs: [],
  };
}

function defaultTemplates(ownerId: string) {
  return [
    {
      id: `tpl_intro_${ownerId}`,
      ownerId,
      name: 'Collab intro',
      body: "Hi {name}! I'm with Lashes Bayou and I've been loving your {specialty} work. Would you be open to a service trade or content collab? 💕",
    },
    {
      id: `tpl_trade_${ownerId}`,
      ownerId,
      name: 'Trade proposal',
      body: 'Hey {name}! Proposing a trade: my {myService} for your {theirService}. Happy to plan content for both pages. Which dates work for you?',
    },
    {
      id: `tpl_follow_${ownerId}`,
      ownerId,
      name: 'Friendly follow-up',
      body: 'Hi {name}, just floating this back to the top of your inbox ✨ No pressure — let me know if a collab sounds fun!',
    },
  ];
}

export function buildDemoState(ownerId: string, tz: string, now: Date = new Date()): ClubState {
  const s = emptyState(ownerId, tz);
  s.mode = 'demo';
  const ts = now.toISOString();
  const wk = startOfWeek(todayKey(tz, now));
  const d = (i: number): DateKey => addDays(wk, i);
  const st = s.stages;
  const stageId = (name: string) => st.find((x) => x.name === name)!.id;

  const creator = (
    id: string,
    name: string,
    handle: string,
    category: Creator['category'],
    stage: string,
    extra: Partial<Creator> = {},
  ): Creator => ({
    id: `${id}_${ownerId}`,
    ownerId,
    name,
    category,
    specialties: [],
    instagram: handle,
    portfolio: [],
    tags: ['demo'],
    favorite: false,
    stageId: stageId(stage),
    priority: 'medium',
    avatarColor: '#F49AC2',
    isDemo: true,
    createdAt: ts,
    updatedAt: ts,
    ...extra,
  });

  s.creators = [
    creator('c_nails', 'Cee Montgomery', 'nails.demo', 'Nail tech', 'Booked', {
      specialties: ['Gel-X', 'Chrome', 'Nail art'],
      rates: 'Full set from $85',
      location: 'Houston, TX',
      favorite: true,
      rating: 5,
      avatarColor: '#C9BAF5',
      servicesIWant: 'Gel-X full set',
      servicesICanOffer: 'Classic lash set',
      lastContact: d(-3),
      nextFollowUp: d(4),
      proposedCollab: 'Nails x Lashes content day',
      nextAction: 'Confirm content shot list',
    }),
    creator('c_hair', 'Jordan Crowne', 'crowned.demo', 'Hairstylist', 'Trade proposed', {
      specialties: ['Silk press', 'Color', 'Sew-ins'],
      rates: 'Silk press $120',
      location: 'Houston, TX',
      avatarColor: '#DDF477',
      priority: 'high',
      servicesIWant: 'Silk press + trim',
      servicesICanOffer: 'Volume lash set ($175)',
      lastContact: d(-1),
      nextFollowUp: d(2),
      proposedCollab: 'Lashes ↔ silk press trade',
      nextAction: 'Send trade terms',
    }),
    creator('c_style', 'Kiara Styles', 'styled.demo', 'Fashion stylist', 'In discussion', {
      specialties: ['Editorial', 'Content styling'],
      avatarColor: '#FFD9C2',
      lastContact: d(-5),
      nextFollowUp: d(1),
      nextAction: 'Follow up on hair trade',
    }),
    creator('c_mua', 'Amara Beat', 'glam.demo', 'Makeup artist', 'Contacted', {
      specialties: ['Soft glam', 'Bridal'],
      avatarColor: '#F7B7D2',
      priority: 'high',
      lastContact: d(-6),
      nextFollowUp: d(0),
      nextAction: 'Follow up: makeup artist',
    }),
    creator('c_brow', 'Nia Arch', 'brows.demo', 'Brow artist', 'Discovered', {
      specialties: ['Lamination', 'Tint'],
      avatarColor: '#E3DAFB',
      tiktok: 'brows.demo',
      nextAction: 'Save portfolio screenshots',
    }),
    creator('c_skin', 'Dr. Glow (demo)', 'skin.demo', 'Esthetician', 'Ongoing', {
      businessName: 'Glow Studio (demo)',
      specialties: ['Facials', 'Dermaplaning'],
      avatarColor: '#ECF9B5',
      rating: 4,
    }),
  ];
  const cid = (k: string) => `${k}_${ownerId}`;

  s.privateNotes = [
    { id: `pn1_${ownerId}`, ownerId, creatorId: cid('c_nails'), body: 'Fast replies, clean space, great content. (Private — never shared.)', updatedAt: ts },
  ];

  const ev = (
    id: string,
    title: string,
    category: Category,
    day: number,
    startH: number,
    endH: number,
    extra: Partial<CalendarEvent> = {},
  ): CalendarEvent => ({
    id: `${id}_${ownerId}`,
    ownerId,
    title,
    category,
    allDay: false,
    start: new Date(zonedToUtc(d(day), Math.round(startH * 60), tz)).toISOString(),
    end: new Date(zonedToUtc(d(day), Math.round(endH * 60), tz)).toISOString(),
    status: 'confirmed',
    bookingSource: 'internal',
    reminders: [60],
    images: [],
    createdAt: ts,
    updatedAt: ts,
    ...extra,
  });

  s.events = [
    ev('e1', 'Nail Appt', 'service', 0, 9, 10.5, { emoji: '💅', provider: '@nails.demo', creatorId: cid('c_nails'), cost: 85, location: 'Polished Studio (demo)' }),
    ev('e2', 'Content Shoot', 'content', 0, 12, 13.5, { emoji: '🎬', provider: 'Lashes Bayou', notes: 'Before/after lash reel' }),
    ev('e3', 'Collab Call', 'collab', 0, 16, 17, { emoji: '🤝', notes: 'Hair x Lashes' }),
    ev('e4', 'Lash Session', 'service', 1, 11, 12.5, { emoji: '👁️', provider: 'Client — Kiara (demo)' }),
    ev('e5', 'Reel Day', 'content', 1, 14, 16, { emoji: '🎥', color: '#E3DAFB', notes: 'Edit + schedule' }),
    ev('e6', 'Hair Appt', 'trade', 2, 9, 11, {
      emoji: '💇🏾‍♀️',
      color: '#E7F7A0',
      provider: '@crowned.demo',
      creatorId: cid('c_hair'),
      status: 'tentative',
      bookingSource: 'external',
      bookingLink: 'https://example.com/book/demo',
      notes: 'External booking — waiting for confirmation',
    }),
    ev('e7', 'Facial', 'selfCare', 2, 13, 14, { emoji: '🧖🏾‍♀️', color: '#FFD9C2', provider: 'Glow Studio (demo)', creatorId: cid('c_skin'), cost: 95 }),
    ev('e8', 'Happy Hour', 'custom', 2, 17.5, 20, { emoji: '🍸', color: '#F9C6DC', location: 'The Laura (demo)' }),
    ev('e9', 'Brow Lamination', 'service', 3, 10, 11, { emoji: '👑', provider: 'Lashes Bayou', cost: 0 }),
    ev('e10', 'Collab Planning', 'collab', 3, 13, 14, { emoji: '💻', notes: 'The Lineup review' }),
    ev('e11', 'Glam Team', 'collab', 4, 9, 10, { emoji: '💄', color: '#F9C6DC', notes: 'Match + prep' }),
    ev('e12', 'Shoot: Glow Co. (demo)', 'content', 4, 12, 14, { emoji: '📸', notes: 'Hair growth campaign (fictional brand)' }),
    ev('e13', 'Follow Ups', 'collab', 4, 16, 17, { emoji: '💬', color: '#E3DAFB', notes: 'Trades + bookings' }),
    ev('e14', 'Content Day', 'content', 5, 10, 13, { emoji: '🎞️', color: '#E7F7A0', notes: 'Looks + B-roll' }),
    ev('e15', 'Reset — Self Care', 'selfCare', 6, 11, 14, { emoji: '🌸', notes: 'Massage / bath / planning' }),
    ev('e16', 'Lash fill (maintenance)', 'selfCare', 0, 18, 19, {
      emoji: '✨',
      recurrence: { freq: 'weekly', interval: 2 },
      notes: 'Recurring maintenance every 2 weeks',
      cost: 65,
    }),
    {
      ...ev('e17', 'Beauty Maintenance Week', 'selfCare', 0, 0, 0, { emoji: '💖' }),
      allDay: true,
      start: new Date(zonedToUtc(d(0), 0, tz)).toISOString(),
      end: new Date(zonedToUtc(d(7), 0, tz)).toISOString(),
      startDate: d(0),
      endDate: d(6),
    },
  ];

  s.stickers = [
    { id: `st1_${ownerId}`, ownerId, kind: 'heart', weekStart: wk, x: 0.37, y: 0.24, rotation: -8, scale: 1, createdAt: ts },
    { id: `st2_${ownerId}`, ownerId, kind: 'crown', weekStart: wk, x: 0.82, y: 0.05, rotation: 6, scale: 1, createdAt: ts },
    { id: `st3_${ownerId}`, ownerId, kind: 'sparkle', weekStart: wk, x: 0.16, y: 0.86, rotation: 0, scale: 1, createdAt: ts },
    { id: `st4_${ownerId}`, ownerId, kind: 'cherries', weekStart: wk, x: 0.94, y: 0.62, rotation: 10, scale: 0.9, createdAt: ts },
  ];

  s.tasks = [
    { id: `t1_${ownerId}`, ownerId, title: 'Confirm hair trade w/ @crowned.demo', done: true, creatorId: cid('c_hair'), createdAt: ts },
    { id: `t2_${ownerId}`, ownerId, title: 'Book facial (this week)', done: false, due: d(3), createdAt: ts },
    { id: `t3_${ownerId}`, ownerId, title: 'Send collab brief – Glow Co. (demo)', done: false, due: d(2), createdAt: ts },
    { id: `t4_${ownerId}`, ownerId, title: 'Follow up: makeup artist', done: false, due: d(0), creatorId: cid('c_mua'), createdAt: ts },
    { id: `t5_${ownerId}`, ownerId, title: 'Plan content day (Sat)', done: false, due: d(4), createdAt: ts },
  ];

  s.trades = [
    {
      id: `tr1_${ownerId}`,
      ownerId,
      creatorId: cid('c_hair'),
      iProvide: 'Volume lash set',
      iProvideValue: 175,
      iReceive: 'Silk press + trim',
      iReceiveValue: 200,
      cashDifference: 25,
      cashPaidBy: 'me',
      proposedDates: [d(2), d(9)],
      status: 'proposed',
      deliverables: [
        { id: 'dl1', title: 'Before/after reel on my page', owedBy: 'me', due: d(10), done: false },
        { id: 'dl2', title: 'Tag @lashesbayou in story', owedBy: 'them', due: d(10), done: false },
      ],
      myFulfilled: false,
      theirFulfilled: false,
      contentRequirements: 'One reel each, tag both pages',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: `tr2_${ownerId}`,
      ownerId,
      creatorId: cid('c_nails'),
      iProvide: 'Classic lash set',
      iProvideValue: 120,
      iReceive: 'Gel-X full set',
      iReceiveValue: 85,
      cashDifference: 0,
      cashPaidBy: 'none',
      proposedDates: [d(0)],
      status: 'in_progress',
      deliverables: [{ id: 'dl3', title: 'Nail close-up photos', owedBy: 'them', done: true }],
      myFulfilled: false,
      theirFulfilled: true,
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  s.activities = [
    { id: `a1_${ownerId}`, ownerId, creatorId: cid('c_hair'), kind: 'stage_change', summary: 'Moved to Trade proposed', at: ts },
    { id: `a2_${ownerId}`, ownerId, creatorId: cid('c_nails'), kind: 'event', summary: 'Nail appointment booked', at: ts },
    { id: `a3_${ownerId}`, ownerId, creatorId: cid('c_mua'), kind: 'message', summary: 'Sent intro DM (logged manually)', at: ts },
  ];

  s.threads = [
    {
      id: `th1_${ownerId}`,
      ownerId,
      creatorId: cid('c_hair'),
      channel: 'instagram',
      subject: 'Lashes ↔ silk press trade',
      unread: 1,
      updatedAt: ts,
      messages: [
        { id: 'm1', direction: 'sent', body: 'Hey Jordan! Proposing a trade: my volume set for your silk press 💕', at: ts, loggedManually: true },
        { id: 'm2', direction: 'received', body: 'Love that! Wednesday morning work?', at: ts, loggedManually: true },
      ],
    },
    {
      id: `th2_${ownerId}`,
      ownerId,
      creatorId: cid('c_mua'),
      channel: 'instagram',
      subject: 'Intro',
      unread: 1,
      updatedAt: ts,
      messages: [{ id: 'm3', direction: 'sent', body: "Hi Amara! I've been loving your soft glam work…", at: ts, loggedManually: true }],
    },
    {
      id: `th3_${ownerId}`,
      ownerId,
      creatorId: cid('c_nails'),
      channel: 'sms',
      subject: 'Content day shot list',
      unread: 1,
      updatedAt: ts,
      messages: [{ id: 'm4', direction: 'received', body: 'Sending my shot list tonight!', at: ts, loggedManually: true }],
    },
  ];

  s.boards = [
    {
      id: `b1_${ownerId}`,
      ownerId,
      name: 'Holiday glam',
      createdAt: ts,
      items: [
        { id: 'bi1', kind: 'link', url: 'https://www.instagram.com/p/DEMO123/', caption: 'Chrome nails idea (demo link)' },
        { id: 'bi2', kind: 'link', url: 'https://www.tiktok.com/@glam.demo/video/1', caption: 'Soft glam tutorial (demo link)' },
      ],
    },
  ];

  s.content = [
    {
      id: `co1_${ownerId}`,
      ownerId,
      title: 'Lash before/after reel',
      type: 'before_after',
      eventId: `e2_${ownerId}`,
      due: d(3),
      status: 'planned',
      approval: 'not_needed',
      createdAt: ts,
    },
    {
      id: `co2_${ownerId}`,
      ownerId,
      title: 'Glow Co. campaign photos (fictional)',
      type: 'photos',
      eventId: `e12_${ownerId}`,
      due: d(8),
      status: 'idea',
      brandTags: '#glowco #demo',
      usagePermission: 'Organic social only, 90 days',
      approval: 'pending',
      createdAt: ts,
    },
  ];
  return s;
}

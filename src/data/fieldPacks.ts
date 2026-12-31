import type { Discipline } from '../types';
import { makeId, nowIso } from '../lib/dates';
import { STARTER_DISCIPLINES } from './constants';

export interface FieldPackDiscipline {
  name: string;
  description: string;
  color: string;
}

export interface FieldPack {
  id: string;
  name: string;
  tagline: string;
  description: string;
  emoji: string;
  disciplines: FieldPackDiscipline[];
}

const d = (name: string, description: string, color: string): FieldPackDiscipline => ({ name, description, color });

export const FIELD_PACKS: FieldPack[] = [
  {
    id: 'student',
    name: 'University & Study',
    tagline: 'The classic starter',
    description: 'The original nine areas — study, languages, diplomacy, IT, speaking, money and personal life. Edit or remove anything.',
    emoji: '🎓',
    disciplines: STARTER_DISCIPLINES.map((s) => ({ ...s })),
  },
  {
    id: 'general',
    name: 'Everyday Life',
    tagline: 'For any stage of life',
    description: 'A broad, field-neutral set of life areas for people who want a planner without an academic theme.',
    emoji: '🌿',
    disciplines: [
      d('Work & Career', 'Job, craft, side projects and professional growth.', '#5574b8'),
      d('Health & Wellbeing', 'Body, mind, sleep, movement and energy.', '#3f8b7c'),
      d('Money & Admin', 'Budgeting, bills, paperwork and planning ahead.', '#a87324'),
      d('Learning & Curiosity', 'Books, skills, courses and wide-ranging interests.', '#7d5a9e'),
      d('Home & Family', 'Household, relationships and the people you care for.', '#5f8a74'),
      d('Community', 'Friends, volunteering, faith and belonging.', '#cc7d5e'),
      d('Creative', 'Making, writing, music and play.', '#c56b93'),
      d('Personal Life', 'Health, relationships, home and self-growth.', '#8a6cc4'),
    ],
  },
  {
    id: 'tech',
    name: 'Technology & IT',
    tagline: 'Builders, analysts and engineers',
    description: 'Software, data, infrastructure, security and the human skills that make technical work land.',
    emoji: '💻',
    disciplines: [
      d('IT', 'Programming, systems, data and digital craft.', '#3f8b7c'),
      d('Programming', 'Languages, algorithms, testing and clean code.', '#5574b8'),
      d('Data & AI', 'Analysis, statistics, machine learning and automation.', '#7d5a9e'),
      d('Cloud & DevOps', 'Infrastructure, deployment, reliability and tooling.', '#596a99'),
      d('Security', 'Threats, privacy, hardening and safe systems.', '#c86a6a'),
      d('Product & Design', 'User research, interfaces and product thinking.', '#c56b93'),
      d('Communication', 'Writing, presenting and collaborating across teams.', '#cc7d5e'),
      d('Career & Income', 'Portfolio, interviews, freelancing and money skills.', '#a87324'),
      d('Omniversity', 'Wide-ranging interdisciplinary curiosity.', '#8a6cc4'),
      d('Personal Life', 'Health, relationships, home and self-growth.', '#5f8a74'),
    ],
  },
  {
    id: 'health',
    name: 'Health & Medicine',
    tagline: 'Clinicians, students and carers',
    description: 'Clinical knowledge, evidence, communication and the professionalism that care work asks for.',
    emoji: '🩺',
    disciplines: [
      d('Medicine', 'Clinical reasoning, systems and patient care.', '#5574b8'),
      d('Anatomy & Physiology', 'Structure, function and how the body works.', '#c86a6a'),
      d('Pharmacology', 'Drugs, dosing, interactions and safety.', '#8a6cc4'),
      d('Public Health', 'Population health, prevention and policy.', '#3f8b7c'),
      d('Clinical Skills', 'Examination, procedures and bedside practice.', '#cc7d5e'),
      d('Research & Evidence', 'Critical appraisal, statistics and study design.', '#596a99'),
      d('Communication', 'Breaking news gently, teaching and teamwork.', '#c56b93'),
      d('Ethics & Professionalism', 'Consent, boundaries, reflection and duty.', '#5f8a74'),
      d('Omniversity', 'Wide-ranging interdisciplinary curiosity.', '#7d5a9e'),
      d('Personal Life', 'Health, relationships, home and self-growth.', '#a87324'),
    ],
  },
  {
    id: 'business',
    name: 'Business & Finance',
    tagline: 'Founders, managers and analysts',
    description: 'Enterprise, money, marketing, operations and the leadership habits that hold it together.',
    emoji: '📈',
    disciplines: [
      d('Entrepreneurship', 'Ideas, validation, launches and resilience.', '#c56b93'),
      d('Finance & Accounting', 'Numbers, cash flow, reporting and planning.', '#a87324'),
      d('Marketing', 'Positioning, storytelling, channels and growth.', '#cc7d5e'),
      d('Operations', 'Processes, projects, quality and delivery.', '#5574b8'),
      d('Strategy & Leadership', 'Direction, decisions, teams and change.', '#7d5a9e'),
      d('Negotiation', 'Deals, influence and difficult conversations.', '#596a99'),
      d('Economics', 'Markets, incentives and the wider picture.', '#3f8b7c'),
      d('Communication', 'Writing, speaking and stakeholder trust.', '#c86a6a'),
      d('Omniversity', 'Wide-ranging interdisciplinary curiosity.', '#8a6cc4'),
      d('Personal Life', 'Health, relationships, home and self-growth.', '#5f8a74'),
    ],
  },
  {
    id: 'law',
    name: 'Law & Policy',
    tagline: 'Lawyers, diplomats and public servants',
    description: 'Legal craft, advocacy, research, ethics and international relations in one adaptable map.',
    emoji: '⚖️',
    disciplines: [
      d('Legal Reasoning', 'Cases, principles, interpretation and analysis.', '#5574b8'),
      d('Constitutional Law', 'Rights, institutions and the rule of law.', '#7d5a9e'),
      d('Contract Law', 'Formation, obligations, remedies and drafting.', '#596a99'),
      d('Advocacy', 'Written and oral argument with clarity and poise.', '#c56b93'),
      d('Research & Writing', 'Sources, citations, memos and long-form clarity.', '#3f8b7c'),
      d('Ethics', 'Professional duty, confidentiality and justice.', '#5f8a74'),
      d('Diplomacy & Policy', 'International relations, negotiation and statecraft.', '#cc7d5e'),
      d('Negotiation', 'Deals, mediation and difficult conversations.', '#c86a6a'),
      d('Omniversity', 'Wide-ranging interdisciplinary curiosity.', '#8a6cc4'),
      d('Personal Life', 'Health, relationships, home and self-growth.', '#a87324'),
    ],
  },
  {
    id: 'creative',
    name: 'Creative & Media',
    tagline: 'Writers, designers and makers',
    description: 'Craft, storytelling, design and the practical side of turning creative work into a living.',
    emoji: '🎨',
    disciplines: [
      d('Writing', 'Fiction, essays, copy and daily practice.', '#c56b93'),
      d('Visual Design', 'Composition, colour, typography and tools.', '#8a6cc4'),
      d('Photography', 'Light, framing, editing and visual stories.', '#596a99'),
      d('Music', 'Theory, instruments, production and listening.', '#7d5a9e'),
      d('Film & Storytelling', 'Structure, image, sound and narrative.', '#cc7d5e'),
      d('Crafts & Making', 'Hands-on skills, texture and materials.', '#5f8a74'),
      d('Creative Business', 'Clients, pricing, portfolios and marketing.', '#a87324'),
      d('Communication', 'Pitching, collaborating and showing your work.', '#5574b8'),
      d('Omniversity', 'Wide-ranging interdisciplinary curiosity.', '#3f8b7c'),
      d('Personal Life', 'Health, relationships, home and self-growth.', '#c86a6a'),
    ],
  },
];

export const DEFAULT_FIELD_PACK_ID = 'student';

export function getFieldPack(packId: string | undefined): FieldPack {
  return FIELD_PACKS.find((pack) => pack.id === packId) ?? FIELD_PACKS[0];
}

export function createPackDisciplines(packId: string): Discipline[] {
  const createdAt = nowIso();
  return getFieldPack(packId).disciplines.map((entry) => ({ id: makeId('disc'), ...entry, createdAt }));
}

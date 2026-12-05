import { parseMilestoneDate } from './milestones.js';

/**
 * Frozen mapping from age bracket (and generic age-unknown bracket) + gender
 * to three contrasting local portrait avatar variants per category.
 */
export const DEFAULT_AVATAR_VARIANTS = Object.freeze({
  newborn: Object.freeze({
    M: Object.freeze([
      '/images/avatars/newborn-boy.png',
      '/images/avatars/newborn-boy-v2.png',
      '/images/avatars/newborn-boy-v3.png'
    ]),
    F: Object.freeze([
      '/images/avatars/newborn-girl.png',
      '/images/avatars/newborn-girl-v2.png',
      '/images/avatars/newborn-girl-v3.png'
    ])
  }),
  youngChild: Object.freeze({
    M: Object.freeze([
      '/images/avatars/young-boy.png',
      '/images/avatars/young-boy-v2.png',
      '/images/avatars/young-boy-v3.png'
    ]),
    F: Object.freeze([
      '/images/avatars/young-girl.png',
      '/images/avatars/young-girl-v2.png',
      '/images/avatars/young-girl-v3.png'
    ])
  }),
  youngAdult: Object.freeze({
    M: Object.freeze([
      '/images/avatars/young-man.png',
      '/images/avatars/young-man-v2.png',
      '/images/avatars/young-man-v3.png'
    ]),
    F: Object.freeze([
      '/images/avatars/young-woman-v1.png',
      '/images/avatars/young-woman-v2.png',
      '/images/avatars/young-woman-v3.png'
    ])
  }),
  middleAged: Object.freeze({
    M: Object.freeze([
      '/images/avatars/middle-man.png',
      '/images/avatars/middle-man-v2.png',
      '/images/avatars/middle-man-v3.png'
    ]),
    F: Object.freeze([
      '/images/avatars/middle-woman.png',
      '/images/avatars/middle-woman-v2.png',
      '/images/avatars/middle-woman-v3.png'
    ])
  }),
  old: Object.freeze({
    M: Object.freeze([
      '/images/avatars/old-man.png',
      '/images/avatars/old-man-v2.png',
      '/images/avatars/old-man-v3.png'
    ]),
    F: Object.freeze([
      '/images/avatars/old-woman.png',
      '/images/avatars/old-woman-v2.png',
      '/images/avatars/old-woman-v3.png'
    ])
  }),
  generic: Object.freeze({
    M: Object.freeze([
      '/images/avatars/generic-male.png',
      '/images/avatars/generic-male-v2.png',
      '/images/avatars/generic-male-v3.png'
    ]),
    F: Object.freeze([
      '/images/avatars/generic-female.png',
      '/images/avatars/generic-female-v2.png',
      '/images/avatars/generic-female-v3.png'
    ])
  })
});

/**
 * Primary (first-variant) path map kept for backward compatibility.
 */
export const DEFAULT_AVATAR_PATHS = Object.freeze({
  newborn: Object.freeze({
    M: DEFAULT_AVATAR_VARIANTS.newborn.M[0],
    F: DEFAULT_AVATAR_VARIANTS.newborn.F[0]
  }),
  youngChild: Object.freeze({
    M: DEFAULT_AVATAR_VARIANTS.youngChild.M[0],
    F: DEFAULT_AVATAR_VARIANTS.youngChild.F[0]
  }),
  youngAdult: Object.freeze({
    M: DEFAULT_AVATAR_VARIANTS.youngAdult.M[0],
    F: DEFAULT_AVATAR_VARIANTS.youngAdult.F[0]
  }),
  middleAged: Object.freeze({
    M: DEFAULT_AVATAR_VARIANTS.middleAged.M[0],
    F: DEFAULT_AVATAR_VARIANTS.middleAged.F[0]
  }),
  old: Object.freeze({
    M: DEFAULT_AVATAR_VARIANTS.old.M[0],
    F: DEFAULT_AVATAR_VARIANTS.old.F[0]
  }),
  generic: Object.freeze({
    M: DEFAULT_AVATAR_VARIANTS.generic.M[0],
    F: DEFAULT_AVATAR_VARIANTS.generic.F[0]
  })
});

const YEAR_ONLY_RE = /\b(1[89]\d{2}|20\d{2})\b/;
const MIN_VALID_BIRTH_YEAR = 1800;
const MAX_VALID_AGE = 150;

/**
 * Normalizes gender values from `person.g` or `person.gender` to `'M'` | `'F'` | `null`.
 *
 * @param {object} person
 * @returns {'M' | 'F' | null}
 */
export function normalizeGender(person) {
  if (!person || typeof person !== 'object') return null;
  const raw = person.g ?? person.gender;
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'm' || cleaned === 'male') return 'M';
  if (cleaned === 'f' || cleaned === 'female') return 'F';
  return null;
}

/**
 * FNV-1a 32-bit unsigned string hash for deterministic per-person variant selection.
 *
 * @param {string} str
 * @returns {number}
 */
export function hashSeed(str) {
  let hash = 2166136261;
  const text = String(str || '');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Picks a deterministic contrasting variant from `variants` using `person.id || person.name`.
 *
 * @param {readonly string[]} variants
 * @param {object} person
 * @returns {string | null}
 */
export function pickAvatarVariant(variants, person) {
  if (!Array.isArray(variants) || variants.length === 0) return null;
  const seed = String(person?.id || person?.name || '').trim();
  if (!seed) return variants[0];
  return variants[hashSeed(seed) % variants.length];
}

/**
 * Computes a person's age in completed years from `dob`, `birthYear`, or `age`.
 * Returns `null` when no valid birth year or age is present.
 *
 * @param {object} person
 * @param {Date} [today]
 * @returns {number | null}
 */
export function computePersonAge(person, today = new Date()) {
  if (!person || typeof person !== 'object') return null;

  const baseDate = today instanceof Date && !Number.isNaN(today.getTime()) ? today : new Date();
  const currentYear = baseDate.getFullYear();
  const currentMonth = baseDate.getMonth() + 1;
  const currentDay = baseDate.getDate();

  if (typeof person.dob === 'string') {
    const rawDob = person.dob.trim();
    if (rawDob) {
      const parsed = parseMilestoneDate(rawDob);
      if (parsed && parsed.year !== null) {
        if (parsed.year < MIN_VALID_BIRTH_YEAR) return null;
        const birthdayNotYetPassed =
          currentMonth < parsed.month ||
          (currentMonth === parsed.month && currentDay < parsed.day);
        const age = currentYear - parsed.year - (birthdayNotYetPassed ? 1 : 0);
        return age >= 0 && age <= MAX_VALID_AGE ? age : null;
      }

      const yearMatch = rawDob.match(YEAR_ONLY_RE);
      if (yearMatch) {
        const year = Number(yearMatch[1]);
        if (year >= MIN_VALID_BIRTH_YEAR && year <= currentYear) {
          const age = currentYear - year;
          return age <= MAX_VALID_AGE ? age : null;
        }
        return null;
      }
    }
  }

  if (Number.isInteger(person.birthYear)) {
    if (person.birthYear >= MIN_VALID_BIRTH_YEAR && person.birthYear <= currentYear) {
      const age = currentYear - person.birthYear;
      return age <= MAX_VALID_AGE ? age : null;
    }
    return null;
  }

  if (typeof person.age === 'number' && Number.isFinite(person.age)) {
    if (person.age >= 0 && person.age <= MAX_VALID_AGE) {
      return Math.floor(person.age);
    }
    return null;
  }

  return null;
}

/**
 * Maps a non-negative integer age to a default avatar bracket key.
 *
 * @param {number | null} age
 * @returns {'newborn' | 'youngChild' | 'youngAdult' | 'middleAged' | 'old' | null}
 */
export function getAgeBracket(age) {
  if (age === null || typeof age !== 'number' || !Number.isFinite(age) || age < 0) {
    return null;
  }
  if (age <= 2) return 'newborn';
  if (age <= 17) return 'youngChild';
  if (age <= 35) return 'youngAdult';
  if (age <= 59) return 'middleAged';
  return 'old';
}

/**
 * Resolves a deterministic contrasting default avatar URL by age bracket and gender,
 * falling back to generic Male/Female portraits when age/birth year is missing or invalid,
 * and returning `null` only when gender ('M' | 'F') itself is missing or invalid.
 *
 * @param {object} person
 * @param {Date} [today]
 * @returns {string | null}
 */
export function getDefaultAvatarUrl(person, today = new Date()) {
  const gender = normalizeGender(person);
  if (!gender) {
    return null;
  }
  const age = computePersonAge(person, today);
  const bracket = getAgeBracket(age);
  const variants = bracket
    ? DEFAULT_AVATAR_VARIANTS[bracket]?.[gender]
    : DEFAULT_AVATAR_VARIANTS.generic?.[gender];
  return pickAvatarVariant(variants, person);
}

import { parseMilestoneDate } from './milestones.js';

/**
 * Frozen mapping from age bracket and gender to local portrait avatar assets.
 */
export const DEFAULT_AVATAR_PATHS = Object.freeze({
  newborn: Object.freeze({
    M: '/images/avatars/newborn-boy.png',
    F: '/images/avatars/newborn-girl.png'
  }),
  youngChild: Object.freeze({
    M: '/images/avatars/young-boy.png',
    F: '/images/avatars/young-girl.png'
  }),
  youngAdult: Object.freeze({
    M: '/images/avatars/young-man.png',
    // Temporary fallback until image-generation quota resets for a dedicated young-woman.png
    F: '/images/avatars/middle-woman.png'
  }),
  middleAged: Object.freeze({
    M: '/images/avatars/middle-man.png',
    F: '/images/avatars/middle-woman.png'
  }),
  old: Object.freeze({
    M: '/images/avatars/old-man.png',
    F: '/images/avatars/old-woman.png'
  })
});

const YEAR_ONLY_RE = /\b(1[89]\d{2}|20\d{2})\b/;
const MIN_VALID_BIRTH_YEAR = 1800;
const MAX_VALID_AGE = 150;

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
 * Resolves the age-and-gender-appropriate default avatar URL for a family member,
 * or `null` if birth year/age or gender ('M' | 'F') is missing or invalid.
 *
 * @param {object} person
 * @param {Date} [today]
 * @returns {string | null}
 */
export function getDefaultAvatarUrl(person, today = new Date()) {
  if (!person || (person.g !== 'M' && person.g !== 'F')) {
    return null;
  }
  const age = computePersonAge(person, today);
  const bracket = getAgeBracket(age);
  if (!bracket) return null;
  return DEFAULT_AVATAR_PATHS[bracket][person.g] || null;
}

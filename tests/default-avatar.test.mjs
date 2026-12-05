import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  DEFAULT_AVATAR_PATHS,
  computePersonAge,
  getAgeBracket,
  getDefaultAvatarUrl
} from '../src/utils/defaultAvatar.js';
import { isSafePhotoUrl } from '../src/data/schema.js';

const TODAY = new Date(2026, 11, 6); // 2026-12-06

test('DEFAULT_AVATAR_PATHS entries are valid safe local URLs and exist on disk', () => {
  const brackets = ['newborn', 'youngChild', 'youngAdult', 'middleAged', 'old'];
  for (const bracket of brackets) {
    for (const g of ['M', 'F']) {
      const relUrl = DEFAULT_AVATAR_PATHS[bracket]?.[g];
      assert.ok(relUrl, `Missing path for ${bracket}.${g}`);
      assert.equal(isSafePhotoUrl(relUrl), true, `Expected safe photo URL for ${relUrl}`);
      const diskPath = resolve(process.cwd(), 'public', relUrl.replace(/^\//, ''));
      assert.equal(existsSync(diskPath), true, `Expected avatar file on disk: ${diskPath}`);
      assert.ok(statSync(diskPath).size > 0, `Expected non-empty avatar file: ${diskPath}`);
    }
  }
});

test('maps all 5 age brackets for Male and Female cleanly', () => {
  assert.equal(getDefaultAvatarUrl({ g: 'M', dob: '2025-05-01' }, TODAY), '/images/avatars/newborn-boy.png');
  assert.equal(getDefaultAvatarUrl({ g: 'F', dob: '2026-01-10' }, TODAY), '/images/avatars/newborn-girl.png');

  assert.equal(getDefaultAvatarUrl({ g: 'M', dob: '2016-04-10' }, TODAY), '/images/avatars/young-boy.png');
  assert.equal(getDefaultAvatarUrl({ g: 'F', dob: '2012-08-20' }, TODAY), '/images/avatars/young-girl.png');

  assert.equal(getDefaultAvatarUrl({ g: 'M', dob: '1996-03-21' }, TODAY), '/images/avatars/young-man.png');
  assert.equal(getDefaultAvatarUrl({ g: 'F', dob: '1997-09-12' }, TODAY), DEFAULT_AVATAR_PATHS.youngAdult.F);

  assert.equal(getDefaultAvatarUrl({ g: 'M', dob: '1976-05-25' }, TODAY), '/images/avatars/middle-man.png');
  assert.equal(getDefaultAvatarUrl({ g: 'F', dob: '1973-07-18' }, TODAY), '/images/avatars/middle-woman.png');

  assert.equal(getDefaultAvatarUrl({ g: 'M', dob: '1942-08-19' }, TODAY), '/images/avatars/old-man.png');
  assert.equal(getDefaultAvatarUrl({ g: 'F', dob: '1946-03-05' }, TODAY), '/images/avatars/old-woman.png');
  assert.equal(getDefaultAvatarUrl({ g: 'M', dob: '1918-04-12' }, TODAY), '/images/avatars/old-man.png');
});

test('respects exact birthday boundaries for age bracket transitions', () => {
  const person = { g: 'F', dob: '2008-12-06' };
  // Day before 18th birthday -> 17 -> youngChild
  assert.equal(computePersonAge(person, new Date(2026, 11, 5)), 17);
  assert.equal(getAgeBracket(17), 'youngChild');
  assert.equal(getDefaultAvatarUrl(person, new Date(2026, 11, 5)), '/images/avatars/young-girl.png');

  // Exact 18th birthday -> 18 -> youngAdult
  assert.equal(computePersonAge(person, new Date(2026, 11, 6)), 18);
  assert.equal(getAgeBracket(18), 'youngAdult');
  assert.equal(getDefaultAvatarUrl(person, new Date(2026, 11, 6)), DEFAULT_AVATAR_PATHS.youngAdult.F);

  // Exact 3rd birthday boundary (2 -> newborn, 3 -> youngChild)
  const toddler = { g: 'M', dob: '2023-12-06' };
  assert.equal(getDefaultAvatarUrl(toddler, new Date(2026, 11, 5)), '/images/avatars/newborn-boy.png');
  assert.equal(getDefaultAvatarUrl(toddler, new Date(2026, 11, 6)), '/images/avatars/young-boy.png');
});

test('supports DD/MM/YYYY, YYYY-only, Month YYYY, numeric birthYear, and numeric age formats', () => {
  assert.equal(getDefaultAvatarUrl({ g: 'M', dob: '15/06/2025' }, TODAY), '/images/avatars/newborn-boy.png');
  assert.equal(getDefaultAvatarUrl({ g: 'F', dob: '1988' }, TODAY), '/images/avatars/middle-woman.png');
  assert.equal(getDefaultAvatarUrl({ g: 'M', dob: 'May 1974' }, TODAY), '/images/avatars/middle-man.png');
  assert.equal(getDefaultAvatarUrl({ g: 'F', birthYear: 2018 }, TODAY), '/images/avatars/young-girl.png');
  assert.equal(getDefaultAvatarUrl({ g: 'M', age: 67 }, TODAY), '/images/avatars/old-man.png');
});

test('returns null (generic initials card) when birth year/age or gender is missing or invalid', () => {
  assert.equal(getDefaultAvatarUrl({ id: 'p1', g: 'M' }, TODAY), null);
  assert.equal(getDefaultAvatarUrl({ id: 'p2', g: 'F', dob: '' }, TODAY), null);
  assert.equal(getDefaultAvatarUrl({ id: 'p3', g: 'F', dob: '--05-14' }, TODAY), null);
  assert.equal(getDefaultAvatarUrl({ id: 'p4', g: 'M', dob: 'invalid-date' }, TODAY), null);
  assert.equal(getDefaultAvatarUrl({ id: 'p5', g: 'M', dob: '2099-01-01' }, TODAY), null);
  assert.equal(getDefaultAvatarUrl({ id: 'p6', g: 'F', dob: '1750-01-01' }, TODAY), null);
  assert.equal(getDefaultAvatarUrl({ id: 'p7', dob: '1995-01-01' }, TODAY), null);
  assert.equal(getDefaultAvatarUrl({ id: 'p8', g: 'X', dob: '1995-01-01' }, TODAY), null);
  assert.equal(getDefaultAvatarUrl(null, TODAY), null);
});

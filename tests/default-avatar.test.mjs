import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  DEFAULT_AVATAR_PATHS,
  DEFAULT_AVATAR_VARIANTS,
  computePersonAge,
  getAgeBracket,
  getDefaultAvatarUrl,
  normalizeGender
} from '../src/utils/defaultAvatar.js';
import { isSafePhotoUrl } from '../src/data/schema.js';
import {
  loadComponent,
  renderComponentToHtml,
  closeViteServer
} from './helpers/ssr-runner.mjs';

const TODAY = new Date(2026, 11, 6); // 2026-12-06

test.after(async () => {
  await closeViteServer();
});

test('DEFAULT_AVATAR_VARIANTS covers all 6 brackets x 2 genders x 3 variants on disk', () => {
  const brackets = ['newborn', 'youngChild', 'youngAdult', 'middleAged', 'old', 'generic'];
  for (const bracket of brackets) {
    for (const g of ['M', 'F']) {
      const variants = DEFAULT_AVATAR_VARIANTS[bracket]?.[g];
      assert.equal(Array.isArray(variants), true, `Missing variants array for ${bracket}.${g}`);
      assert.equal(variants.length, 3, `Expected 3 variants for ${bracket}.${g}`);
      assert.equal(DEFAULT_AVATAR_PATHS[bracket]?.[g], variants[0]);
      for (const relUrl of variants) {
        assert.equal(isSafePhotoUrl(relUrl), true, `Expected safe photo URL for ${relUrl}`);
        const diskPath = resolve(process.cwd(), 'public', relUrl.replace(/^\//, ''));
        assert.equal(existsSync(diskPath), true, `Expected avatar file on disk: ${diskPath}`);
        assert.ok(statSync(diskPath).size > 0, `Expected non-empty avatar file: ${diskPath}`);
      }
    }
  }
});

test('resolves all 5 age brackets into their configured variant pools', () => {
  const checkBracket = (person, bracket, g) => {
    const url = getDefaultAvatarUrl(person, TODAY);
    assert.ok(
      DEFAULT_AVATAR_VARIANTS[bracket][g].includes(url),
      `Expected ${url} to be inside ${bracket}.${g} variants`
    );
  };

  checkBracket({ id: 'nb1', g: 'M', dob: '2025-05-01' }, 'newborn', 'M');
  checkBracket({ id: 'nb2', g: 'F', dob: '2026-01-10' }, 'newborn', 'F');

  checkBracket({ id: 'yc1', g: 'M', dob: '2016-04-10' }, 'youngChild', 'M');
  checkBracket({ id: 'yc2', g: 'F', dob: '2012-08-20' }, 'youngChild', 'F');

  checkBracket({ id: 'ya1', g: 'M', dob: '1996-03-21' }, 'youngAdult', 'M');
  checkBracket({ id: 'ya2', g: 'F', dob: '1997-09-12' }, 'youngAdult', 'F');

  checkBracket({ id: 'ma1', g: 'M', dob: '1976-05-25' }, 'middleAged', 'M');
  checkBracket({ id: 'ma2', g: 'F', dob: '1973-07-18' }, 'middleAged', 'F');

  checkBracket({ id: 'ol1', g: 'M', dob: '1942-08-19' }, 'old', 'M');
  checkBracket({ id: 'ol2', g: 'F', dob: '1946-03-05' }, 'old', 'F');
  checkBracket({ id: 'ol3', g: 'M', dob: '1918-04-12' }, 'old', 'M');
});

test('assigns distinct variants across siblings in the same bracket deterministically', () => {
  const urls = new Set();
  for (let i = 1; i <= 12; i += 1) {
    const person = { id: `brother_${i}`, g: 'M', dob: '1995-04-01' };
    const picked = getDefaultAvatarUrl(person, TODAY);
    assert.equal(getDefaultAvatarUrl(person, TODAY), picked, 'Same ID must pick deterministically');
    urls.add(picked);
  }
  assert.ok(urls.size >= 2, `Expected siblings to distribute across multiple variants, got ${urls.size}`);
});

test('respects exact birthday boundaries for age bracket transitions', () => {
  const person = { id: 'boundary_f', g: 'F', dob: '2008-12-06' };
  assert.equal(computePersonAge(person, new Date(2026, 11, 5)), 17);
  assert.equal(getAgeBracket(17), 'youngChild');
  assert.ok(DEFAULT_AVATAR_VARIANTS.youngChild.F.includes(getDefaultAvatarUrl(person, new Date(2026, 11, 5))));

  assert.equal(computePersonAge(person, new Date(2026, 11, 6)), 18);
  assert.equal(getAgeBracket(18), 'youngAdult');
  assert.ok(DEFAULT_AVATAR_VARIANTS.youngAdult.F.includes(getDefaultAvatarUrl(person, new Date(2026, 11, 6))));

  const toddler = { id: 'boundary_toddler', g: 'M', dob: '2023-12-06' };
  assert.ok(DEFAULT_AVATAR_VARIANTS.newborn.M.includes(getDefaultAvatarUrl(toddler, new Date(2026, 11, 5))));
  assert.ok(DEFAULT_AVATAR_VARIANTS.youngChild.M.includes(getDefaultAvatarUrl(toddler, new Date(2026, 11, 6))));
});

test('supports DD/MM/YYYY, YYYY-only, Month YYYY, numeric birthYear, and numeric age formats', () => {
  assert.ok(DEFAULT_AVATAR_VARIANTS.newborn.M.includes(getDefaultAvatarUrl({ id: 'fmt1', g: 'M', dob: '15/06/2025' }, TODAY)));
  assert.ok(DEFAULT_AVATAR_VARIANTS.middleAged.F.includes(getDefaultAvatarUrl({ id: 'fmt2', g: 'F', dob: '1988' }, TODAY)));
  assert.ok(DEFAULT_AVATAR_VARIANTS.middleAged.M.includes(getDefaultAvatarUrl({ id: 'fmt3', g: 'M', dob: 'May 1974' }, TODAY)));
  assert.ok(DEFAULT_AVATAR_VARIANTS.youngChild.F.includes(getDefaultAvatarUrl({ id: 'fmt4', g: 'F', birthYear: 2018 }, TODAY)));
  assert.ok(DEFAULT_AVATAR_VARIANTS.old.M.includes(getDefaultAvatarUrl({ id: 'fmt5', g: 'M', age: 67 }, TODAY)));
});

test('falls back to generic Male/Female avatars when birth year or age is missing/invalid, and null when gender is missing', () => {
  assert.equal(normalizeGender({ g: 'M' }), 'M');
  assert.equal(normalizeGender({ gender: 'female' }), 'F');
  assert.equal(normalizeGender({ gender: 'Male' }), 'M');
  assert.equal(normalizeGender({ g: 'X' }), null);

  assert.ok(DEFAULT_AVATAR_VARIANTS.generic.M.includes(getDefaultAvatarUrl({ id: 'p1', g: 'M' }, TODAY)));
  assert.ok(DEFAULT_AVATAR_VARIANTS.generic.F.includes(getDefaultAvatarUrl({ id: 'p2', gender: 'female', dob: '' }, TODAY)));
  assert.ok(DEFAULT_AVATAR_VARIANTS.generic.F.includes(getDefaultAvatarUrl({ id: 'p3', g: 'F', dob: '--05-14' }, TODAY)));
  assert.ok(DEFAULT_AVATAR_VARIANTS.generic.M.includes(getDefaultAvatarUrl({ id: 'p4', g: 'M', dob: 'invalid-date' }, TODAY)));
  assert.ok(DEFAULT_AVATAR_VARIANTS.generic.M.includes(getDefaultAvatarUrl({ id: 'p5', g: 'M', dob: '2099-01-01' }, TODAY)));
  assert.ok(DEFAULT_AVATAR_VARIANTS.generic.F.includes(getDefaultAvatarUrl({ id: 'p6', g: 'F', dob: '1750-01-01' }, TODAY)));

  assert.equal(getDefaultAvatarUrl({ id: 'p7', dob: '1995-01-01' }, TODAY), null);
  assert.equal(getDefaultAvatarUrl({ id: 'p8', g: 'X', dob: '1995-01-01' }, TODAY), null);
  assert.equal(getDefaultAvatarUrl(null, TODAY), null);
});

test('SSR renders garland overlay only on late members and Take photo button on editable Sheet', async () => {
  const Card = await loadComponent('src/components/Card.jsx');
  const Sheet = await loadComponent('src/components/Sheet.jsx');
  const { en } = await import('../src/i18n/en.js');
  const t = (key, arg) => (typeof en[key] === 'function' ? en[key](arg) : en[key] || key);

  const lateHtml = renderComponentToHtml(Card, {
    person: { id: 'p_late', name: 'Harish Verma', g: 'M', late: true },
    pos: { x: 0, y: 0 },
    t,
    displayName: () => 'Harish Verma'
  });
  assert.match(lateHtml, /av-garland/);
  assert.match(lateHtml, /\/images\/avatars\/generic-male/);

  const livingHtml = renderComponentToHtml(Card, {
    person: { id: 'p_live', name: 'Aarav Verma', g: 'M', late: false },
    pos: { x: 0, y: 0 },
    t,
    displayName: () => 'Aarav Verma'
  });
  assert.doesNotMatch(livingHtml, /av-garland/);

  const sheetHtml = renderComponentToHtml(Sheet, {
    id: 'p_late',
    familyIndex: {
      byId: { p_late: { id: 'p_late', name: 'Harish Verma', g: 'M', late: true } },
      spouse: {},
      parOf: () => [],
      kidsOf: () => [],
      sibsOf: () => []
    },
    t,
    lang: 'en',
    displayName: () => 'Harish Verma',
    viewer: '',
    photo: '',
    setViewer: () => {},
    close: () => {},
    open: () => {},
    patch: () => {},
    add: () => {},
    remove: () => {},
    setPhoto: () => true,
    canEdit: true
  });
  assert.match(sheetHtml, /Take photo/);
  assert.match(sheetHtml, /capture="user"/);
  assert.match(sheetHtml, /av-garland/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateTreeData } from '../src/data/schema.js';
import { INITIAL_DATA, buildFamilyIndex } from '../src/data/familyData.js';
import { computeTreeLayout } from '../src/layout/engine.js';
import { isPhotosPayloadWithinLimit } from '../src/services/treeSync.js';
import { createTranslator } from '../src/i18n/index.js';
import {
  loadComponent,
  renderComponentToHtml,
  closeViteServer
} from './helpers/ssr-runner.mjs';

test.after(async () => {
  await closeViteServer();
});

function makeValidTree(count = 3) {
  const people = [];
  for (let i = 1; i <= count; i++) {
    people.push({
      id: `p${i}`,
      name: `Person ${i}`,
      hi: `व्यक्ति ${i}`,
      g: i % 2 === 0 ? 'F' : 'M'
    });
  }
  return {
    people,
    couples: count >= 3 ? [{ h: 'p1', w: 'p2', kids: ['p3'] }] : []
  };
}

// B1: Importing a JSON backup containing `photos` object via validateTreeData & CreateTreeModal SSR/logic without TDZ crash
test('B1: JSON backup with photos validates cleanly and CreateTreeModal has no photos TDZ bug', async () => {
  const backup = {
    title: 'Verma Backup',
    data: makeValidTree(3),
    photos: {
      p1: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/'
    }
  };

  const res = validateTreeData(backup.data);
  assert.equal(res.valid, true, `Expected valid tree data, got: ${res.error}`);

  const photos =
    backup.photos && typeof backup.photos === 'object' && !Array.isArray(backup.photos)
      ? backup.photos
      : {};
  assert.equal(typeof photos.p1, 'string');
  assert.equal(isPhotosPayloadWithinLimit(photos), true);

  // Verify CreateTreeModal source does not contain the TDZ self-reference (`typeof photos`)
  const modalSource = readFileSync(resolve('src/components/CreateTreeModal.jsx'), 'utf8');
  assert.doesNotMatch(
    modalSource,
    /const\s+photos\s*=\s*parsed\.photos\s*&&\s*typeof\s+photos\b/,
    'CreateTreeModal must not reference `photos` inside its own const initializer (TDZ)'
  );

  // Verify CreateTreeModal loads and renders cleanly via SSR
  const CreateTreeModal = await loadComponent('src/components/CreateTreeModal.jsx');
  const html = renderComponentToHtml(CreateTreeModal, {
    open: true,
    onClose: () => {},
    onCreateBlank: async () => {},
    onImport: async () => {},
    user: { uid: 'u1', email: 'test@example.com' },
    onOpenAuth: () => {},
    t: createTranslator('en')
  });
  assert.match(html, /Create/i);
});

// B6: validateTreeData rejects duplicate IDs, child in two couples, ancestor cycles, >5000 entries, >900 KB payloads
test('B6: validateTreeData rejects duplicate person IDs', () => {
  const data = {
    people: [
      { id: 'dup', name: 'Alice', g: 'F' },
      { id: 'dup', name: 'Bob', g: 'M' }
    ],
    couples: []
  };
  const res = validateTreeData(data);
  assert.equal(res.valid, false);
  assert.match(res.error, /Duplicate person ID/i);
});

test('B6: validateTreeData rejects a child belonging to two couples', () => {
  const data = {
    people: [
      { id: 'p1', name: 'Parent One', g: 'M' },
      { id: 'p2', name: 'Parent Two', g: 'F' },
      { id: 'p3', name: 'Parent Three', g: 'M' },
      { id: 'p4', name: 'Parent Four', g: 'F' },
      { id: 'c1', name: 'Child One', g: 'M' }
    ],
    couples: [
      { h: 'p1', w: 'p2', kids: ['c1'] },
      { h: 'p3', w: 'p4', kids: ['c1'] }
    ]
  };
  const res = validateTreeData(data);
  assert.equal(res.valid, false);
  assert.match(res.error, /more than one couple/i);
});

test('B6: validateTreeData rejects ancestor cycles', () => {
  const data = {
    people: [
      { id: 'a', name: 'Ancestor A', g: 'M' },
      { id: 'b', name: 'Ancestor B', g: 'F' }
    ],
    couples: [
      { h: 'a', kids: ['b'] },
      { w: 'b', kids: ['a'] }
    ]
  };
  const res = validateTreeData(data);
  assert.equal(res.valid, false);
  assert.match(res.error, /cycle/i);
});

test('B6: validateTreeData rejects trees with more than 5000 entries', () => {
  const people = [];
  for (let i = 0; i < 5001; i++) {
    people.push({ id: `p${i}`, name: `Person ${i}`, g: i % 2 === 0 ? 'M' : 'F' });
  }
  const res = validateTreeData({ people, couples: [] });
  assert.equal(res.valid, false);
  assert.match(res.error, /5,000|5000/);
});

test('B6: validateTreeData rejects oversized (>900 KB) payloads', () => {
  const bigNote = 'x'.repeat(1900);
  const people = [];
  for (let i = 0; i < 520; i++) {
    people.push({
      id: `p${i}`,
      name: `Person ${i}`,
      g: i % 2 === 0 ? 'M' : 'F',
      note: bigNote
    });
  }
  const res = validateTreeData({ people, couples: [] });
  assert.equal(res.valid, false);
  assert.match(res.error, /900 KB/i);
});

// B7: computeTreeLayout 1,000-person benchmark completes within 2000ms
test('B7: computeTreeLayout 1,000-person benchmark completes within 2000ms', () => {
  const people = [];
  const couples = [];
  // Build a realistic multi-generation tree with 1,000 people
  for (let i = 0; i < 1000; i++) {
    people.push({
      id: `p${i}`,
      name: `Member ${i}`,
      hi: `सदस्य ${i}`,
      g: i % 2 === 0 ? 'M' : 'F'
    });
  }
  // Root couple p0 + p1, then chain/branch couples down the tree
  let nextChild = 2;
  for (let i = 0; i < 498 && nextChild + 1 < 1000; i += 2) {
    const kids = [];
    if (nextChild < 1000) kids.push(`p${nextChild++}`);
    if (nextChild < 1000) kids.push(`p${nextChild++}`);
    couples.push({ h: `p${i}`, w: `p${i + 1}`, kids });
  }

  const start = performance.now();
  const layout = computeTreeLayout({ people, couples }, 138, 'en', '');
  const elapsed = performance.now() - start;

  assert.ok(elapsed < 2000, `computeTreeLayout took ${elapsed.toFixed(1)}ms (expected < 2000ms)`);
  assert.equal(Object.keys(layout.pos).length, 1000);
});

// S8: INITIAL_DATA has no real Kapoor names and no children with birth dates
test('S8: INITIAL_DATA has no real Kapoor names and no children with birth dates', () => {
  const forbiddenNames = ['Raj Kapoor', 'Ranbir Kapoor', 'Raha Kapoor'];
  const allNames = INITIAL_DATA.people.map(p => p.name);

  for (const forbidden of forbiddenNames) {
    assert.ok(
      !allNames.includes(forbidden),
      `INITIAL_DATA must not include real name "${forbidden}"`
    );
  }
  assert.ok(
    !allNames.some(n => /\bKapoor\b/i.test(n)),
    'INITIAL_DATA must not include any Kapoor family names'
  );

  // Leaf-generation children (youngest generation / minors) must not have birth dates
  const parentIds = new Set();
  for (const c of INITIAL_DATA.couples) {
    if (c.h) parentIds.add(c.h);
    if (c.w) parentIds.add(c.w);
  }
  const leafChildren = INITIAL_DATA.people.filter(p => !parentIds.has(p.id));
  const recentDobChildren = INITIAL_DATA.people.filter(p => {
    if (!p.dob) return false;
    const year = parseInt(p.dob.slice(0, 4), 10);
    return year >= 2008;
  });
  assert.deepEqual(
    recentDobChildren.map(p => p.name),
    [],
    'INITIAL_DATA must not include minor birth dates (>= 2008)'
  );
  // Also verify the youngest generation (Gen 4) has no dob at all
  for (const id of ['aarav', 'diya', 'aditi', 'ishaan']) {
    const person = INITIAL_DATA.people.find(p => p.id === id);
    assert.ok(person, `Expected ${id} in INITIAL_DATA`);
    assert.equal(person.dob, undefined, `Child ${person.name} must not have a birth date`);
  }
  assert.ok(leafChildren.length > 0);
});

// B8: Card.jsx aria-label has no trailing comma when relationLabel is empty
test('B8: Card.jsx aria-label has no trailing comma when relationLabel is empty', async () => {
  const Card = await loadComponent('src/components/Card.jsx');
  const t = createTranslator('en');
  const person = { id: 'p1', name: 'Aarav Verma', hi: 'आरव वर्मा', g: 'M' };

  const htmlEmpty = renderComponentToHtml(Card, {
    person,
    pos: { x: 0, y: 0 },
    relationLabel: '',
    t,
    displayName: () => person.name
  });
  assert.match(htmlEmpty, /aria-label="Aarav Verma"/);
  assert.doesNotMatch(htmlEmpty, /aria-label="Aarav Verma,\s*"/);

  const htmlWithRelation = renderComponentToHtml(Card, {
    person,
    pos: { x: 0, y: 0 },
    relationLabel: 'Father',
    t,
    displayName: () => person.name
  });
  assert.match(htmlWithRelation, /aria-label="Aarav Verma, Father"/);
});

test('Security: isSafePhotoUrl & sanitizePhotosMap block SVG/script payloads and prototype keys', async () => {
  const { isSafePhotoUrl, sanitizePhotosMap } = await import('../src/data/schema.js');

  assert.equal(isSafePhotoUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isSafePhotoUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafePhotoUrl('data:image/webp;base64,UklGRh4='), true);
  assert.equal(isSafePhotoUrl('/images/tree-logo.png'), true);
  assert.equal(isSafePhotoUrl('https://firebasestorage.googleapis.com/v0/b/app/o/pic.jpg'), true);

  assert.equal(isSafePhotoUrl('data:image/svg+xml,<svg onload=alert(1)>'), false);
  assert.equal(isSafePhotoUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafePhotoUrl('javascript:alert(1)'), false);
  assert.equal(isSafePhotoUrl('https://evil.example.com/tracker.png'), false);

  const dirtyPhotos = Object.create(null);
  dirtyPhotos.p1 = 'data:image/png;base64,iVBORw0KGgo=';
  dirtyPhotos.p2 = 'data:image/svg+xml;base64,PHN2Zz4=';
  dirtyPhotos['constructor'] = 'data:image/png;base64,bad';
  dirtyPhotos['prototype'] = 'data:image/png;base64,bad';
  Object.defineProperty(dirtyPhotos, '__proto__', {
    value: 'data:image/png;base64,bad',
    enumerable: true
  });

  const clean = sanitizePhotosMap(dirtyPhotos);
  assert.equal(clean.p1, 'data:image/png;base64,iVBORw0KGgo=');
  assert.equal(clean.p2, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(clean, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(clean, 'constructor'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(clean, 'prototype'), false);
});

test('Security: validateTreeData rejects prototype-pollution IDs and oversized fields', async () => {
  const { validateTreeData } = await import('../src/data/schema.js');

  const protoIdTree = {
    people: [{ id: '__proto__', name: 'Evil', g: 'M' }],
    couples: []
  };
  assert.equal(validateTreeData(protoIdTree).valid, false);

  const longCityTree = {
    people: [{ id: 'p1', name: 'Valid Name', g: 'M', city: 'X'.repeat(200) }],
    couples: []
  };
  assert.equal(validateTreeData(longCityTree).valid, false);
});

test('Photo compression: uses fast createImageBitmap path and rejects cleanly on decode timeouts', async () => {
  const { isHeicFile, compressPhotoFile, compressDataUrl } = await import('../src/utils/photoCompress.js');

  assert.equal(isHeicFile({ name: 'IMG_001.HEIC', type: '' }), true);
  assert.equal(isHeicFile({ name: 'photo.heif', type: 'image/heif' }), true);
  assert.equal(isHeicFile({ name: 'portrait.jpg', type: 'image/jpeg' }), false);

  // Small data URL passes through without decoding
  const tiny = 'data:image/jpeg;base64,/9j/4AAQ';
  assert.equal(await compressDataUrl(tiny, { targetBytes: 8192 }), tiny);

  const origCreateImageBitmap = globalThis.createImageBitmap;
  const origDocument = globalThis.document;
  const origImage = globalThis.Image;
  const origURL = globalThis.URL;

  try {
    let closedCalled = false;
    globalThis.createImageBitmap = async () => ({
      width: 1200,
      height: 800,
      close: () => {
        closedCalled = true;
      }
    });
    globalThis.document = {
      createElement: tag => {
        assert.equal(tag, 'canvas');
        return {
          width: 0,
          height: 0,
          getContext: () => ({
            fillStyle: '',
            fillRect: () => {},
            drawImage: () => {}
          }),
          toDataURL: (_mime, q) =>
            `data:image/jpeg;base64,${q <= 0.6 ? 'A'.repeat(120) : 'B'.repeat(9500)}`
        };
      }
    };

    const fakeFile = new Blob(['fake-jpeg-bytes'], { type: 'image/jpeg' });
    const compressed = await compressPhotoFile(fakeFile, { targetBytes: 8192 });
    assert.ok(compressed.startsWith('data:image/jpeg;base64,'));
    assert.ok(compressed.length <= 8192);
    assert.equal(closedCalled, true, 'ImageBitmap.close() must be invoked to free GPU memory');

    // Simulate stalled browser decoder (promise never resolves) and confirm timeout rejects
    globalThis.createImageBitmap = () => new Promise(() => {});
    await assert.rejects(
      () => compressPhotoFile(fakeFile, { targetBytes: 8192, timeoutMs: 40 }),
      /BITMAP_DECODE_TIMEOUT/
    );

    // Simulate stalled Image() in compressDataUrl and confirm timeout rejects
    globalThis.Image = class StalledImage {
      set src(_val) {}
    };
    const largeDataUrl = `data:image/jpeg;base64,${'X'.repeat(9000)}`;
    await assert.rejects(
      () => compressDataUrl(largeDataUrl, { targetBytes: 8192, timeoutMs: 40 }),
      /IMAGE_DECODE_TIMEOUT/
    );
  } finally {
    globalThis.createImageBitmap = origCreateImageBitmap;
    globalThis.document = origDocument;
    globalThis.Image = origImage;
    globalThis.URL = origURL;
  }
});

test('Reload persistence: cacheLocalTreeSnapshot and mergeCloudTreeWithLocalHistory preserve newly added members on reload', async () => {
  const { cacheLocalTreeSnapshot } = await import('../src/services/treeSync.js');
  const { mergeCloudTreeWithLocalHistory, recordDeletedId, clearDeletedIds } = await import('../src/utils/storage.js');

  const origWindow = globalThis.window;
  const origLocalStorage = globalThis.localStorage;
  const store = new Map();
  const mockStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  };
  globalThis.localStorage = mockStorage;
  globalThis.window = { ...(origWindow || {}), localStorage: mockStorage };

  try {
    const treeId = 'tree_friend_1';
    const user = { uid: 'u_friend', displayName: 'Friend' };

    // Cloud snapshot only has the initial root member (e.g. before subsequent saves or during 600ms debounce)
    const staleCloudData = {
      people: [{ id: 'p_root', name: 'Rohan Sharma', hi: 'रोहन शर्मा', g: 'M' }],
      couples: []
    };

    // Friend adds spouse and child locally; cacheLocalTreeSnapshot writes synchronously at 0ms
    const localEditedDoc = {
      id: treeId,
      title: 'Sharma Family Tree',
      ownerUid: 'u_friend',
      isPublic: false,
      version: 1,
      data: {
        people: [
          { id: 'p_root', name: 'Rohan Sharma', hi: 'रोहन शर्मा', g: 'M' },
          { id: 'p_wife', name: 'Priya Sharma', hi: 'प्रिया शर्मा', g: 'F' },
          { id: 'p_kid', name: 'Aarav Sharma', hi: 'आरव शर्मा', g: 'M' }
        ],
        couples: [{ h: 'p_root', w: 'p_wife', kids: ['p_kid'] }]
      },
      photos: { p_wife: 'data:image/jpeg;base64,/9j/4AAQ' },
      lang: 'en'
    };

    const cached = cacheLocalTreeSnapshot(treeId, localEditedDoc, user);
    assert.ok(cached, 'cacheLocalTreeSnapshot must succeed for tree owner');

    // Simulate page reload where subscribeToTree delivers staleCloudData first
    const merged = mergeCloudTreeWithLocalHistory(treeId, staleCloudData, {}, 'en');
    assert.equal(merged.data.people.length, 3, 'All 3 members must be preserved on reload');
    assert.ok(merged.data.people.some(p => p.id === 'p_wife'));
    assert.ok(merged.data.people.some(p => p.id === 'p_kid'));
    assert.equal(merged.data.couples.length, 1);
    assert.deepEqual(merged.data.couples[0].kids, ['p_kid']);
    assert.equal(merged.photos.p_wife, 'data:image/jpeg;base64,/9j/4AAQ');
    assert.equal(merged.viewer, '');

    // Verify intentional deletion is also respected on reload
    recordDeletedId('p_kid', treeId);
    const mergedAfterDelete = mergeCloudTreeWithLocalHistory(treeId, staleCloudData, {}, 'en');
    assert.equal(mergedAfterDelete.data.people.length, 2);
    assert.ok(!mergedAfterDelete.data.people.some(p => p.id === 'p_kid'));
    clearDeletedIds(treeId);
  } finally {
    globalThis.window = origWindow;
    globalThis.localStorage = origLocalStorage;
  }
});

test('Deduplication & Deep Merge: dedup() and deepMergeTree() preserve city and anniversary fields', async () => {
  const { dedup, deepMergeTree } = await import('../src/utils/deduplication.js');

  const dupState = {
    data: {
      people: [
        { id: 'p1', name: 'Ramesh Verma', g: 'M', dob: '1970-05-12' },
        { id: 'p1', name: 'Ramesh Verma', g: 'M', city: 'Varanasi', anniversary: '1995-11-24', note: 'Elder brother' }
      ],
      couples: []
    },
    photos: {}
  };

  const deduped = dedup(dupState);
  assert.equal(deduped.data.people.length, 1);
  assert.equal(deduped.data.people[0].dob, '1970-05-12');
  assert.equal(deduped.data.people[0].city, 'Varanasi');
  assert.equal(deduped.data.people[0].anniversary, '1995-11-24');
  assert.equal(deduped.data.people[0].note, 'Elder brother');

  const baseState = {
    data: {
      people: [{ id: 'p1', name: 'Ramesh Verma', g: 'M', city: 'Gorakhpur', anniversary: '1995-11-24' }],
      couples: []
    },
    photos: {}
  };
  const overlayState = {
    data: {
      people: [{ id: 'p1', name: 'Ramesh Verma', g: 'M', hi: 'रमेश वर्मा', city: '', anniversary: '' }],
      couples: []
    },
    photos: {}
  };

  const merged = deepMergeTree(baseState, overlayState);
  assert.equal(merged.data.people[0].hi, 'रमेश वर्मा');
  assert.equal(merged.data.people[0].city, 'Gorakhpur');
  assert.equal(merged.data.people[0].anniversary, '1995-11-24');
});

test('Milestones: parseMilestoneDate rejects impossible calendar dates and accepts valid leap/non-leap dates', async () => {
  const { parseMilestoneDate } = await import('../src/utils/milestones.js');

  assert.equal(parseMilestoneDate('2020-02-31'), null);
  assert.equal(parseMilestoneDate('2021-02-29'), null);
  assert.equal(parseMilestoneDate('2020-13-45'), null);
  assert.equal(parseMilestoneDate('2023-04-31'), null);

  assert.deepEqual(parseMilestoneDate('2020-02-29'), { year: 2020, month: 2, day: 29 });
  assert.deepEqual(parseMilestoneDate('1995-11-24'), { year: 1995, month: 11, day: 24 });
  assert.deepEqual(parseMilestoneDate('24/11/1995'), { year: 1995, month: 11, day: 24 });
  assert.deepEqual(parseMilestoneDate('--08-15'), { year: null, month: 8, day: 15 });
});

test('History Stack: pushHistorySnapshot, stepUndo, and stepRedo enforce deep snapshot isolation', async () => {
  const {
    createHistoryState,
    pushHistorySnapshot,
    stepUndo,
    stepRedo
  } = await import('../src/utils/historyStack.js');

  let history = createHistoryState();
  const liveSnapshot = {
    data: {
      people: [{ id: 'p1', name: 'Original Name', g: 'M' }],
      couples: []
    },
    photos: { p1: 'data:image/jpeg;base64,orig' }
  };

  history = pushHistorySnapshot(history, liveSnapshot);

  // Mutate liveSnapshot in place after pushing
  liveSnapshot.data.people[0].name = 'Mutated In Place';
  liveSnapshot.photos.p1 = 'data:image/jpeg;base64,mutated';

  const undoRes = stepUndo(history, liveSnapshot);
  assert.ok(undoRes);
  assert.equal(undoRes.snapshot.data.people[0].name, 'Original Name');
  assert.equal(undoRes.snapshot.photos.p1, 'data:image/jpeg;base64,orig');

  // Mutate restored snapshot in place and verify redo remains isolated
  undoRes.snapshot.data.people[0].name = 'Corrupted Restored';
  const redoRes = stepRedo(undoRes.history, undoRes.snapshot);
  assert.ok(redoRes);
  assert.equal(redoRes.snapshot.data.people[0].name, 'Mutated In Place');
  assert.equal(redoRes.snapshot.photos.p1, 'data:image/jpeg;base64,mutated');
});

test('Audit fixes: cross-device deletion non-resurrection, undo tombstone cleanup, parentless sibling groups, directional maternal row, translit & URL parsing', async () => {
  const { mergeCloudTreeWithLocalHistory, recordDeletedId, unrecordDeletedIds, clearDeletedIds } =
    await import('../src/utils/storage.js');
  const { overwriteLocalTreeCache, parseTreeJoinInput } = await import('../src/services/treeSync.js');
  const { dedup } = await import('../src/utils/deduplication.js');
  const { translitOffline } = await import('../src/i18n/translit.js');

  const origWindow = globalThis.window;
  const origLocalStorage = globalThis.localStorage;
  const store = new Map();
  const mockStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  };
  globalThis.localStorage = mockStorage;
  globalThis.window = { ...(origWindow || {}), localStorage: mockStorage };

  try {
    // 1. Synced local cache (hasUnsyncedLocalEdits: false) must NOT resurrect remote deletions
    const treeId = 'tree_sync_del';
    overwriteLocalTreeCache(treeId, {
      id: treeId,
      data: {
        people: [
          { id: 'p1', name: 'A', g: 'M' },
          { id: 'p2', name: 'Deleted Remotely', g: 'F' }
        ],
        couples: []
      },
      photos: {}
    });
    const remoteAfterDelete = { people: [{ id: 'p1', name: 'A', g: 'M' }], couples: [] };
    const mergedClean = mergeCloudTreeWithLocalHistory(treeId, remoteAfterDelete, {}, 'en');
    assert.equal(mergedClean.data.people.length, 1, 'Remote deletion must not be resurrected by synced local cache');

    // 2. Undo after delete: unrecordDeletedIds clears tombstone so person stays restored
    recordDeletedId('p2', treeId);
    unrecordDeletedIds(['p2'], treeId);
    const mergedAfterUndo = mergeCloudTreeWithLocalHistory(
      treeId,
      { people: [{ id: 'p1', name: 'A', g: 'M' }, { id: 'p2', name: 'Restored', g: 'F' }], couples: [] },
      {},
      'en'
    );
    assert.equal(mergedAfterUndo.data.people.length, 2);
    clearDeletedIds(treeId);

    // 3. Multiple distinct parentless sibling groups stay separate in dedup and validateTreeData
    const multiSibTree = {
      people: [
        { id: 'a1', name: 'A1', g: 'M' },
        { id: 'a2', name: 'A2', g: 'F' },
        { id: 'b1', name: 'B1', g: 'M' },
        { id: 'b2', name: 'B2', g: 'F' }
      ],
      couples: [
        { h: '', w: '', kids: ['a1', 'a2'] },
        { h: '', w: '', kids: ['b1', 'b2'] }
      ]
    };
    assert.equal(validateTreeData(multiSibTree).valid, true);
    const dedupedSibs = dedup({ data: multiSibTree, photos: {} });
    assert.equal(dedupedSibs.data.couples.length, 2);

    // 4. Directional layout for Arjun Verma places maternal grandparents strictly above his mother
    const dirLayout = computeTreeLayout(INITIAL_DATA, 138, 'en', 'arjun');
    const meeraPos = dirLayout.pos['meera'];
    const devrajPos = dirLayout.pos['devraj'];
    if (meeraPos && devrajPos) {
      assert.ok(devrajPos.y < meeraPos.y, 'Maternal grandfather must sit strictly above mother row');
    }

    // 5. Prototype-safe offline transliteration & bare URL parsing
    assert.equal(typeof translitOffline('constructor'), 'string');
    assert.notEqual(translitOffline('constructor'), Object.prototype.constructor);
    assert.deepEqual(parseTreeJoinInput('https://vanshvriksha.web.app/'), { treeId: '', code: '' });
  } finally {
    globalThis.window = origWindow;
    globalThis.localStorage = origLocalStorage;
  }
});

test('SEO & Post-Launch readiness: robots.txt, sitemap.xml, OG cover, GA4 init, and JSON-LD', () => {
  const robots = readFileSync(resolve(process.cwd(), 'public/robots.txt'), 'utf8');
  assert.match(robots, /Sitemap:\s*https:\/\/vanshvriksha\.web\.app\/sitemap\.xml/);
  assert.match(robots, /Allow:\s*\//);
  assert.doesNotMatch(robots, /Disallow:\s*\/\*code=/, 'Allow crawlers to read noindex meta tag on private/shared URLs');

  const sitemap = readFileSync(resolve(process.cwd(), 'public/sitemap.xml'), 'utf8');
  assert.match(sitemap, /<loc>https:\/\/vanshvriksha\.web\.app\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/vanshvriksha\.web\.app\/\?view=tree<\/loc>/);

  const securityTxt = readFileSync(resolve(process.cwd(), 'public/.well-known/security.txt'), 'utf8');
  assert.match(securityTxt, /^Contact:/m);

  const gtagInit = readFileSync(resolve(process.cwd(), 'public/gtag-init.js'), 'utf8');
  assert.match(gtagInit, /G-89GMEHC09H/);

  const ogBytes = readFileSync(resolve(process.cwd(), 'public/images/og-cover.jpg'));
  assert.ok(ogBytes.length > 10_000 && ogBytes.length < 300_000, 'OG banner should be optimized under 300KB');

  const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
  assert.match(html, /rel="canonical"\s+href="https:\/\/vanshvriksha\.web\.app\/"/);
  assert.match(html, /property="og:image"\s+content="https:\/\/vanshvriksha\.web\.app\/images\/og-cover\.jpg"/);
  assert.match(html, /googletagmanager\.com\/gtag\/js\?id=G-89GMEHC09H/);

  const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ldMatch, 'index.html must include JSON-LD structured data');
  const parsedLd = JSON.parse(ldMatch[1]);
  assert.equal(parsedLd['@context'], 'https://schema.org');
  assert.ok(Array.isArray(parsedLd['@graph']) && parsedLd['@graph'].length >= 3);
});

test('Guest sign-in prompt, ShareCodes rules, Join with Code, and pending request badge', async () => {
  const { en } = await import('../src/i18n/en.js');
  const { hi } = await import('../src/i18n/hi.js');
  for (const key of [
    'continueAsGuest',
    'welcomeAuthTitle',
    'welcomeAuthSubtitle',
    'joinWithCodeBtn',
    'membersWithAccessTitle',
    'revokeAccessBtn'
  ]) {
    assert.ok(en[key] && en[key].length > 0, `en.${key} missing`);
    assert.ok(hi[key] && hi[key].length > 0, `hi.${key} missing`);
  }

  const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.match(rules, /match \/shareCodes\/\{code\}/, 'firestore.rules must declare /shareCodes/{code}');
  assert.match(rules, /allow list:\s*if false;/, '/shareCodes/{code} must forbid list queries');
  assert.match(rules, /resource\.data\.status in \['pending', 'rejected'\]/, 'joinRequests must allow rejected resubmission');
  assert.match(rules, /'memberDirectory'/, 'private sharing rules must allow memberDirectory');

  const t = createTranslator('en');
  const AuthModal = await loadComponent('src/components/AuthModal.jsx');
  const authHtml = renderComponentToHtml(AuthModal, {
    t,
    isWelcomePrompt: true,
    onContinueAsGuest: () => {},
    onOpenJoinByCode: () => {}
  });
  assert.match(authHtml, /Continue as Guest/);
  assert.match(authHtml, /Join with Code/);
  assert.match(authHtml, /Welcome to VanshVriksha/);

  const LandingPage = await loadComponent('src/components/LandingPage.jsx');
  const landHtml = renderComponentToHtml(LandingPage, {
    t,
    lang: 'en',
    onExplore: () => {},
    onCreate: () => {},
    onJoinWithCode: () => {}
  });
  assert.match(landHtml, /Join with Code/);

  const Navbar = await loadComponent('src/components/Navbar.jsx');
  const navHtml = renderComponentToHtml(Navbar, {
    t,
    currentView: 'tree',
    activeTreeId: 't_1',
    pendingRequestCount: 3
  });
  // Share & Code (and its pending request badge) lives in Toolbar, not duplicated in Navbar
  assert.doesNotMatch(navHtml, /id="nav-btn-share"/);

  const Toolbar = await loadComponent('src/components/Toolbar.jsx');
  const toolbarHtml = renderComponentToHtml(Toolbar, {
    t,
    pendingRequestCount: 2,
    onOpenShareModal: () => {}
  });
  assert.match(toolbarHtml, /nav-badge-count/);
});

test('Camera permission policy & Sheet camera fallback SSR check', async () => {
  const firebaseCfg = JSON.parse(readFileSync(resolve(process.cwd(), 'firebase.json'), 'utf8'));
  const site = (firebaseCfg.hosting || []).find(h => h.site === 'vanshvriksha');
  assert.ok(site, 'vanshvriksha hosting site exists in firebase.json');
  const globalHeaders = (site.headers || []).find(h => h.source === '**')?.headers || [];
  const permPolicy = globalHeaders.find(h => h.key === 'Permissions-Policy')?.value || '';
  const csp = globalHeaders.find(h => h.key === 'Content-Security-Policy')?.value || '';

  assert.match(permPolicy, /camera=\(self\)/, 'Permissions-Policy must allow camera=(self)');
  assert.doesNotMatch(permPolicy, /camera=\(\)/, 'Permissions-Policy must never block camera=()');
  assert.match(csp, /media-src 'self' blob:/, 'CSP must allow media-src self blob:');

  const t = createTranslator('en');
  const familyIndex = buildFamilyIndex(INITIAL_DATA);
  const Sheet = await loadComponent('src/components/Sheet.jsx');
  const person = INITIAL_DATA.people[0];
  const sheetHtml = renderComponentToHtml(Sheet, {
    id: person.id,
    familyIndex,
    t,
    lang: 'en',
    displayName: id => familyIndex.byId[id]?.name || id,
    viewer: '',
    photo: null,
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
});

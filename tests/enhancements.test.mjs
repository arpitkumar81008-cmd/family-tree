import test from 'node:test';
import assert from 'node:assert/strict';
import { en } from '../src/i18n/en.js';
import { hi } from '../src/i18n/hi.js';
import { createTranslator } from '../src/i18n/index.js';
import { INITIAL_DATA, buildFamilyIndex } from '../src/data/familyData.js';
import { computeTreeLayout } from '../src/layout/engine.js';
import {
  loadComponent,
  renderComponentToHtml,
  closeViteServer,
  getViteServer
} from './helpers/ssr-runner.mjs';

function setupBrowserGlobals(search = '') {
  const store = new Map();
  const localStorageMock = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
    clear: () => store.clear()
  };
  globalThis.localStorage = localStorageMock;
  globalThis.window = {
    location: {
      origin: 'https://vanshvriksha.web.app',
      pathname: '/',
      search
    },
    history: {
      replaceState: () => {},
      pushState: () => {}
    },
    localStorage: localStorageMock,
    innerWidth: 1280,
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  globalThis.sessionStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
    clear: () => {}
  };
  return store;
}

test('Bilingual parity: 100% key parity between en.js and hi.js', () => {
  const enKeys = Object.keys(en);
  const hiKeys = Object.keys(hi);
  assert.deepEqual(
    enKeys.filter(k => !hiKeys.includes(k)),
    [],
    'All English keys must exist in Hindi'
  );
  assert.deepEqual(
    hiKeys.filter(k => !enKeys.includes(k)),
    [],
    'All Hindi keys must exist in English'
  );
});

test('Fictional Demo Lineage: INITIAL_DATA has fictional Verma family & in-law branches', () => {
  const names = INITIAL_DATA.people.map(p => p.name);
  assert.ok(names.some(n => n.includes('Verma')), 'Includes fictional Verma lineage members');
  assert.ok(!names.includes('Prithviraj Kapoor'), 'Must not include real Kapoor family names (S8)');
  assert.ok(INITIAL_DATA.people.length >= 20, 'Has rich multi-generation demo family');
  assert.ok(INITIAL_DATA.people.every(p => p.id && p.name && p.hi), 'All members have id, name, and Hindi name');
});

test('Tab Visibility: Navbar, MobileBottomNav, CreateTreeModal, and LandingPage respect hasPrivateTree', async () => {
  setupBrowserGlobals('');
  const t = createTranslator('en');
  const Navbar = await loadComponent('src/components/Navbar.jsx');
  const MobileBottomNav = await loadComponent('src/components/MobileBottomNav.jsx');
  const CreateTreeModal = await loadComponent('src/components/CreateTreeModal.jsx');
  const LandingPage = await loadComponent('src/components/LandingPage.jsx');

  // When hasPrivateTree === false: Home + Demo Tree + Create Your Private Tree CTA; My Private Tree hidden
  const navNoPrivate = renderComponentToHtml(Navbar, {
    currentView: 'home',
    hasPrivateTree: false,
    t,
    lang: 'en'
  });
  assert.match(navNoPrivate, /id="nav-btn-home"/);
  assert.match(navNoPrivate, /id="nav-btn-demo"/);
  assert.match(navNoPrivate, /id="nav-btn-create-private"/);
  assert.doesNotMatch(navNoPrivate, /id="nav-btn-mytree"/);

  // When hasPrivateTree === true: Home + My Private Tree; Demo Tree hidden
  const navWithPrivate = renderComponentToHtml(Navbar, {
    currentView: 'tree',
    activeTreeId: 'tree_user_1',
    hasPrivateTree: true,
    t,
    lang: 'en'
  });
  assert.match(navWithPrivate, /id="nav-btn-home"/);
  assert.match(navWithPrivate, /id="nav-btn-mytree"/);
  assert.doesNotMatch(navWithPrivate, /id="nav-btn-demo"/);
  assert.doesNotMatch(navWithPrivate, /id="nav-btn-create-private"/);

  // MobileBottomNav mirrors tab visibility
  const mobNoPrivate = renderComponentToHtml(MobileBottomNav, {
    currentView: 'home',
    hasPrivateTree: false,
    t
  });
  assert.match(mobNoPrivate, />Demo</);
  assert.match(mobNoPrivate, /mobile-nav-create-btn/);
  assert.doesNotMatch(mobNoPrivate, />My Tree</);

  const mobWithPrivate = renderComponentToHtml(MobileBottomNav, {
    currentView: 'tree',
    activeTreeId: 'tree_user_1',
    hasPrivateTree: true,
    t
  });
  assert.doesNotMatch(mobWithPrivate, />Demo</);
  assert.match(mobWithPrivate, />My Tree</);

  // CreateTreeModal hides Demo Tree entry and Reset demo section when hasPrivateTree === true
  const createWithPrivate = renderComponentToHtml(CreateTreeModal, {
    t,
    user: { uid: 'u1', email: 'u1@example.com' },
    hasPrivateTree: true,
    close: () => {}
  });
  assert.doesNotMatch(createWithPrivate, /Interactive Public Demo/);
  assert.doesNotMatch(createWithPrivate, /Reset public demo tree/);
  assert.match(createWithPrivate, /Your Families/);
  assert.match(createWithPrivate, /Public Family Trees/);
  assert.match(createWithPrivate, /ct-dir-empty/);

  // LandingPage hides Demo CTAs when hasPrivateTree === true
  const landingWithPrivate = renderComponentToHtml(LandingPage, {
    t,
    lang: 'en',
    hasPrivateTree: true,
    memberCount: INITIAL_DATA.people.length,
    generationCount: 5,
    branchCount: INITIAL_DATA.couples.length,
    onExplore: () => {},
    onCreate: () => {},
    onNavigateMyTree: () => {}
  });
  assert.doesNotMatch(landingWithPrivate, /Explore Demo Tree/);
});

test('Private URL Sharing & Access Control: token generation, URL builder, and ACCESS_DENIED guard', async () => {
  setupBrowserGlobals('');
  const server = await getViteServer();
  const treeSync = await server.ssrLoadModule('src/services/treeSync.js');
  const token = treeSync.generatePrivateShareToken(12);
  assert.equal(token.length, 12);
  assert.match(token, /^[A-Za-z0-9]+$/);

  const url = treeSync.buildPrivateShareUrl('tree_abc', token);
  assert.equal(url, 'https://vanshvriksha.web.app/?view=tree&tree=tree_abc&code=' + token);

  const privateTree = {
    id: 'tree_secret_1',
    title: 'Secret Lineage',
    isPublic: false,
    ownerUid: 'owner_1',
    shareCode: 'SECRET-TOKEN-99',
    viewerEmails: ['invited@example.com'],
    editorEmails: [],
    data: { people: [{ id: 'p1', name: 'Hidden Ancestor', g: 'M' }], couples: [] }
  };

  // Unauthenticated guest without code is denied
  assert.equal(treeSync.canUserViewTree(privateTree, null), false);
  assert.equal(treeSync.hasMatchingShareCode(privateTree), false);
  // Owner is allowed
  assert.equal(treeSync.canUserViewTree(privateTree, { uid: 'owner_1', email: 'owner@example.com' }), true);
  // Invited viewer email is allowed
  assert.equal(treeSync.canUserViewTree(privateTree, { uid: 'u2', email: 'invited@example.com' }), true);

  // After recording matching shareCode, guest access is unlocked
  treeSync.recordUnlockedShareCode(privateTree.id, 'SECRET-TOKEN-99');
  assert.equal(treeSync.hasMatchingShareCode(privateTree), true);
  assert.equal(treeSync.canUserViewTree(privateTree, null), true);
});

test('Sidebar Sub-Trees & Collapsible Canvas Containers: layout metadata and SSR rendering', async () => {
  setupBrowserGlobals('');
  const t = createTranslator('en');
  const familyIndex = buildFamilyIndex(INITIAL_DATA);
  const layout = computeTreeLayout(INITIAL_DATA, 138, 'en', '');

  assert.ok(Array.isArray(layout.subTrees), 'computeTreeLayout returns subTrees array');
  assert.ok(layout.subTrees.length >= 2, 'Kapoor lineage produces Main Lineage + In-Law sub-trees');
  const mainSubTree = layout.subTrees.find(st => st.isMain);
  assert.ok(mainSubTree, 'Main sub-tree is present');
  assert.ok(mainSubTree.memberIds.length > 0);
  assert.ok(mainSubTree.boundingBox.w > 0 && mainSubTree.boundingBox.h > 0);

  const SubTreesSidebar = await loadComponent('src/components/SubTreesSidebar.jsx');
  const html = renderComponentToHtml(SubTreesSidebar, {
    subTrees: layout.subTrees,
    collapsedSubTrees: { [mainSubTree.id]: true },
    onToggleSubTree: () => {},
    onFocusSubTree: () => {},
    onFocusMember: () => {},
    familyIndex,
    displayName: id => familyIndex.byId[id]?.name || id,
    viewer: '',
    t,
    lang: 'en',
    isOpen: true,
    onClose: () => {}
  });

  assert.match(html, /subtrees-sidebar/);
  assert.match(html, /subtree-group-header/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /aria-expanded="true"/);

  const Canvas = await loadComponent('src/components/Canvas.jsx');
  const canvasHtml = renderComponentToHtml(Canvas, {
    treeState: { data: INITIAL_DATA, photos: {}, lang: 'en', viewer: '' },
    familyIndex,
    layout,
    cardHeight: 138,
    zoom: 1,
    setZoom: () => {},
    fitView: () => {},
    searchQuery: '',
    searchMatches: new Set(),
    viewer: '',
    lang: 'en',
    t,
    displayName: id => familyIndex.byId[id]?.n || id,
    onCardClick: () => {},
    onZoom: () => {},
    onResetViewer: () => {},
    collapsedSubTrees: { [mainSubTree.id]: true },
    onToggleSubTree: () => {}
  });

  assert.match(canvasHtml, /canvas-subtree-box/);
  assert.match(canvasHtml, /canvas-subtree-header/);
});

test('Toolbar & RelationSolverModal: Find Relation button and solver modal render cleanly', async () => {
  setupBrowserGlobals('');
  const t = createTranslator('en');
  const familyIndex = buildFamilyIndex(INITIAL_DATA);
  const Toolbar = await loadComponent('src/components/Toolbar.jsx');
  const RelationSolverModal = await loadComponent('src/components/RelationSolverModal.jsx');

  const toolbarHtml = renderComponentToHtml(Toolbar, {
    viewer: '',
    setViewer: () => {},
    searchQuery: '',
    setSearchQuery: () => {},
    people: INITIAL_DATA.people,
    displayName: id => familyIndex.byId[id]?.n || id,
    t,
    lang: 'en',
    onOpenAddModal: () => {},
    onOpenRelationSolver: () => {},
    canEdit: true,
    familyIndex
  });
  assert.match(toolbarHtml, /toolbar-relation-btn/);

  const modalHtml = renderComponentToHtml(RelationSolverModal, {
    isOpen: true,
    onClose: () => {},
    familyIndex,
    people: INITIAL_DATA.people,
    lang: 'en',
    t,
    displayName: id => familyIndex.byId[id]?.n || id,
    initialOriginId: INITIAL_DATA.people[0].id,
    initialTargetId: INITIAL_DATA.people[1].id
  });
  assert.match(modalHtml, /Relationship|Find Relation/i);
});

test('Share & Code and Manage Trees controls render cleanly across Navbar, Toolbar, and LandingPage', async () => {
  setupBrowserGlobals('');
  const t = createTranslator('en');
  const familyIndex = buildFamilyIndex(INITIAL_DATA);
  const Navbar = await loadComponent('src/components/Navbar.jsx');
  const Toolbar = await loadComponent('src/components/Toolbar.jsx');
  const LandingPage = await loadComponent('src/components/LandingPage.jsx');

  const navHtml = renderComponentToHtml(Navbar, {
    currentView: 'tree',
    activeTreeId: 'tree_user_1',
    hasPrivateTree: true,
    t,
    lang: 'en'
  });
  assert.match(navHtml, /id="nav-btn-manage-trees"/);
  assert.match(navHtml, /Manage Trees/);
  assert.doesNotMatch(navHtml, /id="nav-btn-share"/);
  assert.match(navHtml, /nav-tab-glider/);

  const toolbarHtml = renderComponentToHtml(Toolbar, {
    viewer: '',
    setViewer: () => {},
    searchQuery: '',
    setSearchQuery: () => {},
    people: INITIAL_DATA.people,
    displayName: id => familyIndex.byId[id]?.name || id,
    t,
    lang: 'en',
    onOpenAddModal: () => {},
    onOpenRelationSolver: () => {},
    onOpenShareModal: () => {},
    onOpenTreesModal: () => {},
    canEdit: true
  });
  assert.match(toolbarHtml, /id="toolbar-share-btn"/);
  assert.match(toolbarHtml, /Share &amp; Code/);
  assert.match(toolbarHtml, /id="toolbar-trees-btn"/);
  assert.match(toolbarHtml, /Manage Trees/);

  const landingHtml = renderComponentToHtml(LandingPage, {
    t,
    lang: 'en',
    hasPrivateTree: true,
    memberCount: INITIAL_DATA.people.length,
    generationCount: 5,
    branchCount: INITIAL_DATA.couples.length,
    onExplore: () => {},
    onCreate: () => {},
    onNavigateMyTree: () => {}
  });
  assert.match(landingHtml, /Manage Trees/);
});

test('UnifiedSearch: renders Mode 1 person search, viewer perspective chip, and Find Relation trigger', async () => {
  setupBrowserGlobals('');
  const t = createTranslator('en');
  const familyIndex = buildFamilyIndex(INITIAL_DATA);
  const UnifiedSearch = await loadComponent('src/components/UnifiedSearch.jsx');

  const html = renderComponentToHtml(UnifiedSearch, {
    variant: 'toolbar',
    lang: 'en',
    people: INITIAL_DATA.people,
    relations: INITIAL_DATA.couples,
    familyIndex,
    viewer: INITIAL_DATA.people[0].id,
    onSetViewer: () => {},
    onSelectPerson: () => {},
    onHighlightPath: () => {},
    t
  });

  assert.match(html, /data-tour-target="search"/);
  assert.match(html, /toolbar-relation-btn/);
  assert.match(html, /Relations from:/);
  assert.ok(html.includes(INITIAL_DATA.people[0].name), 'Shows active viewer name in perspective chip');
});

test('CreateTreeModal: consolidates Backup, splits Your Families vs Public Family Trees, and hides Demo Reset for signed-in users', async () => {
  setupBrowserGlobals('');
  const t = createTranslator('en');
  const CreateTreeModal = await loadComponent('src/components/CreateTreeModal.jsx');

  const signedInHtml = renderComponentToHtml(CreateTreeModal, {
    t,
    user: { uid: 'u1', email: 'u1@example.com' },
    hasPrivateTree: true,
    onExportJson: () => {},
    onCopyJson: () => {},
    backupNotice: 'Backup downloaded.',
    close: () => {}
  });

  assert.match(signedInHtml, /Family Trees Directory/);
  assert.match(signedInHtml, /Your Families/);
  assert.match(signedInHtml, /Public Family Trees/);
  assert.doesNotMatch(signedInHtml, /Open any public tree below to explore its lineage without signing in/);
  assert.match(signedInHtml, /Import \/ Export Backup/);
  assert.match(signedInHtml, /Download JSON/);
  assert.match(signedInHtml, /Copy JSON/);
  assert.match(signedInHtml, /Backup downloaded\./);
  assert.match(signedInHtml, /role="tooltip"/);
  assert.doesNotMatch(signedInHtml, /Reset public demo tree/);

  const guestHtml = renderComponentToHtml(CreateTreeModal, {
    t,
    user: null,
    hasPrivateTree: false,
    onRestore: () => {},
    close: () => {}
  });
  assert.match(guestHtml, /Reset public demo tree/);
});

test('SpotlightTutorial: renders Welcome prompt with Start Tour & Skip Tutorial, and tour phase step counter', async () => {
  setupBrowserGlobals('');
  const t = createTranslator('en');
  const SpotlightTutorial = await loadComponent('src/components/SpotlightTutorial.jsx');

  const promptHtml = renderComponentToHtml(SpotlightTutorial, {
    isOpen: true,
    phase: 'prompt',
    onStartTour: () => {},
    onClose: () => {},
    lang: 'en',
    t
  });
  assert.match(promptHtml, /Start Tour/);
  assert.match(promptHtml, /Skip Tutorial/);

  const tourHtml = renderComponentToHtml(SpotlightTutorial, {
    isOpen: true,
    phase: 'tour',
    onStartTour: () => {},
    onClose: () => {},
    lang: 'en',
    t
  });
  assert.match(tourHtml, /1 \/ 5/);
  assert.match(tourHtml, /Skip tutorial/);
  assert.match(tourHtml, /Unified Search/);
});

test('LandingPage: removes hero-lede, features-tabs-box, and UnifiedSearch; renders hero showcase image, HelpTooltip, and narrated video', async () => {
  setupBrowserGlobals('');
  const t = createTranslator('en');
  const LandingPage = await loadComponent('src/components/LandingPage.jsx');

  const html = renderComponentToHtml(LandingPage, {
    t,
    lang: 'en',
    hasPrivateTree: false,
    memberCount: INITIAL_DATA.people.length,
    generationCount: 5,
    branchCount: INITIAL_DATA.couples.length,
    onExplore: () => {},
    onCreate: () => {},
    onNavigateMyTree: () => {},
    onJoinWithCode: () => {}
  });

  assert.doesNotMatch(html, /class="hero-lede"/);
  assert.doesNotMatch(html, /features-tabs-box/);
  assert.doesNotMatch(html, /demo-video-highlights/);
  assert.doesNotMatch(html, /unified-search/);
  assert.match(html, /vv-tooltip-trigger/);
  assert.match(html, /\/images\/hero-lineage-showcase\.png/);
  assert.match(html, /\/images\/features\/feat-lineage\.jpg/);
  assert.match(html, /\/media\/vanshvriksha-tutorial-narrated\.mp4/);
  assert.match(html, /\/media\/vanshvriksha-tutorial-narrated\.webm/);
});

test('Round 2 UX: HelpTooltip, MobileBottomNav sliding glider, CreateTreeModal sliding glider, and Canvas single-row toolbarSlot + YouTube fullscreen icon', async () => {
  setupBrowserGlobals('');
  const t = createTranslator('en');
  const familyIndex = buildFamilyIndex(INITIAL_DATA);
  const layout = computeTreeLayout(INITIAL_DATA, 138, 'en', '');
  const HelpTooltip = await loadComponent('src/components/HelpTooltip.jsx');
  const MobileBottomNav = await loadComponent('src/components/MobileBottomNav.jsx');
  const CreateTreeModal = await loadComponent('src/components/CreateTreeModal.jsx');
  const Canvas = await loadComponent('src/components/Canvas.jsx');

  const tipHtml = renderComponentToHtml(HelpTooltip, {
    text: 'Helpful explanation',
    label: 'More info'
  });
  assert.match(tipHtml, /vv-tooltip-trigger/);
  assert.match(tipHtml, /role="tooltip"/);
  assert.match(tipHtml, /Helpful explanation/);

  const mobHtml = renderComponentToHtml(MobileBottomNav, {
    currentView: 'home',
    hasPrivateTree: false,
    t
  });
  assert.match(mobHtml, /mobile-nav-glider/);

  const modalHtml = renderComponentToHtml(CreateTreeModal, {
    t,
    user: { uid: 'u1', email: 'u1@example.com' },
    hasPrivateTree: true,
    close: () => {}
  });
  assert.match(modalHtml, /ct-seg-glider/);

  const canvasHtml = renderComponentToHtml(Canvas, {
    treeState: { data: INITIAL_DATA, photos: {}, lang: 'en', viewer: '' },
    familyIndex,
    layout,
    cardHeight: 138,
    zoom: 1,
    setZoom: () => {},
    fitView: () => {},
    searchQuery: '',
    searchMatches: [],
    viewer: '',
    lang: 'en',
    t,
    displayName: id => familyIndex.byId[id]?.name || id,
    onCardClick: () => {},
    onZoom: () => {},
    onResetViewer: () => {},
    toolbarSlot: 'INLINE_TOOLBAR_MARKER'
  });
  assert.match(canvasHtml, /canvas-topbar-center/);
  assert.match(canvasHtml, /INLINE_TOOLBAR_MARKER/);
  assert.match(canvasHtml, /canvas-fullscreen-toggle/);
  assert.doesNotMatch(canvasHtml, /<span>Full screen<\/span>/);
  assert.match(canvasHtml, /aria-label="Enter full screen"/);
});

test.after(async () => {
  await closeViteServer();
});

import React, { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react';
import {
  loadInitialTreeState,
  saveTreeState,
  mergeCloudTreeWithLocalHistory,
  recordDeletedId,
  unrecordDeletedIds,
  clearDeletedIds,
  getStoredLanguage,
  setStoredLanguage,
  loadSavedCanvasZoom,
  saveCanvasZoom,
  loadSavedCanvasPan,
  saveCanvasPan,
  clampCanvasZoom,
  getLastPrivateTreeId,
  setLastPrivateTreeId,
  clearLastPrivateTreeId
} from './utils/storage.js';
import { buildFamilyIndex, INITIAL_DATA } from './data/familyData.js';
import { createTranslator } from './i18n/index.js';
import { computeTreeLayout } from './layout/engine.js';
import { dedup } from './utils/deduplication.js';
import { transliterateToHindi } from './i18n/translit.js';

import Navbar from './components/Navbar.jsx';
import HeirloomBackdrop from './components/HeirloomBackdrop.jsx';
import LandingPage from './components/LandingPage.jsx';
import Breadcrumbs from './components/Breadcrumbs.jsx';
import MobileBottomNav from './components/MobileBottomNav.jsx';
import {
  LOCAL_AUTH_KEY,
  loadLocalAuthUser,
  saveLocalAuthUser
} from './utils/authStorage.js';
import { subscribeToAuth, signOutUser, isFirebaseConfigured } from './services/firebase.js';
import { promptGoogleOneTap, cancelGoogleOneTap } from './services/googleOneTap.js';
import {
  getTreeIdFromUrl,
  setTreeIdInUrl,
  parseViewStateFromUrl,
  syncUrlWithViewState,
  subscribeToTree,
  listAvailableTrees,
  createUserTree,
  saveUserTree,
  cacheLocalTreeSnapshot,
  overwriteLocalTreeCache,
  canUserEditTree,
  isPhotosPayloadWithinLimit,
  findTreeByShareCode,
  recordUnlockedShareCode,
  generatePrivateShareToken,
  updateTreeSharingSettings,
  buildPrivateShareUrl,
  getApproveRequesterFromUrl,
  getShareCodeFromUrl,
  submitJoinRequest,
  subscribeMyJoinRequest,
  subscribePendingJoinRequests
} from './services/treeSync.js';
import { sendOwnerJoinRequestEmail } from './services/joinNotifications.js';
import { recordAppMetric } from './services/analyticsStats.js';
import { compactPhotosMap } from './utils/photoCompress.js';
import {
  createHistoryState,
  pushHistorySnapshot,
  stepUndo,
  stepRedo
} from './utils/historyStack.js';
import { downloadTreePng, printTreePoster } from './utils/treeExportImage.js';
import Toolbar from './components/Toolbar.jsx';
import HelpModal from './components/HelpModal.jsx';
import SpotlightTutorial from './components/SpotlightTutorial.jsx';
import OnboardingToast from './components/OnboardingToast.jsx';
import { solveComplexRelation } from './utils/kinship.js';

const Canvas = lazy(() => import('./components/Canvas.jsx'));
const Sheet = lazy(() => import('./components/Sheet.jsx'));
const AddModal = lazy(() => import('./components/AddModal.jsx'));
const RelationSolverModal = lazy(() => import('./components/RelationSolverModal.jsx'));
const CreateTreeModal = lazy(() => import('./components/CreateTreeModal.jsx'));
const ShareTreeModal = lazy(() => import('./components/ShareTreeModal.jsx'));
const AuthModal = lazy(() => import('./components/AuthModal.jsx'));
const AdminPanel = lazy(() => import('./components/AdminPanel.jsx'));
const MilestonesModal = lazy(() => import('./components/MilestonesModal.jsx'));

export function App() {
  const [treeState, setTreeState] = useState(() => {
    const initial = loadInitialTreeState();
    const storedLang = getStoredLanguage("en");
    return {
      ...initial,
      lang: storedLang || initial.lang || "en"
    };
  });

  // Settings & Accessibility
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("gupta_theme") || "system";
    } catch {
      return "system";
    }
  });

  const [textSize, setTextSize] = useState(() => {
    try {
      return localStorage.getItem("gupta_text_size") || "normal";
    } catch {
      return "normal";
    }
  });

  const [contrast, setContrast] = useState(() => {
    try {
      return localStorage.getItem("gupta_contrast") || "normal";
    } catch {
      return "normal";
    }
  });

  const [motion, setMotion] = useState(() => {
    try {
      return localStorage.getItem("gupta_motion") || "normal";
    } catch {
      return "normal";
    }
  });

  const [viewportMode, setViewportMode] = useState(() => {
    try {
      return localStorage.getItem("gupta_viewport_mode") || "auto";
    } catch {
      return "auto";
    }
  });

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [currentView, setCurrentView] = useState(() => parseViewStateFromUrl().view);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [user, setUser] = useState(() => (isFirebaseConfigured() ? null : loadLocalAuthUser()));
  const [authResolved, setAuthResolved] = useState(() => !isFirebaseConfigured());
  const [isWelcomeAuth, setIsWelcomeAuth] = useState(false);
  const [activeTreeId, setActiveTreeId] = useState(() => parseViewStateFromUrl().treeId);
  const [activeTreeMeta, setActiveTreeMeta] = useState(null);
  const [userPrivateTreeId, setUserPrivateTreeId] = useState(() => getLastPrivateTreeId() || "");
  const [treeAccessDenied, setTreeAccessDenied] = useState(false);
  const [loadingTree, setLoadingTree] = useState(false);
  const [treeLoadError, setTreeLoadError] = useState(false);
  const [treeRetryCount, setTreeRetryCount] = useState(0);
  const [saveError, setSaveError] = useState(false);
  const [pendingShareCode, setPendingShareCode] = useState(() => getShareCodeFromUrl());
  const [pendingShareTreeTitle, setPendingShareTreeTitle] = useState("");
  const [pendingJoinCodeAfterAuth, setPendingJoinCodeAfterAuth] = useState("");
  const [shareModalFocusJoinCode, setShareModalFocusJoinCode] = useState(false);
  const [lockedCodeInput, setLockedCodeInput] = useState(() => getShareCodeFromUrl());
  const [lockedCodeError, setLockedCodeError] = useState("");
  const [approveRequesterUid, setApproveRequesterUid] = useState(() => getApproveRequesterFromUrl());
  const [myJoinRequest, setMyJoinRequest] = useState(null);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [requestRole, setRequestRole] = useState("viewer");
  const [requestNote, setRequestNote] = useState("");
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestMsg, setRequestMsg] = useState("");
  const [requestNotifyLinks, setRequestNotifyLinks] = useState(null);

  // Search & Navigation
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSearchIndex, setActiveSearchIndex] = useState(0);
  const [activeTab, setActiveTab] = useState("rel");
  const [selectedPersonId, setSelectedPersonId] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [isRelationSolverOpen, setIsRelationSolverOpen] = useState(false);
  const [isMilestonesOpen, setIsMilestonesOpen] = useState(false);
  const [highlightedPathIds, setHighlightedPathIds] = useState([]);
  const [highlightedPathLabel, setHighlightedPathLabel] = useState("");
  const [backupNotice, setBackupNotice] = useState("");
  const [spotlightState, setSpotlightState] = useState({ isOpen: false, phase: "prompt" });
  const [historyState, setHistoryState] = useState(() => createHistoryState());
  const [collapsedSubTrees, setCollapsedSubTrees] = useState({});
  const [showGuideBanner, setShowGuideBanner] = useState(() => {
    try {
      return !localStorage.getItem("gupta_hide_guide");
    } catch {
      return true;
    }
  });

  const [zoom, setZoom] = useState(() => loadSavedCanvasZoom(1));
  const [cardHeight, setCardHeight] = useState(138);

  const previousActiveElement = useRef(null);
  const isLocalMutationRef = useRef(false);
  const historyRef = useRef(historyState);
  historyRef.current = historyState;
  const treeStateRef = useRef(treeState);
  treeStateRef.current = treeState;
  const activeTreeMetaRef = useRef(null);
  const autoLoadedUidRef = useRef(null);
  const saveTimerRef = useRef(null);
  const pendingSaveRef = useRef(null);
  const pendingTourOnTreeOpenRef = useRef(false);
  const backupNoticeTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (backupNoticeTimerRef.current) {
        clearTimeout(backupNoticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    activeTreeMetaRef.current = activeTreeMeta;
  }, [activeTreeMeta]);

  // Synchronize state with browser Back/Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const { view, treeId } = parseViewStateFromUrl();
      setCurrentView(view);
      setActiveTreeId(treeId);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Synchronize URL with active view and tree state
  useEffect(() => {
    syncUrlWithViewState(currentView, activeTreeId);
  }, [currentView, activeTreeId]);

  // Dynamic document title & search-engine privacy guard (noindex private trees)
  useEffect(() => {
    if (typeof document === "undefined") return;
    const activeLang = treeState.lang;
    const brand = activeLang === "hi" ? "वंशवृक्ष (VanshVriksha)" : "VanshVriksha";
    if (currentView === "home") {
      document.title =
        activeLang === "hi"
          ? "वंशवृक्ष — द्विभाषी पारिवारिक वंश वृक्ष"
          : "VanshVriksha — Bilingual Family Tree";
    } else if (activeTreeId) {
      const treeTitle = (activeTreeMeta?.title || "").trim();
      document.title = treeTitle ? `${treeTitle} — ${brand}` : brand;
    } else {
      document.title =
        activeLang === "hi"
          ? `वर्मा परिवार वंश (डेमो) — ${brand}`
          : `The Verma Family Lineage — ${brand}`;
    }

    const hasRestrictedParam =
      typeof window !== "undefined" && /[?&](code|approve|admin)=/i.test(window.location.search);
    const isConfirmedPublicCustomTree = Boolean(
      activeTreeId &&
        activeTreeMeta &&
        activeTreeMeta.id === activeTreeId &&
        activeTreeMeta.isPublic === true
    );
    const shouldNoIndex = Boolean(
      hasRestrictedParam || (activeTreeId && !isConfirmedPublicCustomTree)
    );
    let robotsMeta = document.querySelector('meta[name="robots"]');
    if (!robotsMeta) {
      robotsMeta = document.createElement("meta");
      robotsMeta.setAttribute("name", "robots");
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute(
      "content",
      shouldNoIndex ? "noindex, nofollow" : "index, follow, max-image-preview:large, max-snippet:-1"
    );
  }, [currentView, activeTreeId, activeTreeMeta, treeState.lang]);

  // Record a page view once per browser session for aggregate analytics
  useEffect(() => {
    try {
      if (sessionStorage.getItem("vv_pv_recorded")) return;
      sessionStorage.setItem("vv_pv_recorded", "1");
    } catch {}
    recordAppMetric("pageViews", { view: currentView });
  }, []);

  // Preserve last active private tree ID across view switches
  const activeTreeIdRef = useRef(activeTreeId);
  activeTreeIdRef.current = activeTreeId;
  useEffect(() => {
    if (activeTreeId && activeTreeId.trim() !== "") {
      setLastPrivateTreeId(activeTreeId.trim());
    }
  }, [activeTreeId]);

  // Subscribe to Firebase Auth state (single source of truth when Firebase is configured)
  useEffect(() => {
    if (!isFirebaseConfigured()) {
      setAuthResolved(true);
      const onStorage = e => {
        if (e.key === LOCAL_AUTH_KEY) {
          setUser(loadLocalAuthUser());
        }
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    }
    return subscribeToAuth(fbUser => {
      setUser(fbUser);
      saveLocalAuthUser(fbUser);
      setAuthResolved(true);
      if (fbUser) {
        setIsWelcomeAuth(false);
      }
    });
  }, []);

  // Welcome Sign-In prompt only when a guest opens a private shared invite link or pending access code
  useEffect(() => {
    if (typeof window === "undefined" || !authResolved || user || !isFirebaseConfigured()) return;
    const isPrivateInviteLink = Boolean(
      (activeTreeId && activeTreeId !== "tree_demo_sharma") || pendingShareCode
    );
    if (!isPrivateInviteLink) return;
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem("vv_guest_dismissed") === "1";
    } catch {}
    if (!dismissed && !isCreateOpen && !isShareOpen) {
      setIsWelcomeAuth(true);
      setIsAuthOpen(true);
    }
  }, [authResolved, user, activeTreeId, pendingShareCode, isCreateOpen, isShareOpen]);

  // Non-blocking Google One Tap Sign-In prompt for signed-out guests
  useEffect(() => {
    if (typeof window === "undefined" || !authResolved || !isFirebaseConfigured()) return undefined;
    if (user || isAuthOpen || isCreateOpen || isShareOpen) {
      cancelGoogleOneTap();
      return undefined;
    }
    const timer = setTimeout(() => {
      promptGoogleOneTap({
        onSuccess: () => {
          setIsWelcomeAuth(false);
          setIsAuthOpen(false);
        }
      });
    }, 900);
    return () => {
      clearTimeout(timer);
      cancelGoogleOneTap();
    };
  }, [authResolved, user, isAuthOpen, isCreateOpen, isShareOpen]);

  const hasPrivateTree = Boolean(
    user &&
      ((activeTreeId && activeTreeId !== "tree_demo_sharma" && !treeAccessDenied) ||
        userPrivateTreeId)
  );

  // Reset collapsed sub-trees when switching trees
  useEffect(() => {
    setCollapsedSubTrees({});
  }, [activeTreeId]);

  // Guard demo view when user already has a private tree
  useEffect(() => {
    if (hasPrivateTree && currentView === "tree" && !activeTreeId) {
      handleNavigateMyTree();
    }
  }, [hasPrivateTree, currentView, activeTreeId]);

  // Automatically load the signed-in user's private or shared family tree ONCE on sign-in
  useEffect(() => {
    if (!user?.uid) {
      autoLoadedUidRef.current = null;
      return;
    }
    if (autoLoadedUidRef.current === user.uid) return;
    autoLoadedUidRef.current = user.uid;

    let cancelled = false;
    let settled = false;
    listAvailableTrees(user)
      .then(trees => {
        settled = true;
        if (cancelled) return;
        const emailLower = user.email ? String(user.email).trim().toLowerCase() : "";
        const privateOwnedOrShared =
          trees.find(tr => tr.ownerUid === user.uid && tr.isPublic === false) ||
          trees.find(tr => tr.ownerUid === user.uid && tr.id !== "tree_demo_sharma") ||
          trees.find(
            tr =>
              tr.id !== "tree_demo_sharma" &&
              (canUserEditTree(tr, user) ||
                (emailLower &&
                  Array.isArray(tr.viewerEmails) &&
                  tr.viewerEmails.some(e => String(e).trim().toLowerCase() === emailLower)))
          );
        if (privateOwnedOrShared) {
          setUserPrivateTreeId(privateOwnedOrShared.id);
          setLastPrivateTreeId(privateOwnedOrShared.id);
          if (currentView !== "home" && !activeTreeId) {
            isLocalMutationRef.current = false;
            setTreeAccessDenied(false);
            setActiveTreeId(privateOwnedOrShared.id);
            setActiveTreeMeta(privateOwnedOrShared);
            setTreeIdInUrl(privateOwnedOrShared.id);
            if (privateOwnedOrShared.data?.people) {
              const merged = mergeCloudTreeWithLocalHistory(
                privateOwnedOrShared.id,
                privateOwnedOrShared.data,
                privateOwnedOrShared.photos || {},
                privateOwnedOrShared.lang
              );
              const hasUnsyncedLocalAdditions =
                merged.data.people.length > (privateOwnedOrShared.data.people.length || 0) ||
                (merged.data.couples?.length || 0) > (privateOwnedOrShared.data.couples?.length || 0);
              isLocalMutationRef.current = hasUnsyncedLocalAdditions;
              setTreeState(prev => ({
                ...prev,
                data: merged.data,
                photos: merged.photos,
                lang: getStoredLanguage(merged.lang || prev.lang),
                viewer: ""
              }));
            }
          }
        }
      })
      .catch(() => {
        settled = true;
      });
    return () => {
      cancelled = true;
      if (!settled) {
        autoLoadedUidRef.current = null;
      }
    };
  }, [user, activeTreeId, currentView]);

  // Subscribe to shared/custom tree when ?tree=<id> is active
  useEffect(() => {
    if (!activeTreeId) {
      setActiveTreeMeta(null);
      setTreeAccessDenied(false);
      setLoadingTree(false);
      setTreeLoadError(false);
      return;
    }
    if (!activeTreeMetaRef.current || activeTreeMetaRef.current.id !== activeTreeId) {
      setLoadingTree(true);
    }
    setTreeLoadError(false);
    setTreeAccessDenied(false);

    let settled = false;
    const timeoutId = setTimeout(() => {
      if (!settled) {
        setLoadingTree(false);
        setTreeLoadError(true);
      }
    }, 10000);

    const unsubscribe = subscribeToTree(
      activeTreeId,
      docData => {
        settled = true;
        clearTimeout(timeoutId);
        setLoadingTree(false);
        setTreeLoadError(false);
        setTreeAccessDenied(false);
        setActiveTreeMeta(docData);
        if (docData?.data?.people) {
          const merged = mergeCloudTreeWithLocalHistory(
            activeTreeId,
            docData.data,
            docData.photos || {},
            docData.lang
          );
          const hasUnsyncedLocalAdditions =
            merged.data.people.length > (docData.data.people.length || 0) ||
            (merged.data.couples?.length || 0) > (docData.data.couples?.length || 0);
          if (!hasUnsyncedLocalAdditions) {
            overwriteLocalTreeCache(activeTreeId, docData);
          }
          isLocalMutationRef.current = hasUnsyncedLocalAdditions;
          setTreeState(prev => ({
            ...prev,
            data: merged.data,
            photos: merged.photos,
            lang: getStoredLanguage(merged.lang || prev.lang),
            viewer: ""
          }));
        }
      },
      err => {
        settled = true;
        clearTimeout(timeoutId);
        setLoadingTree(false);
        if (err?.code === "ACCESS_DENIED") {
          setActiveTreeMeta(null);
          setTreeAccessDenied(true);
          setTreeLoadError(false);
          return;
        }
        setActiveTreeMeta(null);
        setTreeAccessDenied(false);
        setTreeLoadError(true);
      },
      { user }
    );

    return () => {
      settled = true;
      clearTimeout(timeoutId);
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [activeTreeId, user, treeRetryCount]);

  const executeCloudSave = useCallback(async (targetTreeId, payload, targetUser) => {
    try {
      const ok = await saveUserTree(targetTreeId, payload, targetUser);
      if (ok && activeTreeMetaRef.current && activeTreeMetaRef.current.id === targetTreeId) {
        const nextVer = (Number(activeTreeMetaRef.current.version) || 0) + 1;
        activeTreeMetaRef.current = { ...activeTreeMetaRef.current, version: nextVer };
        setActiveTreeMeta(prev =>
          prev && prev.id === targetTreeId ? { ...prev, version: nextVer } : prev
        );
      }
      setSaveError(!ok);
      return ok;
    } catch {
      setSaveError(true);
      return false;
    }
  }, []);

  const flushPendingCloudSave = useCallback(() => {
    const pending = pendingSaveRef.current;
    if (!pending) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    pendingSaveRef.current = null;
    executeCloudSave(pending.treeId, pending.payload, pending.user);
  }, [executeCloudSave]);

  // Flush any pending 600ms debounced cloud save immediately when reloading or hiding the page
  useEffect(() => {
    const onVisChange = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        flushPendingCloudSave();
      }
    };
    window.addEventListener("pagehide", flushPendingCloudSave);
    window.addEventListener("beforeunload", flushPendingCloudSave);
    document.addEventListener("visibilitychange", onVisChange);
    return () => {
      window.removeEventListener("pagehide", flushPendingCloudSave);
      window.removeEventListener("beforeunload", flushPendingCloudSave);
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [flushPendingCloudSave]);

  const handleRetrySave = async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    pendingSaveRef.current = null;
    if (!activeTreeId) {
      try {
        const ok = saveTreeState(treeState);
        setSaveError(!ok);
      } catch {
        setSaveError(true);
      }
      return;
    }
    if (user && canUserEditTree(activeTreeMetaRef.current, user)) {
      await executeCloudSave(
        activeTreeId,
        {
          ...activeTreeMetaRef.current,
          data: treeState.data,
          photos: treeState.photos,
          lang: treeState.lang
        },
        user
      );
    }
  };

  // Save tree state ONLY on local user mutations (prevents infinite Firestore snapshot/write loop)
  useEffect(() => {
    if (!isLocalMutationRef.current) return;
    isLocalMutationRef.current = false;

    if (!activeTreeId) {
      try {
        const ok = saveTreeState(treeState);
        setSaveError(!ok);
      } catch {
        setSaveError(true);
      }
    } else if (user && canUserEditTree(activeTreeMetaRef.current, user)) {
      const payload = {
        ...activeTreeMetaRef.current,
        data: treeState.data,
        photos: treeState.photos,
        lang: treeState.lang
      };
      // Write synchronously to localStorage (0ms) so reloading before the 600ms cloud timer never loses edits
      cacheLocalTreeSnapshot(activeTreeId, payload, user);
      pendingSaveRef.current = { treeId: activeTreeId, payload, user };
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        const pending = pendingSaveRef.current;
        pendingSaveRef.current = null;
        saveTimerRef.current = null;
        if (pending) {
          executeCloudSave(pending.treeId, pending.payload, pending.user);
        }
      }, 600);
    }
  }, [treeState, activeTreeId, user, executeCloudSave]);

  // Sync theme attribute
  useEffect(() => {
    try {
      if (theme === "dark") {
        document.documentElement.setAttribute("data-theme", "dark");
        localStorage.setItem("gupta_theme", "dark");
      } else if (theme === "light") {
        document.documentElement.setAttribute("data-theme", "light");
        localStorage.setItem("gupta_theme", "light");
      } else {
        document.documentElement.removeAttribute("data-theme");
        localStorage.setItem("gupta_theme", "system");
      }
    } catch {}
  }, [theme]);

  // Sync text size attribute
  useEffect(() => {
    try {
      if (textSize === "large") {
        document.documentElement.setAttribute("data-text-size", "large");
      } else if (textSize === "xlarge") {
        document.documentElement.setAttribute("data-text-size", "xlarge");
      } else {
        document.documentElement.removeAttribute("data-text-size");
      }
      localStorage.setItem("gupta_text_size", textSize);
    } catch {}
  }, [textSize]);

  // Sync contrast attribute
  useEffect(() => {
    try {
      if (contrast === "high") {
        document.documentElement.setAttribute("data-contrast", "high");
      } else {
        document.documentElement.removeAttribute("data-contrast");
      }
      localStorage.setItem("gupta_contrast", contrast);
    } catch {}
  }, [contrast]);

  // Sync motion attribute
  useEffect(() => {
    try {
      if (motion === "reduce") {
        document.documentElement.setAttribute("data-motion", "reduce");
      } else {
        document.documentElement.removeAttribute("data-motion");
      }
      localStorage.setItem("gupta_motion", motion);
    } catch {}
  }, [motion]);

  // Sync viewport display mode attribute (laptop vs mobile)
  useEffect(() => {
    try {
      if (viewportMode === "laptop" || viewportMode === "mobile") {
        document.documentElement.setAttribute("data-viewport", viewportMode);
      } else {
        document.documentElement.removeAttribute("data-viewport");
      }
      localStorage.setItem("gupta_viewport_mode", viewportMode);
    } catch {}
  }, [viewportMode]);

  // Sync document language and persist globally
  useEffect(() => {
    document.documentElement.lang = treeState.lang;
    setStoredLanguage(treeState.lang);
  }, [treeState.lang]);

  // Dismiss guide banner persistence
  const handleDismissGuide = () => {
    setShowGuideBanner(false);
    try {
      localStorage.setItem("gupta_hide_guide", "1");
    } catch {}
  };

  // Keyboard shortcut (? for help; / and Ctrl+K are handled in handleGlobalKeyDown)
  useEffect(() => {
    const handleGlobalKey = e => {
      const active = document.activeElement;
      const tag = active?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || active?.isContentEditable) return;

      if (e.key === "?") {
        e.preventDefault();
        setIsHelpModalOpen(prev => !prev);
      }
    };
    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, []);

  // Family Index & Translator
  const familyIndex = useMemo(() => buildFamilyIndex(treeState.data), [treeState.data]);
  const t = useMemo(() => createTranslator(treeState.lang), [treeState.lang]);

  const displayName = id => {
    const p = familyIndex.byId[id];
    if (!p) return "";
    return treeState.lang === "hi" && p.hi ? p.hi : p.name;
  };

  // Sync cardHeight dynamically with textSize so cards and orthogonal connectors never overlap
  useEffect(() => {
    setCardHeight(textSize === "xlarge" ? 168 : textSize === "large" ? 152 : 138);
  }, [textSize]);

  const layoutStructureKey = useMemo(() => {
    const people = treeState.data?.people || [];
    const couples = treeState.data?.couples || [];
    return (
      people.map(p => `${p.id}:${p.g ?? ""}:${p.name ?? ""}:${p.hi ?? ""}`).join("|") +
      "::" +
      couples.map(c => c.id + ":" + c.h + ":" + c.w + ":" + (c.kids || []).join(",")).join("|")
    );
  }, [treeState.data]);

  // Spatial Layout Calculation (memoized on structural key so note/DOB edits don't recompute layout)
  const layout = useMemo(() => {
    return computeTreeLayout(
      treeState.data,
      cardHeight,
      treeState.lang,
      treeState.viewer
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutStructureKey, cardHeight, treeState.lang, treeState.viewer]);

  const prevViewRef = useRef(currentView);

  // Auto-fit initial view & center-align Main Family Branch
  const fitView = () => {
    const el = document.querySelector(".treewrap:not(.treewrap-loading)");
    if (!el || !layout.W || el.clientWidth <= 0) return;
    const mainSubTree = Array.isArray(layout.subTrees)
      ? layout.subTrees.find(st => st && (st.isMain || st.id === "main"))
      : null;
    const mainBox = mainSubTree?.boundingBox;
    const fitTargetW = mainBox?.w ? mainBox.w + 160 : layout.W;
    const nextZoom = Math.max(0.65, Math.min(1, (el.clientWidth - 2) / fitTargetW));
    const mainCenter = mainBox?.w
      ? (Number(mainBox.x) || 0) + (Number(mainBox.w) || 0) / 2
      : layout.mainMidX != null
        ? layout.mainMidX
        : layout.W / 2;
    setZoom(nextZoom);
    saveCanvasZoom(nextZoom);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const curEl = document.querySelector(".treewrap:not(.treewrap-loading)");
        if (!curEl || curEl.clientWidth <= 0) return;
        const midX = mainCenter * nextZoom;
        const left = Math.max(0, midX - curEl.clientWidth / 2);
        curEl.scrollLeft = left;
        curEl.scrollTop = 0;
        saveCanvasPan({ scrollLeft: left, scrollTop: 0 });
      });
    });
  };

  const prevActiveTreeIdRef = useRef(activeTreeId);

  useEffect(() => {
    if (currentView !== "tree") {
      prevViewRef.current = currentView;
      return;
    }

    const isReturningFromHome = prevViewRef.current === "home";
    const didTreeChange = prevActiveTreeIdRef.current !== activeTreeId;
    prevViewRef.current = currentView;
    prevActiveTreeIdRef.current = activeTreeId;

    const savedZoom = loadSavedCanvasZoom(null);
    const savedPan = loadSavedCanvasPan();
    const hasPersistedState = !didTreeChange && (savedZoom !== null || savedPan !== null);

    const id = requestAnimationFrame(() => {
      const el = document.querySelector(".treewrap:not(.treewrap-loading)");
      if (!el || !layout.W || el.clientWidth <= 0) return;

      if (isReturningFromHome && hasPersistedState) {
        if (savedZoom !== null) {
          setZoom(savedZoom);
        }
        if (savedPan !== null) {
          el.scrollLeft = savedPan.scrollLeft;
          el.scrollTop = savedPan.scrollTop;
        }
      } else if (!hasPersistedState || didTreeChange) {
        fitView();
      }
    });

    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [treeState.viewer, currentView, activeTreeId]);

  const changeZoom = delta =>
    setZoom(z => {
      const next = clampCanvasZoom(z, delta);
      saveCanvasZoom(next);
      return next;
    });

  // Landing page statistics
  const generationCount = useMemo(() => {
    const memo = {};
    const depth = id => {
      if (memo[id] !== undefined) return memo[id];
      memo[id] = 1;
      const pars = familyIndex.parOf(id);
      memo[id] = 1 + (pars.length ? Math.max(...pars.map(depth)) : 0);
      return memo[id];
    };
    return treeState.data.people.reduce((m, p) => Math.max(m, depth(p.id)), 0);
  }, [familyIndex, treeState.data.people]);

  // Search Filtering & Cycling
  const cleanQuery = searchQuery.trim().toLowerCase();
  const searchMatches = useMemo(() => {
    if (!cleanQuery) return [];
    return treeState.data.people.filter(p =>
      `${p.name} ${p.hi || ""}`.toLowerCase().includes(cleanQuery)
    );
  }, [cleanQuery, treeState.data.people]);

  useEffect(() => {
    setActiveSearchIndex(0);
  }, [cleanQuery]);

  useEffect(() => {
    if (searchMatches.length === 0 || activeSearchIndex >= searchMatches.length) {
      setActiveSearchIndex(0);
    }
  }, [searchMatches.length, activeSearchIndex]);

  const handleStepSearchMatch = useCallback(delta => {
    if (searchMatches.length === 0) return;
    setActiveSearchIndex(prev => {
      const len = searchMatches.length;
      return ((prev + delta) % len + len) % len;
    });
  }, [searchMatches.length]);

  const focusedSearchId = cleanQuery ? (searchMatches[activeSearchIndex]?.id || "") : "";

  // Modal open / close handlers
  const openPersonDetails = id => {
    if (!selectedPersonId) {
      previousActiveElement.current = document.activeElement;
    }
    setSelectedPersonId(id);
  };

  const closePersonDetails = () => {
    setSelectedPersonId(null);
    previousActiveElement.current?.focus?.();
  };

  const isOwner = Boolean(
    user && Boolean(activeTreeId) && canUserEditTree(activeTreeMeta, user)
  );
  const isStrictOwner = Boolean(
    user?.uid && activeTreeId && activeTreeMeta && activeTreeMeta.ownerUid === user.uid
  );

  useEffect(() => {
    if (!treeAccessDenied || !activeTreeId || !user?.uid) {
      setMyJoinRequest(null);
      return undefined;
    }
    return subscribeMyJoinRequest(activeTreeId, user, req => {
      setMyJoinRequest(req);
      if (req?.status === "approved") {
        setTreeAccessDenied(false);
        setLockedCodeError("");
        setTreeRetryCount(c => c + 1);
      }
    });
  }, [treeAccessDenied, activeTreeId, user]);

  useEffect(() => {
    if (!isStrictOwner || !activeTreeId) {
      setPendingRequests([]);
      return undefined;
    }
    return subscribePendingJoinRequests(activeTreeId, list => {
      setPendingRequests(Array.isArray(list) ? list : []);
    });
  }, [isStrictOwner, activeTreeId]);

  useEffect(() => {
    if (approveRequesterUid && isStrictOwner && activeTreeId) {
      setIsShareOpen(true);
    }
  }, [approveRequesterUid, isStrictOwner, activeTreeId]);
  // Guests can freely explore/edit their local browser copy of the canonical Gupta tree (!activeTreeId),
  // whereas shared trees (?tree=<id>) are strictly editable only by their owner or collaborators.
  const canEdit = !activeTreeId || canUserEditTree(activeTreeMeta, user);

  // Undo / Redo history helpers
  const recordHistorySnapshot = useCallback(() => {
    const current = treeStateRef.current;
    const nextHistory = pushHistorySnapshot(historyRef.current, {
      data: current.data,
      photos: current.photos
    });
    historyRef.current = nextHistory;
    setHistoryState(nextHistory);
  }, []);

  const handleUndo = useCallback(() => {
    if (!canEdit) return;
    const current = treeStateRef.current;
    const res = stepUndo(historyRef.current, {
      data: current.data,
      photos: current.photos
    });
    if (!res) return;
    const currentIds = new Set((current.data?.people || []).map(p => p.id));
    const restoredIds = (res.snapshot.data?.people || [])
      .map(p => p.id)
      .filter(id => id && !currentIds.has(id));
    if (restoredIds.length > 0) {
      unrecordDeletedIds(restoredIds, activeTreeIdRef.current || "public_demo");
    }
    historyRef.current = res.history;
    setHistoryState(res.history);
    isLocalMutationRef.current = true;
    setTreeState(prev => ({
      ...prev,
      data: res.snapshot.data,
      photos: res.snapshot.photos
    }));
  }, [canEdit]);

  const handleRedo = useCallback(() => {
    if (!canEdit) return;
    const current = treeStateRef.current;
    const res = stepRedo(historyRef.current, {
      data: current.data,
      photos: current.photos
    });
    if (!res) return;
    const nextIds = new Set((res.snapshot.data?.people || []).map(p => p.id));
    const scopeKey = activeTreeIdRef.current || "public_demo";
    for (const p of current.data?.people || []) {
      if (p?.id && !nextIds.has(p.id)) {
        recordDeletedId(p.id, scopeKey);
      }
    }
    historyRef.current = res.history;
    setHistoryState(res.history);
    isLocalMutationRef.current = true;
    setTreeState(prev => ({
      ...prev,
      data: res.snapshot.data,
      photos: res.snapshot.photos
    }));
  }, [canEdit]);

  useEffect(() => {
    const empty = createHistoryState();
    historyRef.current = empty;
    setHistoryState(empty);
    setHighlightedPathIds([]);
    setHighlightedPathLabel("");
  }, [activeTreeId]);

  useEffect(() => {
    const handleGlobalKeyDown = e => {
      const tag = e.target?.tagName;
      const isEditable =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        e.target?.isContentEditable;
      const mod = e.ctrlKey || e.metaKey;
      const key = (e.key || "").toLowerCase();

      if (mod && key === "k") {
        e.preventDefault();
        const input = document.getElementById("search-input");
        if (input) {
          input.focus();
          input.select?.();
        }
        return;
      }

      if (isEditable) return;

      if (!mod && e.key === "/") {
        const input = document.getElementById("search-input");
        if (input) {
          e.preventDefault();
          input.focus();
          input.select?.();
        }
        return;
      }

      if (mod && key === "z" && !e.shiftKey) {
        if (historyRef.current.past.length > 0 && canEdit) {
          e.preventDefault();
          handleUndo();
        }
        return;
      }

      if ((mod && key === "y") || (mod && e.shiftKey && key === "z")) {
        if (historyRef.current.future.length > 0 && canEdit) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [canEdit, handleUndo, handleRedo]);

  const activeTreeTitle = activeTreeMeta?.title || t("h1");

  const handleExportPng = useCallback(async () => {
    try {
      await downloadTreePng(layout, {
        title: activeTreeTitle,
        people: treeState.data.people,
        displayName,
        photos: treeState.photos,
        lang: treeState.lang,
        cardHeight
      });
    } catch (err) {
      console.error("Failed to export PNG:", err);
      alert(t("exportPngError"));
    }
  }, [layout, activeTreeTitle, treeState.data.people, displayName, treeState.photos, treeState.lang, cardHeight, t]);

  const handlePrintPoster = useCallback(async () => {
    try {
      await printTreePoster(layout, {
        title: activeTreeTitle,
        people: treeState.data.people,
        displayName,
        photos: treeState.photos,
        lang: treeState.lang,
        cardHeight
      });
    } catch (err) {
      console.error("Failed to print poster:", err);
      alert(err?.message?.includes("Popup") ? t("popupBlockedError") : t("printPosterError"));
    }
  }, [layout, activeTreeTitle, treeState.data.people, displayName, treeState.photos, treeState.lang, cardHeight, t]);

  // Person mutation actions
  const handlePatchPerson = (id, patch) => {
    if (!canEdit) return;
    recordHistorySnapshot();
    isLocalMutationRef.current = true;
    setTreeState(prev => ({
      ...prev,
      data: {
        ...prev.data,
        people: prev.data.people.map(p => (p.id === id ? { ...p, ...patch } : p))
      }
    }));
  };

  const handleAddMember = ({ rel, target, person }) => {
    if (!canEdit || !person) return;
    const cleanName = typeof person.name === "string" ? person.name.trim() : "";
    if (!cleanName) return;

    if (rel === "parent" && target) {
      const existingParentCouple = (treeStateRef.current?.data?.couples || []).find(
        c => Array.isArray(c.kids) && c.kids.includes(target)
      );
      if (existingParentCouple && existingParentCouple.h && existingParentCouple.w) {
        return;
      }
    }

    recordHistorySnapshot();
    isLocalMutationRef.current = true;
    const newId = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const cleanHi = typeof person.hi === "string" && person.hi.trim() ? person.hi.trim() : undefined;
    const newPerson = {
      id: newId,
      ...person,
      name: cleanName,
      hi: cleanHi,
      g: person.g === "F" ? "F" : "M"
    };

    setTreeState(prev => {
      const idx = buildFamilyIndex(prev.data);
      let couples = prev.data.couples.map(c => ({ ...c, kids: [...(c.kids || [])] }));

      if (rel === "spouse" && target) {
        const alreadyMarried = couples.some(
          c => (c.h === target && c.w) || (c.w === target && c.h)
        );
        if (alreadyMarried) {
          return prev;
        }
        const existingCouple = couples.find(
          c => (c.h === target && !c.w) || (c.w === target && !c.h)
        );
        if (existingCouple) {
          const targetPerson = idx.byId[target];
          if (existingCouple.h === target) {
            if ((targetPerson?.g || "M") === "F" && newPerson.g === "M") {
              existingCouple.h = newId;
              existingCouple.w = target;
            } else {
              existingCouple.w = newId;
            }
          } else {
            existingCouple.h = newId;
          }
        } else {
          const targetPerson = idx.byId[target];
          couples.push(
            (targetPerson?.g || "M") === "F" && newPerson.g === "M"
              ? { h: newId, w: target, kids: [] }
              : { h: target, w: newId, kids: [] }
          );
        }
      } else if (rel === "child" && target) {
        let placed = false;
        couples = couples.map(c => {
          if (!placed && (c.h === target || c.w === target)) {
            placed = true;
            return { ...c, kids: Array.from(new Set([...c.kids, newId])) };
          }
          return c;
        });
        if (!placed) {
          const targetPerson = idx.byId[target];
          couples.push(
            targetPerson?.g === "F"
              ? { h: "", w: target, kids: [newId] }
              : { h: target, w: "", kids: [newId] }
          );
        }
      } else if (rel === "parent" && target) {
        const existingCouple = couples.find(c => c.kids.includes(target));
        if (existingCouple) {
          if (newPerson.g === "M" && !existingCouple.h) {
            existingCouple.h = newId;
          } else if (newPerson.g === "F" && !existingCouple.w) {
            existingCouple.w = newId;
          } else if (!existingCouple.h) {
            existingCouple.h = newId;
          } else if (!existingCouple.w) {
            existingCouple.w = newId;
          }
        } else {
          couples.push(
            newPerson.g === "F"
              ? { h: "", w: newId, kids: [target] }
              : { h: newId, w: "", kids: [target] }
          );
        }
      } else if (rel === "sibling" && target) {
        let placed = false;
        couples = couples.map(c => {
          if (placed) return c;
          const kidIdx = c.kids.indexOf(target);
          if (kidIdx < 0) return c;
          placed = true;
          const updatedKids = [...c.kids];
          updatedKids.splice(kidIdx + 1, 0, newId);
          return { ...c, kids: Array.from(new Set(updatedKids)) };
        });
        if (!placed) {
          couples.push({ h: "", w: "", kids: [target, newId] });
        }
      }

      // Consolidate lone partner couples
      const cleaned = [];
      for (const c of couples) {
        if ((!c.h || !c.w) && (c.h || c.w)) {
          const p = c.h || c.w;
          const full = couples.find(o => (o.h === p && o.w) || (o.w === p && o.h));
          if (full) {
            full.kids = Array.from(new Set([...full.kids, ...c.kids]));
            continue;
          }
        }
        cleaned.push(c);
      }

      return {
        ...prev,
        data: {
          people: [...prev.data.people, newPerson],
          couples: cleaned
        }
      };
    });

    openPersonDetails(newId);
  };

  const handleRemovePerson = id => {
    if (!canEdit) return;
    recordHistorySnapshot();
    recordDeletedId(id, activeTreeId || "public_demo");
    isLocalMutationRef.current = true;
    setTreeState(prev => {
      const remainingPeople = prev.data.people.filter(p => p.id !== id);
      const remainingCouples = prev.data.couples
        .filter(c => c.h !== id && c.w !== id)
        .map(c => ({
          ...c,
          kids: c.kids.filter(k => k !== id)
        }));
      const remainingPhotos = { ...prev.photos };
      delete remainingPhotos[id];

      return {
        ...prev,
        data: {
          people: remainingPeople,
          couples: remainingCouples
        },
        photos: remainingPhotos,
        viewer: prev.viewer === id ? "" : prev.viewer
      };
    });
    closePersonDetails();
  };

  const handleUnlinkSpouse = (personId, spouseId) => {
    if (!canEdit) return;
    recordHistorySnapshot();
    isLocalMutationRef.current = true;
    setTreeState(prev => {
      const updatedCouples = prev.data.couples
        .map(c => {
          const match1 = c.h === personId && c.w === spouseId;
          const match2 = c.h === spouseId && c.w === personId;
          if (match1 || match2) {
            if (c.kids?.length) {
              return match1 ? { ...c, w: "" } : { ...c, h: "" };
            }
            return null;
          }
          return c;
        })
        .filter(Boolean);

      return {
        ...prev,
        data: {
          ...prev.data,
          couples: updatedCouples
        }
      };
    });
  };

  const handleUnlinkParents = personId => {
    if (!canEdit) return;
    recordHistorySnapshot();
    isLocalMutationRef.current = true;
    setTreeState(prev => {
      const updatedCouples = prev.data.couples
        .map(c => {
          if (c.kids?.includes(personId)) {
            return {
              ...c,
              kids: c.kids.filter(k => k !== personId)
            };
          }
          return c;
        })
        .filter(c => c.h || c.w || (Array.isArray(c.kids) && c.kids.length > 0));

      return {
        ...prev,
        data: {
          ...prev.data,
          couples: updatedCouples
        }
      };
    });
  };

  const handleSetPhoto = async (id, dataUrl) => {
    if (!canEdit) return false;
    const targetTreeId = activeTreeIdRef.current;
    let updatedPhotos = { ...(treeStateRef.current?.photos || {}) };
    if (dataUrl) {
      updatedPhotos[id] = dataUrl;
    } else {
      delete updatedPhotos[id];
    }
    if (Object.keys(updatedPhotos).length > 100) {
      return false;
    }
    if (!isPhotosPayloadWithinLimit(updatedPhotos)) {
      const compacted = await compactPhotosMap(updatedPhotos, { targetBytes: 8192 });
      updatedPhotos = compacted.photos;
      if (!isPhotosPayloadWithinLimit(updatedPhotos)) {
        return false;
      }
    }
    if (activeTreeIdRef.current !== targetTreeId) {
      return false;
    }
    recordHistorySnapshot();
    isLocalMutationRef.current = true;
    setTreeState(prev => ({ ...prev, photos: updatedPhotos }));
    if (dataUrl) {
      recordAppMetric("photosUploaded");
    }
    return true;
  };

  const handleImport = (newData, newPhotos) => {
    if (!canEdit) return;
    recordHistorySnapshot();
    isLocalMutationRef.current = true;
    setTreeState(prev =>
      dedup({
        ...prev,
        data: newData,
        photos: newPhotos ?? prev.photos,
        viewer: ""
      })
    );
  };

  const handleReset = explicitScope => {
    clearDeletedIds(explicitScope || activeTreeId || "public_demo");
    isLocalMutationRef.current = true;
    setTreeState(prev => ({
      ...prev,
      data: JSON.parse(JSON.stringify(INITIAL_DATA)),
      viewer: ""
    }));
  };

  const enterTree = () => {
    setCurrentView("tree");
    window.scrollTo({ top: 0 });
  };

  const openDemoTree = () => {
    flushPendingCloudSave();
    if (hasPrivateTree) {
      handleNavigateMyTree();
      return;
    }
    isLocalMutationRef.current = false;
    setSaveError(false);
    setTreeLoadError(false);
    setLoadingTree(false);
    setTreeAccessDenied(false);
    setActiveTreeId("");
    setActiveTreeMeta(null);
    setTreeIdInUrl("");
    setTreeState(loadInitialTreeState());
    enterTree();
  };

  const handleSelectTree = (treeId, treeDoc) => {
    flushPendingCloudSave();
    if (!treeId) {
      openDemoTree();
      return;
    }
    isLocalMutationRef.current = false;
    setSaveError(false);
    setTreeLoadError(false);
    setTreeAccessDenied(false);
    setActiveTreeId(treeId);
    setTreeIdInUrl(treeId);
    if (treeDoc?.data) {
      setLoadingTree(false);
      setActiveTreeMeta(treeDoc);
      const merged = mergeCloudTreeWithLocalHistory(
        treeId,
        treeDoc.data,
        treeDoc.photos || {},
        treeDoc.lang
      );
      const hasUnsyncedLocalAdditions =
        (merged.data?.people?.length || 0) > (treeDoc.data?.people?.length || 0) ||
        (merged.data?.couples?.length || 0) > (treeDoc.data?.couples?.length || 0);
      isLocalMutationRef.current = hasUnsyncedLocalAdditions;
      setTreeState(prev => ({
        ...prev,
        data: merged.data,
        photos: merged.photos,
        lang: merged.lang || prev.lang,
        viewer: ""
      }));
    } else if (
      activeTreeId === treeId &&
      activeTreeMetaRef.current?.id === treeId &&
      treeState.data?.people?.length > 0
    ) {
      // Same tree is already loaded in memory (e.g. returning from Home view)
      setLoadingTree(false);
    } else {
      setLoadingTree(true);
    }
    enterTree();
  };

  const handleNavigateHome = () => {
    setTreeAccessDenied(false);
    setCurrentView("home");
  };

  const handleNavigateDemo = () => {
    if (hasPrivateTree) {
      handleNavigateMyTree();
      return;
    }
    openDemoTree();
  };

  const handleNavigateMyTree = async () => {
    if (activeTreeId && currentView === "tree") return;
    if (
      activeTreeId &&
      activeTreeId !== "tree_demo_sharma" &&
      activeTreeMetaRef.current?.id === activeTreeId
    ) {
      setLoadingTree(false);
      setTreeLoadError(false);
      setTreeAccessDenied(false);
      enterTree();
      return;
    }
    const lastId = getLastPrivateTreeId();
    if (lastId) {
      handleSelectTree(lastId);
      return;
    }
    try {
      const multi = JSON.parse(localStorage.getItem("gupta_multi_trees_v1") || "{}") || {};
      const keys = Object.keys(multi);
      if (keys.length > 0) {
        handleSelectTree(keys[0], multi[keys[0]]);
        return;
      }
    } catch {}
    if (user) {
      try {
        const trees = await listAvailableTrees(user);
        const emailLower = user.email ? String(user.email).trim().toLowerCase() : "";
        const match =
          trees.find(tr => tr.ownerUid === user.uid && tr.id !== "tree_demo_sharma") ||
          trees.find(
            tr =>
              tr.id !== "tree_demo_sharma" &&
              (canUserEditTree(tr, user) ||
                (emailLower &&
                  Array.isArray(tr.viewerEmails) &&
                  tr.viewerEmails.some(e => String(e).trim().toLowerCase() === emailLower)))
          );
        if (match) {
          handleSelectTree(match.id, match);
          return;
        }
      } catch {}
      setIsCreateOpen(true);
    } else {
      setIsAuthOpen(true);
    }
  };

  const handleCreateBlank = async ({ title, rootName, isPublic }) => {
    if (!user) {
      setIsAuthOpen(true);
      return;
    }
    flushPendingCloudSave();
    const hi = await transliterateToHindi(rootName);
    const newData = {
      people: [{ id: "p" + Date.now().toString(36), name: rootName, hi, g: "M" }],
      couples: []
    };
    const created = await createUserTree(
      { title, data: newData, photos: {}, isPublic, lang: treeState.lang },
      user
    );
    isLocalMutationRef.current = false;
    setTreeAccessDenied(false);
    setUserPrivateTreeId(created.id);
    setLastPrivateTreeId(created.id);
    setActiveTreeId(created.id);
    setActiveTreeMeta(created);
    setTreeIdInUrl(created.id);
    setTreeState(prev => ({
      ...prev,
      data: newData,
      photos: {},
      viewer: ""
    }));
    setIsCreateOpen(false);
    recordAppMetric("treesCreated");
    pendingTourOnTreeOpenRef.current = true;
    enterTree();
  };

  const handleCreateImport = async ({ title, data: newData, photos: newPhotos, isPublic }) => {
    if (!user) {
      setIsAuthOpen(true);
      return;
    }
    flushPendingCloudSave();
    const deduped = dedup({
      data: newData,
      photos: newPhotos || {},
      lang: treeState.lang,
      viewer: ""
    });
    const created = await createUserTree(
      {
        title,
        data: deduped.data,
        photos: deduped.photos,
        isPublic,
        lang: treeState.lang
      },
      user
    );
    isLocalMutationRef.current = false;
    setTreeAccessDenied(false);
    setUserPrivateTreeId(created.id);
    setLastPrivateTreeId(created.id);
    setActiveTreeId(created.id);
    setActiveTreeMeta(created);
    setTreeIdInUrl(created.id);
    setTreeState(prev => ({
      ...prev,
      data: deduped.data,
      photos: deduped.photos,
      viewer: ""
    }));
    setIsCreateOpen(false);
    recordAppMetric("treesCreated");
    pendingTourOnTreeOpenRef.current = true;
    enterTree();
  };

  const handleCreateRestore = () => {
    flushPendingCloudSave();
    setTreeAccessDenied(false);
    setActiveTreeId("");
    setActiveTreeMeta(null);
    setTreeIdInUrl("");
    handleReset("public_demo");
    setIsCreateOpen(false);
    recordAppMetric("treesCreated");
    enterTree();
  };

  const handleSignOut = async () => {
    flushPendingCloudSave();
    await signOutUser();
    saveLocalAuthUser(null);
    setUser(null);
    setUserPrivateTreeId("");
    clearLastPrivateTreeId();
    setSaveError(false);
    if (activeTreeId && (!activeTreeMeta || !activeTreeMeta.isPublic)) {
      isLocalMutationRef.current = false;
      setLoadingTree(false);
      setTreeLoadError(false);
      setTreeAccessDenied(false);
      setActiveTreeId("");
      setActiveTreeMeta(null);
      setTreeIdInUrl("");
      setTreeState(loadInitialTreeState());
    }
  };

  const handleUnlockLockedTreeByCode = async e => {
    e.preventDefault();
    setLockedCodeError("");
    const code = lockedCodeInput.trim();
    if (!code) return;
    try {
      const found = await findTreeByShareCode(code, activeTreeId);
      if (!found) {
        setLockedCodeError(t("joinByCodeNotFound"));
        return;
      }
      recordUnlockedShareCode(found.id, code);
      setLockedCodeInput("");
      setTreeAccessDenied(false);
      handleSelectTree(found.id, found);
    } catch (err) {
      if (err?.code === 'AUTH_REQUIRED') {
        setIsAuthOpen(true);
      } else if (err?.code === 'APPROVAL_REQUIRED') {
        setLockedCodeInput(code);
        setPendingShareCode(code);
        if (err.treeTitle) setPendingShareTreeTitle(err.treeTitle);
        await handleRequestTreeAccess(null, code, err.treeId || "");
      } else {
        setLockedCodeError(t("joinByCodeNotFound"));
      }
    }
  };

  const handleRequestTreeAccess = async (e, explicitCode = "", explicitTreeId = "") => {
    e?.preventDefault?.();
    const targetTreeId = explicitTreeId || activeTreeId;
    if (!targetTreeId) return;
    if (!user?.uid) {
      setIsAuthOpen(true);
      return;
    }
    if (targetTreeId !== activeTreeId) {
      setActiveTreeId(targetTreeId);
      setTreeIdInUrl(targetTreeId);
    }
    setRequestBusy(true);
    setRequestMsg("");
    setRequestNotifyLinks(null);
    try {
      const codeToSend =
        explicitCode || lockedCodeInput.trim() || pendingShareCode || getShareCodeFromUrl();
      const submitted = await submitJoinRequest(targetTreeId, {
        requestedRole: requestRole,
        shareCode: codeToSend,
        note: requestNote,
        user
      });
      setMyJoinRequest(submitted);
      if (codeToSend) setPendingShareCode(codeToSend);
      recordAppMetric("joinRequests");
      const notifyRes = await sendOwnerJoinRequestEmail({
        treeId: targetTreeId,
        requesterUid: user.uid,
        requesterName: user.displayName || "",
        requesterEmail: user.email || "",
        requestedRole: requestRole
      });
      setRequestNotifyLinks(notifyRes);
      setRequestMsg(
        notifyRes.sent
          ? `${t("requestAccessSuccess")} ${t("ownerEmailSentAuto")}`
          : t("requestAccessSuccess")
      );
    } catch (err) {
      setRequestMsg(err?.message || "Could not submit access request.");
    } finally {
      setRequestBusy(false);
    }
  };

  const handleToggleSubTree = subTreeId => {
    setCollapsedSubTrees(prev => ({
      ...prev,
      [subTreeId]: !prev[subTreeId]
    }));
  };

  const handleEnsurePrivateShareLink = async () => {
    if (!activeTreeId) return "";
    let code = activeTreeMeta?.shareCode;
    if (!code && user && isOwner) {
      code = generatePrivateShareToken();
      await updateTreeSharingSettings(activeTreeId, { shareCode: code }, user);
      setActiveTreeMeta(prev => (prev ? { ...prev, shareCode: code } : prev));
    }
    return code ? buildPrivateShareUrl(activeTreeId, code) : "";
  };

  const showBackupNotice = useCallback(message => {
    setBackupNotice(message);
    if (backupNoticeTimerRef.current) {
      clearTimeout(backupNoticeTimerRef.current);
    }
    backupNoticeTimerRef.current = setTimeout(() => {
      backupNoticeTimerRef.current = null;
      setBackupNotice("");
    }, 3500);
  }, []);

  const buildBackupJsonString = useCallback(() => {
    return JSON.stringify(
      {
        version: 2,
        exportedAt: new Date().toISOString(),
        lang: treeState.lang,
        data: treeState.data,
        photos: treeState.photos
      },
      null,
      2
    );
  }, [treeState.lang, treeState.data, treeState.photos]);

  const handleExportJson = useCallback(() => {
    try {
      const json = buildBackupJsonString();
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "vanshvriksha-backup.json";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showBackupNotice(t("backupDownloaded"));
    } catch {
      showBackupNotice(t("copyFail"));
    }
  }, [buildBackupJsonString, showBackupNotice, t]);

  const handleCopyJson = useCallback(async () => {
    const json = buildBackupJsonString();
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(json);
        showBackupNotice(t("copied"));
        return;
      }
      const ta = document.createElement("textarea");
      ta.value = json;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showBackupNotice(t("copied"));
    } catch {
      showBackupNotice(t("copyFail"));
    }
  }, [buildBackupJsonString, showBackupNotice, t]);

  const handleHighlightPathByIds = useCallback(
    (personAId, personBId) => {
      if (!personAId || !personBId || personAId === personBId) return;
      const res = solveComplexRelation(familyIndex, personAId, personBId, treeState.lang);
      const ids =
        Array.isArray(res?.path) && res.path.length > 0
          ? res.path
          : Array.isArray(res?.pathSteps) && res.pathSteps.length > 0
            ? [res.pathSteps[0].fromId, ...res.pathSteps.map(s => s.toId)]
            : [personAId, personBId];
      const relLabel = res?.relation || res?.shortLabel || "";
      const aName = displayName(personAId) || personAId;
      const bName = displayName(personBId) || personBId;
      setHighlightedPathIds(ids);
      setHighlightedPathLabel(relLabel ? `${aName} → ${bName} (${relLabel})` : `${aName} → ${bName}`);
      recordAppMetric("relationsSolved");
    },
    [familyIndex, treeState.lang, displayName]
  );

  const triggerSpotlightPromptIfEligible = useCallback(() => {
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem("vv_tour_dismissed") === "1";
    } catch {}
    if (!dismissed) {
      setSpotlightState({ isOpen: true, phase: "prompt" });
    }
  }, []);

  const openCreateTreeModal = useCallback(() => {
    pendingTourOnTreeOpenRef.current = true;
    setIsCreateOpen(true);
  }, []);

  const handleStartSpotlightTour = useCallback(() => {
    setIsCreateOpen(false);
    setIsHelpModalOpen(false);
    setIsSettingsOpen(false);
    if (currentView !== "tree") {
      if (hasPrivateTree) {
        handleNavigateMyTree();
      } else {
        enterTree();
      }
    }
    setSpotlightState({ isOpen: true, phase: "tour" });
  }, [currentView, hasPrivateTree]);

  const handleCloseSpotlight = useCallback(() => {
    setSpotlightState({ isOpen: false, phase: "prompt" });
    try {
      sessionStorage.setItem("vv_tour_dismissed", "1");
    } catch {}
  }, []);

  useEffect(() => {
    if (
      pendingTourOnTreeOpenRef.current &&
      currentView === "tree" &&
      !isCreateOpen &&
      !isAuthOpen &&
      !loadingTree &&
      !treeAccessDenied
    ) {
      pendingTourOnTreeOpenRef.current = false;
      triggerSpotlightPromptIfEligible();
    }
  }, [
    currentView,
    isCreateOpen,
    isAuthOpen,
    loadingTree,
    treeAccessDenied,
    triggerSpotlightPromptIfEligible
  ]);

  return (
    <>
      <HeirloomBackdrop />
      <a href="#main-content" className="skip-link">
        {treeState.lang === "hi" ? "मुख्य सामग्री पर जाएँ" : "Skip to main content"}
      </a>
      <Navbar
        currentView={currentView}
        setCurrentView={setCurrentView}
        memberCount={treeState.data.people.length}
        generationCount={generationCount}
        activeTreeId={activeTreeId}
        activeTreeTitle={activeTreeMeta?.title || ""}
        activeTreeMeta={activeTreeMeta}
        isPrivateTree={Boolean(activeTreeMeta && activeTreeMeta.isPublic === false)}
        hasPrivateTree={hasPrivateTree}
        isOwner={isOwner}
        pendingRequestCount={pendingRequests.length}
        user={user}
        onOpenAuth={() => {
          setIsWelcomeAuth(false);
          setIsAuthOpen(true);
        }}
        onSignOut={handleSignOut}
        onOpenTreesModal={() => setIsCreateOpen(true)}
        onOpenShareModal={() => {
          setShareModalFocusJoinCode(false);
          setIsShareOpen(true);
        }}
        onCreatePrivateTree={openCreateTreeModal}
        onEnsurePrivateShareLink={handleEnsurePrivateShareLink}
        onNavigateHome={handleNavigateHome}
        onNavigateDemo={handleNavigateDemo}
        onNavigateMyTree={handleNavigateMyTree}
        t={t}
        lang={treeState.lang}
        setLang={l => {
          isLocalMutationRef.current = true;
          setStoredLanguage(l);
          setTreeState(prev => ({ ...prev, lang: l }));
        }}
        theme={theme}
        setTheme={setTheme}
        textSize={textSize}
        setTextSize={setTextSize}
        contrast={contrast}
        setContrast={setContrast}
        motion={motion}
        setMotion={setMotion}
        viewportMode={viewportMode}
        setViewportMode={setViewportMode}
        onOpenHelp={() => setIsHelpModalOpen(true)}
        onStartTour={handleStartSpotlightTour}
        isSettingsOpen={isSettingsOpen}
        setIsSettingsOpen={setIsSettingsOpen}
      />

      {currentView === "admin" ? (
        <main id="main-content">
          <Suspense fallback={null}>
            <AdminPanel
              user={user}
              onSignIn={() => setIsAuthOpen(true)}
              onBackHome={handleNavigateHome}
              memberCount={treeState.data.people.length}
              familyCount={treeState.data.couples.length}
            />
          </Suspense>
        </main>
      ) : currentView === "home" ? (
        <main id="main-content">
          <LandingPage
            t={t}
            lang={treeState.lang}
            hasPrivateTree={hasPrivateTree}
            memberCount={INITIAL_DATA.people.length}
            generationCount={5}
            branchCount={INITIAL_DATA.couples.length}
            onExplore={openDemoTree}
            onCreate={openCreateTreeModal}
            onNavigateMyTree={handleNavigateMyTree}
            onJoinWithCode={() => {
              setShareModalFocusJoinCode(true);
              setIsShareOpen(true);
            }}
          />
        </main>
      ) : loadingTree ? (
        <main id="main-content" className="page">
          <section className="private-locked-screen" aria-busy="true" aria-label={t("loadingTree")}>
            <div className="private-locked-card">
              <h1 className="private-locked-title">{t("loadingTree")}</h1>
            </div>
          </section>
        </main>
      ) : treeAccessDenied ? (
        <main id="main-content" className="page">
          <section className="private-locked-screen" aria-labelledby="private-locked-heading">
            <div className="private-locked-card">
              <h1 id="private-locked-heading" className="private-locked-title">
                {pendingShareTreeTitle || t("privateLockedTitle")}
              </h1>
              <p className="private-locked-body">{t("privateLockedBody")}</p>
              <div className="private-locked-actions">
                {!user && (
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => {
                      setIsWelcomeAuth(false);
                      setIsAuthOpen(true);
                    }}
                  >
                    {t("privateLockedSignInBtn")}
                  </button>
                )}
                <button
                  type="button"
                  className="btn"
                  onClick={handleNavigateHome}
                >
                  {t("privateLockedGoHomeBtn")}
                </button>
                {!hasPrivateTree && (
                  <button
                    type="button"
                    className="btn"
                    onClick={openDemoTree}
                  >
                    {t("privateLockedExploreDemoBtn")}
                  </button>
                )}
              </div>
              {myJoinRequest?.status !== "pending" && (
                <form className="private-locked-code-form" onSubmit={handleUnlockLockedTreeByCode}>
                  <input
                    type="text"
                    value={lockedCodeInput}
                    onChange={e => setLockedCodeInput(e.target.value)}
                    placeholder={t("joinByCodePh")}
                    aria-label={t("privateLockedCodeLabel")}
                  />
                  <button type="submit" className="btn primary">
                    {t("joinByCodeBtn")}
                  </button>
                </form>
              )}
              {lockedCodeError && (
                <p className="msg" role="alert" style={{ marginTop: 10 }}>
                  {lockedCodeError}
                </p>
              )}
              {activeTreeId && user?.uid && (
                <form
                  onSubmit={handleRequestTreeAccess}
                  style={{
                    marginTop: 18,
                    paddingTop: 16,
                    borderTop: "1px solid var(--border, #d4d4d8)",
                    textAlign: "left",
                    display: "grid",
                    gap: 10
                  }}
                >
                  <strong style={{ fontSize: 14 }}>{t("requestAccessTitle")}</strong>
                  <p className="muted" style={{ fontSize: 13, margin: 0 }}>
                    {t("requestAccessBody")}
                  </p>
                  {myJoinRequest?.status === "pending" && (
                    <p className="msg" style={{ margin: 0 }}>
                      {t("requestAccessPending")}
                    </p>
                  )}
                  {myJoinRequest?.status === "rejected" && (
                    <p className="msg" style={{ margin: 0 }}>
                      {t("requestAccessRejected")}
                    </p>
                  )}
                  <div className="seg" role="group" aria-label={t("requestAccessRoleLabel")}>
                    <button
                      type="button"
                      className="zbtn"
                      aria-pressed={requestRole === "viewer"}
                      onClick={() => setRequestRole("viewer")}
                    >
                      {t("shareRoleViewer")}
                    </button>
                    <button
                      type="button"
                      className="zbtn"
                      aria-pressed={requestRole === "editor"}
                      onClick={() => setRequestRole("editor")}
                    >
                      {t("shareRoleEditor")}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={requestNote}
                    onChange={e => setRequestNote(e.target.value)}
                    placeholder={t("requestAccessNotePh")}
                    maxLength={300}
                  />
                  <button type="submit" className="btn primary" disabled={requestBusy}>
                    {requestBusy ? t("requestAccessSending") : t("requestAccessBtn")}
                  </button>
                  {requestMsg && (
                    <p className="msg" style={{ margin: 0 }}>
                      {requestMsg}
                    </p>
                  )}
                  {requestNotifyLinks && (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <a
                        href={requestNotifyLinks.mailtoUrl}
                        className="btn primary"
                        style={{ fontSize: 12, textDecoration: "none" }}
                      >
                        {t("notifyOwnerEmailBtn")}
                      </a>
                    </div>
                  )}
                </form>
              )}
            </div>
          </section>
        </main>
      ) : treeLoadError ? (
        <main id="main-content" className="page">
          <section className="private-locked-screen" aria-labelledby="tree-load-error-heading">
            <div className="private-locked-card">
              <h1 id="tree-load-error-heading" className="private-locked-title">
                {t("treeLoadError")}
              </h1>
              <p className="private-locked-body">{t("treeLoadErrorBody")}</p>
              <div className="private-locked-actions">
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => setTreeRetryCount(c => c + 1)}
                >
                  {t("retry")}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={handleNavigateHome}
                >
                  {t("privateLockedGoHomeBtn")}
                </button>
              </div>
            </div>
          </section>
        </main>
      ) : (
        <main id="main-content" className="page">
          {saveError && (
            <div
              className="save-error-banner"
              role="alert"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                padding: "10px 14px",
                marginBottom: "12px",
                borderRadius: "10px",
                border: "1px solid var(--accent, #b91c3b)",
                background: "var(--surface-2, #fff5f5)",
                color: "var(--ink)"
              }}
            >
              <span>{t("saveFailedBanner")}</span>
              <button type="button" className="btn primary" onClick={handleRetrySave}>
                {t("retry")}
              </button>
            </div>
          )}
          {/* Contextual Workspace Breadcrumbs */}
          <Breadcrumbs
            currentView={currentView}
            activeTreeId={activeTreeId}
            treeTitle={activeTreeMeta?.title || ""}
            activeTreeTitle={activeTreeMeta?.title || ""}
            viewer={treeState.viewer}
            viewerName={treeState.viewer ? displayName(treeState.viewer) : ""}
            onNavigateHome={handleNavigateHome}
            onNavigateDemo={handleNavigateDemo}
            onNavigatePrivateTree={handleNavigateMyTree}
            onResetPerspective={() => setTreeState(prev => ({ ...prev, viewer: "" }))}
            viewportMode={viewportMode}
            t={t}
          />

          {/* Header */}
          <header className="reveal-parent" tabIndex={0}>
        <p className="eyebrow">{t("eyebrow")}</p>
        <h1>{activeTreeMeta?.title || t("h1")}</h1>
        <p className="lede hover-explanation">
          {t("lede")}{" "}
          <span className="count">{t("people", treeState.data.people.length)}</span>
        </p>
      </header>

      {/* Interactive Canvas (with inline Toolbar inside .canvas-topbar) */}
      <Suspense
        fallback={
          <div
            className="treewrap treewrap-loading"
            aria-busy="true"
            style={{ display: "grid", placeItems: "center", minHeight: 360 }}
          >
            {t("loadingTree")}
          </div>
        }
      >
        <Canvas
          treeState={treeState}
          familyIndex={familyIndex}
          layout={layout}
          cardHeight={cardHeight}
          zoom={zoom}
          setZoom={setZoom}
          fitView={fitView}
          searchQuery={searchQuery}
          searchMatches={searchMatches}
          focusedSearchId={focusedSearchId}
          autoCenterKey={`${activeTreeId || "demo"}::${treeState.viewer || ""}`}
          viewer={treeState.viewer}
          lang={treeState.lang}
          t={t}
          displayName={displayName}
          onCardClick={openPersonDetails}
          onZoom={changeZoom}
          onResetViewer={() => setTreeState(prev => ({ ...prev, viewer: "" }))}
          collapsedSubTrees={collapsedSubTrees}
          onToggleSubTree={handleToggleSubTree}
          highlightedPathIds={highlightedPathIds}
          highlightedPathLabel={highlightedPathLabel}
          onClearHighlightedPath={() => {
            setHighlightedPathIds([]);
            setHighlightedPathLabel("");
          }}
          toolbarSlot={
            <Toolbar
              inline={true}
              viewer={treeState.viewer}
              setViewer={vId => setTreeState(prev => ({ ...prev, viewer: vId }))}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              people={treeState.data.people}
              relations={treeState.data.couples}
              displayName={displayName}
              t={t}
              lang={treeState.lang}
              onSelectPerson={openPersonDetails}
              onHighlightPath={handleHighlightPathByIds}
              onOpenAddModal={() => canEdit && setIsAddModalOpen(true)}
              onOpenRelationSolver={() => {
                setIsRelationSolverOpen(true);
                recordAppMetric("relationsSolved");
              }}
              canEdit={canEdit}
              familyIndex={familyIndex}
              canUndo={historyState.past.length > 0}
              canRedo={historyState.future.length > 0}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onOpenMilestones={() => setIsMilestonesOpen(true)}
              onExportPng={handleExportPng}
              onPrintPoster={handlePrintPoster}
              onOpenShareModal={() => {
                setShareModalFocusJoinCode(false);
                setIsShareOpen(true);
              }}
              onOpenTreesModal={() => setIsCreateOpen(true)}
              pendingRequestCount={pendingRequests.length}
            />
          }
        />
      </Suspense>

      {/* Footer */}
      <footer className="site-footer">
        <span>{t("foot")}</span>
        <span className="footer-links">
          <a
            href="https://www.linkedin.com/in/arpit-kumar-gupta-0320a4335/"
            target="_blank"
            rel="noopener noreferrer"
          >
            LinkedIn ↗
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="https://github.com/arpitkumar81008-cmd"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub (@arpitkumar81008-cmd) ↗
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="https://github.com/arpitkumar81008-cmd/family-tree"
            target="_blank"
            rel="noopener noreferrer"
          >
            Source Repository ↗
          </a>
        </span>
      </footer>

      {/* Person Detail Slide-Out / Modal */}
      {selectedPersonId && familyIndex.byId[selectedPersonId] && (
        <Suspense fallback={null}>
          <Sheet
            id={selectedPersonId}
            familyIndex={familyIndex}
            t={t}
            lang={treeState.lang}
            displayName={displayName}
            viewer={treeState.viewer}
            photo={treeState.photos[selectedPersonId]}
            setViewer={vId => setTreeState(prev => ({ ...prev, viewer: vId }))}
            close={closePersonDetails}
            open={openPersonDetails}
            patch={handlePatchPerson}
            add={(targetId, rel, name, hi, g) =>
              handleAddMember({ rel, target: targetId, person: { name, hi, g } })
            }
            remove={handleRemovePerson}
            setPhoto={handleSetPhoto}
            onUnlinkSpouse={handleUnlinkSpouse}
            onUnlinkParents={handleUnlinkParents}
            canEdit={canEdit}
          />
        </Suspense>
      )}

      {/* Add Member Modal */}
      {isAddModalOpen && canEdit && (
        <Suspense fallback={null}>
          <AddModal
            familyIndex={familyIndex}
            t={t}
            lang={treeState.lang}
            displayName={displayName}
            people={treeState.data.people}
            couples={treeState.data.couples}
            close={() => setIsAddModalOpen(false)}
            onAdd={handleAddMember}
          />
        </Suspense>
      )}

      {/* Help & Keyboard Shortcuts Modal */}
      {isHelpModalOpen && (
        <HelpModal
          lang={treeState.lang}
          close={() => setIsHelpModalOpen(false)}
          onStartTour={handleStartSpotlightTour}
        />
      )}

      {/* Relationship Solver Modal */}
      {isRelationSolverOpen && (
        <Suspense fallback={null}>
          <RelationSolverModal
            isOpen={isRelationSolverOpen}
            onClose={() => setIsRelationSolverOpen(false)}
            familyIndex={familyIndex}
            people={treeState.data.people}
            lang={treeState.lang}
            t={t}
            displayName={displayName}
            initialOriginId={treeState.viewer || selectedPersonId || ""}
            onSelectPerson={openPersonDetails}
            onHighlightPath={(ids, label) => {
              setHighlightedPathIds(ids || []);
              setHighlightedPathLabel(label || "");
            }}
          />
        </Suspense>
      )}

      {/* Milestones Modal */}
      {isMilestonesOpen && (
        <Suspense fallback={null}>
          <MilestonesModal
            isOpen={isMilestonesOpen}
            onClose={() => setIsMilestonesOpen(false)}
            people={treeState.data.people}
            displayName={displayName}
            lang={treeState.lang}
            onSelectPerson={id => {
              setIsMilestonesOpen(false);
              openPersonDetails(id);
            }}
          />
        </Suspense>
      )}
    </main>
      )}

      {isCreateOpen && !isAuthOpen && (
        <Suspense fallback={null}>
          <CreateTreeModal
            t={t}
            user={user}
            activeTreeId={activeTreeId}
            hasPrivateTree={hasPrivateTree}
            close={() => setIsCreateOpen(false)}
            onOpenAuth={() => {
              setIsWelcomeAuth(false);
              setIsAuthOpen(true);
            }}
            onSelectTree={handleSelectTree}
            onCreateBlank={handleCreateBlank}
            onImport={handleCreateImport}
            onRestore={handleCreateRestore}
            onExportJson={handleExportJson}
            onCopyJson={handleCopyJson}
            backupNotice={backupNotice}
            onOpenShareModal={() => {
              setIsCreateOpen(false);
              setShareModalFocusJoinCode(false);
              setIsShareOpen(true);
            }}
            onRequireSignInForCode={code => {
              setIsCreateOpen(false);
              setPendingJoinCodeAfterAuth(code);
              setPendingShareCode(code);
              setLockedCodeInput(code);
              setIsWelcomeAuth(false);
              setIsAuthOpen(true);
            }}
            onNeedApproval={(treeId, code, title) => {
              setIsCreateOpen(false);
              setPendingShareCode(code || "");
              setLockedCodeInput(code || "");
              setPendingShareTreeTitle(title || "");
              setActiveTreeId(treeId);
              setCurrentView("tree");
              setTreeAccessDenied(true);
              setTreeIdInUrl(treeId);
            }}
          />
        </Suspense>
      )}

      {isShareOpen && !isAuthOpen && (
        <Suspense fallback={null}>
          <ShareTreeModal
            t={t}
            user={user}
            activeTreeId={activeTreeId}
            activeTreeMeta={activeTreeMeta}
            highlightRequesterUid={approveRequesterUid}
            initialFocusJoinCode={shareModalFocusJoinCode}
            onUpdateTreeMeta={patch =>
              setActiveTreeMeta(prev => (prev ? { ...prev, ...patch } : prev))
            }
            onSelectTree={handleSelectTree}
            onOpenAuth={() => {
              setIsWelcomeAuth(false);
              setIsAuthOpen(true);
            }}
            onRequireSignInForCode={code => {
              setIsShareOpen(false);
              setPendingJoinCodeAfterAuth(code);
              setPendingShareCode(code);
              setLockedCodeInput(code);
              setIsWelcomeAuth(false);
              setIsAuthOpen(true);
            }}
            close={() => {
              setIsShareOpen(false);
              setShareModalFocusJoinCode(false);
              if (approveRequesterUid) setApproveRequesterUid("");
            }}
          />
        </Suspense>
      )}

      {isAuthOpen && (
        <Suspense fallback={null}>
          <AuthModal
            t={t}
            isWelcomePrompt={isWelcomeAuth}
            subtitleOverride={
              isWelcomeAuth && (activeTreeId || pendingShareCode)
                ? t("sharedInviteAuthSubtitle")
                : ""
            }
            onContinueAsGuest={() => {
              try {
                sessionStorage.setItem("vv_guest_dismissed", "1");
              } catch {}
              setIsWelcomeAuth(false);
              setIsAuthOpen(false);
            }}
            onOpenJoinByCode={() => {
              try {
                sessionStorage.setItem("vv_guest_dismissed", "1");
              } catch {}
              setIsWelcomeAuth(false);
              setIsAuthOpen(false);
              setShareModalFocusJoinCode(true);
              setIsShareOpen(true);
            }}
            close={() => {
              try {
                sessionStorage.setItem("vv_guest_dismissed", "1");
              } catch {}
              setIsWelcomeAuth(false);
              setIsAuthOpen(false);
            }}
            onSignedIn={async u => {
              setUser(u);
              setIsWelcomeAuth(false);
              if (pendingJoinCodeAfterAuth) {
                const codeToJoin = pendingJoinCodeAfterAuth;
                setPendingJoinCodeAfterAuth("");
                try {
                  const found = await findTreeByShareCode(codeToJoin);
                  if (found) {
                    handleSelectTree(found.id, found);
                  }
                } catch (err) {
                  if (err?.code === "APPROVAL_REQUIRED" && err?.treeId) {
                    setPendingShareCode(err.shareCode || codeToJoin);
                    setLockedCodeInput(err.shareCode || codeToJoin);
                    if (err.treeTitle) setPendingShareTreeTitle(err.treeTitle);
                    setActiveTreeId(err.treeId);
                    setCurrentView("tree");
                    setTreeAccessDenied(true);
                    setTreeIdInUrl(err.treeId);
                  }
                }
              }
            }}
          />
        </Suspense>
      )}

      <SpotlightTutorial
        isOpen={spotlightState.isOpen}
        phase={spotlightState.phase}
        onStartTour={() => setSpotlightState({ isOpen: true, phase: "tour" })}
        onClose={handleCloseSpotlight}
        lang={treeState.lang}
        t={t}
      />

      <OnboardingToast
        currentView={currentView}
        activeTab={activeTab}
        lang={treeState.lang}
        onOpenHelpModal={() => setIsHelpModalOpen(true)}
      />

      <MobileBottomNav
        currentView={currentView}
        activeTreeId={activeTreeId}
        hasPrivateTree={hasPrivateTree}
        onCreatePrivateTree={openCreateTreeModal}
        onNavigateHome={handleNavigateHome}
        onNavigateDemo={handleNavigateDemo}
        onNavigateMyTree={handleNavigateMyTree}
        onToggleMenu={() => setIsSettingsOpen(prev => !prev)}
        isMenuOpen={isSettingsOpen}
        t={t}
      />
    </>
  );
}

export default App;

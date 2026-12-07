import React, { useEffect, useMemo, useRef, useState } from 'react';
import { validateTreeData, sanitizePhotosMap } from '../data/schema.js';
import {
  listAvailableTrees,
  findTreeByShareCode,
  canUserEditTree,
  isPhotosPayloadWithinLimit
} from '../services/treeSync.js';
import { useSmartAutoAnimate } from '../utils/useSmartAutoAnimate.js';

const DEMO_TREE_IDS = new Set(['tree_demo_sharma', 'tree_demo_kapoor', '']);

export function CreateTreeModal({
  t,
  user,
  trees,
  activeTreeId,
  hasPrivateTree = false,
  close,
  onClose,
  onOpenAuth,
  onSelectTree,
  onCreateBlank,
  onImport,
  onImportJson,
  onRestore,
  onResetDemo,
  onExportJson,
  onCopyJson,
  backupNotice = '',
  onOpenShareModal,
  onRequireSignInForCode,
  onNeedApproval
}) {
  const handleClose = close || onClose || (() => {});
  const handleImport = onImport || onImportJson;
  const handleRestore = onRestore || onResetDemo;
  const translate = typeof t === 'function' ? t : (key => key);
  const tr = (key, fallback) => {
    const val = translate(key);
    return val && val !== key ? val : fallback;
  };

  const [treeTitle, setTreeTitle] = useState('');
  const [name, setName] = useState('');
  // Default to Private (false) to protect living family members' PII by default
  const [isPublic, setIsPublic] = useState(false);
  const [importText, setImportText] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [fetchedTrees, setFetchedTrees] = useState([]);

  // Collapsible states (collapsed by default; hover-expand on desktop, tap/click toggle everywhere)
  const [isDirOpen, setIsDirOpen] = useState(false);
  const [dirForceClosed, setDirForceClosed] = useState(false);
  const [directoryTab, setDirectoryTab] = useState(user ? 'mine' : 'public');

  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [backupForceClosed, setBackupForceClosed] = useState(false);

  // Touch/click-accessible tooltip state ('join' | 'start' | null)
  const [openTooltip, setOpenTooltip] = useState(null);

  const ref = useRef(null);
  const firstRef = useRef(null);
  const mountedRef = useRef(true);
  const directoryListRef = useSmartAutoAnimate();

  useEffect(() => {
    mountedRef.current = true;
    firstRef.current?.focus();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (Array.isArray(trees)) {
      setFetchedTrees(trees);
      return undefined;
    }
    let cancelled = false;
    listAvailableTrees(user)
      .then(list => {
        if (cancelled || !mountedRef.current) return;
        const safeList = Array.isArray(list) ? list : [];
        const sorted = [...safeList].sort((a, b) => {
          const aOwned = Boolean(
            user && (a.ownerUid === user.uid || a.ownerId === user.uid || canUserEditTree(a, user))
          );
          const bOwned = Boolean(
            user && (b.ownerUid === user.uid || b.ownerId === user.uid || canUserEditTree(b, user))
          );
          if (aOwned !== bOwned) return aOwned ? -1 : 1;
          return 0;
        });
        setFetchedTrees(sorted);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, trees]);

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') handleClose();
      if (e.key === 'Tab' && ref.current) {
        const f = Array.from(
          ref.current.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter(el => el.offsetParent !== null || el.offsetWidth > 0);
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [handleClose]);

  const hideDemoArtifacts = Boolean(user) || Boolean(hasPrivateTree);

  const { myFamilyTrees, publicFamilyTrees } = useMemo(() => {
    const source = Array.isArray(trees) ? trees : fetchedTrees;
    const mine = [];
    const pub = [];

    for (const item of source) {
      if (!item) continue;
      if (item.id === 'tree_demo_sharma') continue;

      const isDemoItem = DEMO_TREE_IDS.has(item.id) || Boolean(item.isDemo);
      const isOwner = Boolean(
        item.isOwner ||
          (user && (item.ownerUid === user.uid || item.ownerId === user.uid))
      );
      const isMember = Boolean(
        item.isMember ||
          (user &&
            ((Array.isArray(item.members) && item.members.includes(user.uid)) ||
              canUserEditTree(item, user) ||
              (!item.isPublic && item.visibility !== 'public')))
      );

      if (!isDemoItem && (isOwner || isMember)) {
        mine.push(item);
      }

      const isPublicItem = item.visibility === 'public' || Boolean(item.isPublic);
      if (isPublicItem && (!hideDemoArtifacts || !isDemoItem)) {
        pub.push(item);
      }
    }

    return { myFamilyTrees: mine, publicFamilyTrees: pub };
  }, [trees, fetchedTrees, user, hideDemoArtifacts]);

  const showCanonicalDemo = !hideDemoArtifacts;
  const totalPublicCount = publicFamilyTrees.length + (showCanonicalDemo ? 1 : 0);
  const totalDirectoryCount = myFamilyTrees.length + totalPublicCount;

  const handleToggleDirectory = () => {
    if (isDirOpen) {
      setIsDirOpen(false);
      setDirForceClosed(true);
    } else {
      setIsDirOpen(true);
      setDirForceClosed(false);
    }
  };

  const handleToggleBackup = () => {
    if (isBackupOpen) {
      setIsBackupOpen(false);
      setBackupForceClosed(true);
    } else {
      setIsBackupOpen(true);
      setBackupForceClosed(false);
    }
  };

  const handleJoinByCode = async e => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (!clean) return;
    setBusy(true);
    setMsg('');
    try {
      const found = await findTreeByShareCode(clean);
      if (!mountedRef.current) return;
      if (found) {
        onSelectTree?.(found.id, found);
        handleClose();
      } else {
        setMsg(translate('joinByCodeNotFound'));
      }
    } catch (err) {
      if (!mountedRef.current) return;
      if (err?.code === 'AUTH_REQUIRED') {
        if (onRequireSignInForCode) {
          onRequireSignInForCode(clean);
          return;
        }
        setMsg('Please sign in first to request access or open a shared tree.');
      } else if (err?.code === 'APPROVAL_REQUIRED' && err?.treeId) {
        if (onNeedApproval) {
          onNeedApproval(err.treeId, err.shareCode || clean, err.treeTitle || '');
        } else {
          onSelectTree?.(err.treeId);
        }
        handleClose();
      } else if (err?.code === 'functions/resource-exhausted') {
        setMsg('Too many attempts. Please wait a few minutes and try again.');
      } else {
        setMsg(translate('joinByCodeNotFound'));
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const startBlank = async e => {
    e.preventDefault();
    if (!user) {
      onOpenAuth?.();
      return;
    }
    if (!name.trim()) {
      setMsg(translate('createNeedName'));
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      await onCreateBlank?.({
        title: treeTitle.trim() || `${name.trim()} Family Tree`,
        rootName: name.trim(),
        isPublic
      });
    } catch (err) {
      if (mountedRef.current) {
        setMsg(err?.message || 'Could not create tree. Please try again.');
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const doImport = async () => {
    if (!user) {
      onOpenAuth?.();
      return;
    }
    setMsg('');
    setBusy(true);
    try {
      let parsed;
      try {
        parsed = JSON.parse(importText);
      } catch {
        throw new Error(translate('importBad'));
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error(translate('importBad'));
      }
      const res = validateTreeData(parsed.data);
      if (!res.valid) {
        throw new Error(res.error || translate('importBad'));
      }

      const photos = sanitizePhotosMap(parsed.photos);
      if (!isPhotosPayloadWithinLimit(photos)) {
        if (mountedRef.current) setMsg(translate('noSpace'));
        return;
      }

      await handleImport?.({
        title: treeTitle.trim() || parsed.title || 'Imported Family Tree',
        data: parsed.data,
        photos,
        isPublic
      });
    } catch (err) {
      if (mountedRef.current) {
        setMsg(err?.message || translate('importBad'));
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const renderTreeRow = item => {
    const isUserOwner = Boolean(
      item.isOwner || (user && (item.ownerUid === user.uid || item.ownerId === user.uid))
    );
    const isUserEditor = !isUserOwner && canUserEditTree(item, user);
    const isItemPublic = item.visibility === 'public' || Boolean(item.isPublic);
    const badgeText = isUserOwner
      ? (!isItemPublic ? translate('privateBadge') : translate('ownerBadge'))
      : isUserEditor
      ? translate('coEditorBadge')
      : !isItemPublic
      ? translate('sharedWithYouBadge')
      : translate('readOnlyBadge');

    return (
      <li key={item.id}>
        <div>
          <strong>{item.title}</strong>
          <span className="muted">
            {' '}
            · {item.data?.people?.length || 0} · {badgeText}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {isUserOwner && onOpenShareModal && (
            <button
              type="button"
              className="chip"
              onClick={() => {
                onSelectTree?.(item.id, item);
                onOpenShareModal();
              }}
            >
              {translate('shareTreeBtn')}
            </button>
          )}
          <button
            type="button"
            className="chip"
            onClick={() => {
              onSelectTree?.(item.id, item);
              handleClose();
            }}
          >
            {activeTreeId === item.id ? '✓ ' : ''}
            {translate('openTreeBtn')}
          </button>
        </div>
      </li>
    );
  };

  return (
    <div className="overlay" onMouseDown={e => e.target === e.currentTarget && handleClose()}>
      <div
        ref={ref}
        className="sheet create-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-title"
      >
        <button className="x" type="button" aria-label={translate('close')} onClick={handleClose}>
          ×
        </button>
        <h2 id="create-title">{translate('createTitle')}</h2>

        {/* 0. Quick Join by Family Access Code (with Hover Comment-Bubble Tooltip) */}
        <form className="create-option ct-has-tooltip" onSubmit={handleJoinByCode}>
          <div className="ct-heading-row">
            <h3>{tr('joinByCodeTitle', 'Join a Family Tree with an Access Code')}</h3>
            <div className={`ct-tooltip-wrap${openTooltip === 'join' ? ' is-open' : ''}`}>
              <button
                type="button"
                className="ct-tooltip-trigger"
                aria-label={tr('joinByCodeHelpAria', 'About joining with an Access Code')}
                aria-describedby="ct-tooltip-join"
                aria-expanded={openTooltip === 'join'}
                onClick={() => setOpenTooltip(prev => (prev === 'join' ? null : 'join'))}
              >
                ?
              </button>
              <div id="ct-tooltip-join" role="tooltip" className="ct-tooltip-bubble">
                {tr(
                  'joinByCodeBody',
                  'If a family member shared a Family Access Code (e.g. VERMA-2026) with you, enter it below to open your shared family lineage.'
                )}
              </div>
            </div>
          </div>
          <div className="ct-join-row">
            <input
              ref={!user ? firstRef : null}
              type="text"
              className="ct-join-input"
              placeholder={translate('joinByCodePh')}
              value={joinCode}
              onChange={e => {
                setJoinCode(e.target.value.toUpperCase());
                setMsg('');
              }}
            />
            <button type="submit" className="btn" disabled={busy || !joinCode.trim()}>
              {translate('joinByCodeBtn')}
            </button>
          </div>
        </form>

        {/* 1. Collapsible Family Trees Directory (Your Families | Public Family Trees) */}
        <div
          className={`ct-collapsible ct-directory-collapsible${isDirOpen ? ' is-open' : ''}${
            dirForceClosed ? ' is-force-closed' : ''
          }`}
          data-collapsible="directory"
          onMouseLeave={() => setDirForceClosed(false)}
        >
          <div className="ct-collapsible-head">
            <button
              type="button"
              className="ct-collapsible-trigger"
              aria-expanded={isDirOpen}
              aria-controls="ct-directory-panel"
              onClick={handleToggleDirectory}
            >
              <span className="ct-collapsible-title-group">
                <span className="ct-collapsible-title">
                  {tr('familyTreesDirectoryTitle', 'Family Trees Directory')}
                </span>
                <span className="ct-collapsible-count">{totalDirectoryCount}</span>
              </span>
              <span className="ct-collapsible-chevron" aria-hidden="true">
                ▾
              </span>
            </button>
            <div className={`ct-tooltip-wrap ct-head-tooltip${openTooltip === 'directory' ? ' is-open' : ''}`}>
              <button
                type="button"
                className="ct-tooltip-trigger"
                aria-label={tr('directoryHelpAria', 'About Family Trees Directory')}
                aria-describedby="ct-tooltip-directory"
                aria-expanded={openTooltip === 'directory'}
                onClick={e => {
                  e.stopPropagation();
                  setOpenTooltip(prev => (prev === 'directory' ? null : 'directory'));
                }}
              >
                ?
              </button>
              <div id="ct-tooltip-directory" role="tooltip" className="ct-tooltip-bubble">
                {tr(
                  'directoryHelpBody',
                  'Switch between your own private or shared family trees and public community lineages.'
                )}
              </div>
            </div>
          </div>

          <div id="ct-directory-panel" className="ct-collapsible-body">
            <div className="ct-collapsible-inner">
              <div className="ct-collapsible-content">
                <div
                  className="ct-dir-tabs"
                  role="tablist"
                  aria-label={tr('familyTreesDirectoryTitle', 'Family Trees Directory')}
                  style={{ '--seg-idx': directoryTab === 'public' ? 1 : 0 }}
                >
                  <span className="ct-seg-glider" aria-hidden="true" />
                  <button
                    type="button"
                    role="tab"
                    className="ct-dir-tab"
                    aria-selected={directoryTab === 'mine'}
                    onClick={() => setDirectoryTab('mine')}
                  >
                    <span>{tr('yourFamiliesTab', 'Your Families')}</span>
                    <span className="ct-dir-tab-count">{myFamilyTrees.length}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    className="ct-dir-tab"
                    aria-selected={directoryTab === 'public'}
                    onClick={() => setDirectoryTab('public')}
                  >
                    <span>{tr('publicFamiliesTab', 'Public Family Trees')}</span>
                    <span className="ct-dir-tab-count">{totalPublicCount}</span>
                  </button>
                </div>

                {directoryTab === 'mine' ? (
                  myFamilyTrees.length > 0 ? (
                    <ul className="tree-directory" ref={directoryListRef}>
                      {myFamilyTrees.map(renderTreeRow)}
                    </ul>
                  ) : (
                    <p className="ct-dir-empty">
                      {user
                        ? tr(
                            'yourFamiliesEmptySignedIn',
                            'No private or shared family trees yet. Start a new tree below or join with an Access Code.'
                          )
                        : tr(
                            'yourFamiliesEmptySignedOut',
                            'Sign in to view or manage your own family trees.'
                          )}
                    </p>
                  )
                ) : totalPublicCount > 0 ? (
                  <ul className="tree-directory" ref={directoryListRef}>
                    {showCanonicalDemo && (
                      <li>
                        <div>
                          <strong>{translate('canonicalTreeName')}</strong>
                          <span className="muted"> · {translate('readOnlyBadge')}</span>
                        </div>
                        <button
                          type="button"
                          className="chip"
                          onClick={() => {
                            onSelectTree?.('');
                            handleClose();
                          }}
                        >
                          {activeTreeId === '' ? '✓ ' : ''}
                          {translate('openTreeBtn')}
                        </button>
                      </li>
                    )}
                    {publicFamilyTrees.map(renderTreeRow)}
                  </ul>
                ) : (
                  <p className="ct-dir-empty">
                    {tr('publicFamiliesEmpty', 'No public community trees available right now.')}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 2. Start a New Tree (with Auth Gate & Hover Comment-Bubble Tooltip) */}
        {!user ? (
          <div className="create-option auth-gate-box ct-has-tooltip">
            <div className="ct-heading-row">
              <h3>{translate('createBlankTitle')}</h3>
              <div className={`ct-tooltip-wrap${openTooltip === 'start' ? ' is-open' : ''}`}>
                <button
                  type="button"
                  className="ct-tooltip-trigger"
                  aria-label={tr('createBlankHelpAria', 'About starting a new tree')}
                  aria-describedby="ct-tooltip-start-guest"
                  aria-expanded={openTooltip === 'start'}
                  onClick={() => setOpenTooltip(prev => (prev === 'start' ? null : 'start'))}
                >
                  ?
                </button>
                <div id="ct-tooltip-start-guest" role="tooltip" className="ct-tooltip-bubble">
                  {tr(
                    'authRequiredNotice',
                    'Sign in is required to create or import your own family tree.'
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn ct-start-submit"
              onClick={() => {
                onOpenAuth?.();
              }}
            >
              {translate('signInToCreateBtn')}
            </button>
          </div>
        ) : (
          <form className="create-option ct-start-form ct-has-tooltip" onSubmit={startBlank}>
            <div className="ct-heading-row">
              <h3>{translate('createBlankTitle')}</h3>
              <div className={`ct-tooltip-wrap${openTooltip === 'start' ? ' is-open' : ''}`}>
                <button
                  type="button"
                  className="ct-tooltip-trigger"
                  aria-label={tr('createBlankHelpAria', 'About starting a new tree')}
                  aria-describedby="ct-tooltip-start"
                  aria-expanded={openTooltip === 'start'}
                  onClick={() => setOpenTooltip(prev => (prev === 'start' ? null : 'start'))}
                >
                  ?
                </button>
                <div id="ct-tooltip-start" role="tooltip" className="ct-tooltip-bubble">
                  {tr(
                    'createBlankBody',
                    'Begin with one person and grow the tree from there.'
                  )}
                </div>
              </div>
            </div>
            <div className="field">
              <label htmlFor="ct-title">{translate('treeTitleLabel')}</label>
              <input
                ref={firstRef}
                id="ct-title"
                placeholder={translate('treeTitlePh')}
                value={treeTitle}
                onChange={e => setTreeTitle(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="ct-name">{translate('createBlankName')}</label>
              <input
                id="ct-name"
                value={name}
                onChange={e => {
                  setName(e.target.value);
                  setMsg('');
                }}
              />
            </div>
            <div className="field">
              <div className="ct-label-row">
                <span className="lbl">{translate('visibilityLabel')}</span>
                <div className={`ct-tooltip-wrap${openTooltip === 'visibility' ? ' is-open' : ''}`}>
                  <button
                    type="button"
                    className="ct-tooltip-trigger"
                    aria-label={tr('visibilityHelpAria', 'About tree visibility')}
                    aria-describedby="ct-tooltip-visibility"
                    aria-expanded={openTooltip === 'visibility'}
                    onClick={() => setOpenTooltip(prev => (prev === 'visibility' ? null : 'visibility'))}
                  >
                    ?
                  </button>
                  <div id="ct-tooltip-visibility" role="tooltip" className="ct-tooltip-bubble">
                    {tr(
                      'visibilityHelpBody',
                      'Private trees are visible only to you and approved relatives. Public trees can be viewed read-only by anyone with the link.'
                    )}
                  </div>
                </div>
              </div>
              <div
                className="seg ct-vis-seg"
                role="group"
                aria-label={translate('visibilityLabel')}
                style={{ '--seg-idx': isPublic ? 1 : 0 }}
              >
                <span className="ct-seg-glider" aria-hidden="true" />
                <button
                  type="button"
                  className="zbtn"
                  aria-pressed={!isPublic}
                  onClick={() => setIsPublic(false)}
                >
                  {translate('visPrivate')}
                </button>
                <button
                  type="button"
                  className="zbtn"
                  aria-pressed={isPublic}
                  onClick={() => setIsPublic(true)}
                >
                  {translate('visPublic')}
                </button>
              </div>
            </div>
            <button type="submit" className="btn ct-start-submit" disabled={busy}>
              {translate('createBlankStart')}
            </button>
          </form>
        )}

        {/* 3. Consolidated Collapsible Import / Export Backup Menu */}
        <div
          className={`ct-collapsible ct-backup-collapsible${isBackupOpen ? ' is-open' : ''}${
            backupForceClosed ? ' is-force-closed' : ''
          }`}
          data-collapsible="backup"
          onMouseLeave={() => setBackupForceClosed(false)}
        >
          <div className="ct-collapsible-head">
            <button
              type="button"
              className="ct-collapsible-trigger"
              aria-expanded={isBackupOpen}
              aria-controls="ct-backup-panel"
              onClick={handleToggleBackup}
            >
              <span className="ct-collapsible-title-group">
                <span className="ct-collapsible-title">
                  {tr('importExportBackupTitle', 'Import / Export Backup')}
                </span>
              </span>
              <span className="ct-collapsible-chevron" aria-hidden="true">
                ▾
              </span>
            </button>
            <div className={`ct-tooltip-wrap ct-head-tooltip${openTooltip === 'backup' ? ' is-open' : ''}`}>
              <button
                type="button"
                className="ct-tooltip-trigger"
                aria-label={tr('backupHelpAria', 'About Import and Export Backup')}
                aria-describedby="ct-tooltip-backup"
                aria-expanded={openTooltip === 'backup'}
                onClick={e => {
                  e.stopPropagation();
                  setOpenTooltip(prev => (prev === 'backup' ? null : 'backup'));
                }}
              >
                ?
              </button>
              <div id="ct-tooltip-backup" role="tooltip" className="ct-tooltip-bubble">
                {tr(
                  'backupHelpSub',
                  'Export a portable JSON snapshot of this lineage or restore from a previous backup.'
                )}
              </div>
            </div>
          </div>

          <div id="ct-backup-panel" className="ct-collapsible-body">
            <div className="ct-collapsible-inner">
              <div className="ct-collapsible-content">
                {(onExportJson || onCopyJson) && (
                  <>
                    <div className="ct-backup-export-row">
                      {onExportJson && (
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => onExportJson?.()}
                        >
                          {tr('downloadJsonBtn', 'Download JSON')}
                        </button>
                      )}
                      {onCopyJson && (
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => onCopyJson?.()}
                        >
                          {tr('copyJsonBtn', 'Copy JSON')}
                        </button>
                      )}
                    </div>
                    {backupNotice && (
                      <p className="ct-backup-notice" role="status">
                        {backupNotice}
                      </p>
                    )}
                    <div className="ct-backup-divider" aria-hidden="true" />
                  </>
                )}

                <div className="field">
                  <label htmlFor="ct-import">{translate('importLbl')}</label>
                  <textarea
                    id="ct-import"
                    rows={3}
                    placeholder={translate('importPh')}
                    value={importText}
                    onChange={e => {
                      setImportText(e.target.value);
                      setMsg('');
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="btn ghost ct-backup-import-btn"
                  disabled={!importText.trim() || busy}
                  onClick={doImport}
                >
                  {translate('createImportBtn')}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 4. Reset Public Demo Tree — ONLY visible to unauthenticated visitors without a private tree */}
        {!hideDemoArtifacts && typeof handleRestore === 'function' && (
          <div className="create-option">
            <h3>{translate('createRestoreTitle')}</h3>
            <p className="muted">{translate('createRestoreBody')}</p>
            <button
              type="button"
              className="btn ghost"
              onClick={() => (confirmRestore ? handleRestore() : setConfirmRestore(true))}
              onBlur={() => setConfirmRestore(false)}
            >
              {confirmRestore ? translate('resetSure') : translate('createRestoreBtn')}
            </button>
          </div>
        )}

        {msg && (
          <p className="msg" role="status">
            {msg}
          </p>
        )}
      </div>
    </div>
  );
}

export default CreateTreeModal;

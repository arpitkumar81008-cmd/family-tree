import React, { useEffect, useRef, useState } from 'react';
import {
  getTreeSharingSettings,
  updateTreeSharingSettings,
  findTreeByShareCode,
  generatePrivateShareToken,
  buildPrivateShareUrl,
  submitJoinRequest,
  subscribePendingJoinRequests,
  respondToJoinRequest,
  updateTreeMemberRole,
  revokeTreeMember
} from '../services/treeSync.js';
import { sendOwnerJoinRequestEmail } from '../services/joinNotifications.js';

export function ShareTreeModal({
  t,
  user,
  activeTreeId,
  activeTreeMeta,
  highlightRequesterUid = '',
  initialFocusJoinCode = false,
  onUpdateTreeMeta,
  onSelectTree,
  onOpenAuth,
  onRequireSignInForCode,
  close,
  onClose
}) {
  const handleClose = close || onClose || (() => {});
  const tr = (key, fallback) => {
    const res = typeof t === 'function' ? t(key) : '';
    return !res || res === key ? fallback : res;
  };
  const isOwner = Boolean(
    user?.uid && activeTreeId && activeTreeMeta && activeTreeMeta.ownerUid === user.uid
  );

  const [isPublic, setIsPublic] = useState(Boolean(activeTreeMeta?.isPublic));
  const [shareCode, setShareCode] = useState(activeTreeMeta?.shareCode || '');
  const [shareCodeRole, setShareCodeRole] = useState(
    activeTreeMeta?.shareCodeRole === 'editor' ? 'editor' : 'viewer'
  );
  const [memberDirectory, setMemberDirectory] = useState(
    activeTreeMeta?.memberDirectory && typeof activeTreeMeta.memberDirectory === 'object'
      ? activeTreeMeta.memberDirectory
      : {}
  );

  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [msg, setMsg] = useState('');
  const [joinMsg, setJoinMsg] = useState('');
  const [joinNotifyLinks, setJoinNotifyLinks] = useState(null);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [requestActionMsg, setRequestActionMsg] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [busy, setBusy] = useState(false);

  const ref = useRef(null);
  const firstRef = useRef(null);
  const mountedRef = useRef(true);
  const copyLinkTimerRef = useRef(null);
  const copyCodeTimerRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    firstRef.current?.focus();
    return () => {
      mountedRef.current = false;
      if (copyLinkTimerRef.current) clearTimeout(copyLinkTimerRef.current);
      if (copyCodeTimerRef.current) clearTimeout(copyCodeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setIsPublic(Boolean(activeTreeMeta?.isPublic));
    setShareCode(activeTreeMeta?.shareCode || '');
    setShareCodeRole(activeTreeMeta?.shareCodeRole === 'editor' ? 'editor' : 'viewer');
    if (activeTreeMeta?.memberDirectory && typeof activeTreeMeta.memberDirectory === 'object') {
      setMemberDirectory(activeTreeMeta.memberDirectory);
    }
  }, [activeTreeMeta]);

  useEffect(() => {
    let cancelled = false;
    if (!isOwner || !activeTreeId) return undefined;
    getTreeSharingSettings(activeTreeId)
      .then(settings => {
        if (cancelled || !mountedRef.current || !settings) return;
        setShareCode(settings.shareCode || '');
        setShareCodeRole(settings.shareCodeRole === 'editor' ? 'editor' : 'viewer');
        if (settings.memberDirectory && typeof settings.memberDirectory === 'object') {
          setMemberDirectory(settings.memberDirectory);
        }
      })
      .catch(() => {});
    const unsubRequests = subscribePendingJoinRequests(activeTreeId, list => {
      if (!cancelled && mountedRef.current) {
        setPendingRequests(Array.isArray(list) ? list : []);
      }
    });
    return () => {
      cancelled = true;
      unsubRequests?.();
    };
  }, [isOwner, activeTreeId]);

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') {
        handleClose();
      } else if (e.key === 'Tab' && ref.current) {
        const focusable = Array.from(
          ref.current.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter(el => el.offsetParent !== null || el.offsetWidth > 0);
        if (focusable.length) {
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [handleClose]);

  const applySharingPatch = async patch => {
    if (!isOwner || !activeTreeId) return false;
    setBusy(true);
    setMsg('');
    try {
      const updated = await updateTreeSharingSettings(activeTreeId, patch, user);
      if (updated && mountedRef.current) {
        onUpdateTreeMeta?.(updated);
      }
      return Boolean(updated);
    } catch (err) {
      if (mountedRef.current) {
        setMsg(err?.message || 'Could not update sharing settings.');
      }
      return false;
    } finally {
      if (mountedRef.current) {
        setBusy(false);
      }
    }
  };

  const handleToggleVisibility = async nextPublic => {
    const prevPublic = isPublic;
    setIsPublic(nextPublic);
    const ok = await applySharingPatch({ isPublic: nextPublic });
    if (!ok && mountedRef.current) {
      setIsPublic(prevPublic);
    }
  };

  const handleGenerateCode = () => {
    setShareCode(generatePrivateShareToken());
  };

  const handleSaveCode = async e => {
    e?.preventDefault?.();
    const clean = shareCode.trim().toUpperCase();
    if (clean && !/^[A-Z0-9][A-Z0-9_-]{5,31}$/.test(clean)) {
      setMsg(
        tr(
          'shareCodeMinLenError',
          'Access code must be at least 6 characters (letters, numbers, - or _).'
        )
      );
      return;
    }
    const prevCode = activeTreeMeta?.shareCode || '';
    setShareCode(clean);
    const ok = await applySharingPatch({
      shareCode: clean,
      shareCodeRole
    });
    if (!mountedRef.current) return;
    if (ok) {
      setMsg(t('shareCodeSavedMsg'));
    } else {
      setShareCode(prevCode);
    }
  };

  const handleCopyInviteLink = async () => {
    try {
      let cleanCode = shareCode.trim().toUpperCase();
      if (!cleanCode && isOwner && activeTreeId) {
        cleanCode = generatePrivateShareToken();
        setShareCode(cleanCode);
        await applySharingPatch({
          shareCode: cleanCode,
          shareCodeRole
        });
      }
      const shareUrl = buildPrivateShareUrl(activeTreeId, cleanCode);
      await navigator.clipboard.writeText(shareUrl);
      if (!mountedRef.current) return;
      setCopiedLink(true);
      if (copyLinkTimerRef.current) clearTimeout(copyLinkTimerRef.current);
      copyLinkTimerRef.current = setTimeout(() => {
        if (mountedRef.current) setCopiedLink(false);
      }, 2000);
    } catch {}
  };

  const handleCopyCode = async () => {
    try {
      const cleanCode = shareCode.trim().toUpperCase();
      if (!cleanCode) return;
      await navigator.clipboard.writeText(cleanCode);
      if (!mountedRef.current) return;
      setCopiedCode(true);
      if (copyCodeTimerRef.current) clearTimeout(copyCodeTimerRef.current);
      copyCodeTimerRef.current = setTimeout(() => {
        if (mountedRef.current) setCopiedCode(false);
      }, 2000);
    } catch {}
  };

  const handleRespondRequest = async (reqItem, approve, role = 'viewer') => {
    if (!isOwner || !activeTreeId || !reqItem?.requesterUid) return;
    setBusy(true);
    setRequestActionMsg('');
    try {
      await respondToJoinRequest(activeTreeId, reqItem.requesterUid, { approve, role }, user);
      if (!mountedRef.current) return;
      setPendingRequests(prev => prev.filter(r => r.requesterUid !== reqItem.requesterUid));
      if (approve) {
        const uid = reqItem.requesterUid;
        const currCollabs = Array.isArray(activeTreeMeta?.collaboratorUids)
          ? activeTreeMeta.collaboratorUids
          : [];
        const currViewers = Array.isArray(activeTreeMeta?.viewerUids)
          ? activeTreeMeta.viewerUids
          : [];
        const nextCollabs =
          role === 'editor'
            ? Array.from(new Set([...currCollabs, uid]))
            : currCollabs.filter(id => id !== uid);
        const nextViewers =
          role === 'viewer'
            ? Array.from(new Set([...currViewers.filter(id => id !== uid), uid]))
            : currViewers.filter(id => id !== uid);
        const nextDir = {
          ...memberDirectory,
          [uid]: {
            name: reqItem.requesterName || '',
            email: reqItem.requesterEmail || '',
            role
          }
        };
        setMemberDirectory(nextDir);
        onUpdateTreeMeta?.({
          collaboratorUids: nextCollabs,
          viewerUids: nextViewers,
          memberDirectory: nextDir
        });
      }
      setRequestActionMsg(approve ? t('requestApprovedMsg') : t('requestDeclinedMsg'));
    } catch (err) {
      if (mountedRef.current) {
        setRequestActionMsg(err?.message || 'Could not update request.');
      }
    } finally {
      if (mountedRef.current) {
        setBusy(false);
      }
    }
  };

  const handleChangeMemberRole = async (targetUid, newRole) => {
    if (!isOwner || !activeTreeId || !targetUid) return;
    setBusy(true);
    setMsg('');
    try {
      const updated = await updateTreeMemberRole(activeTreeId, targetUid, newRole, user);
      if (!mountedRef.current || !updated) return;
      setMemberDirectory(updated.memberDirectory);
      onUpdateTreeMeta?.(updated);
      setMsg(tr('memberUpdatedMsg', 'Member access updated!'));
    } catch (err) {
      if (mountedRef.current) {
        setMsg(err?.message || 'Could not update member role.');
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const handleRevokeMember = async targetUid => {
    if (!isOwner || !activeTreeId || !targetUid) return;
    setBusy(true);
    setMsg('');
    try {
      const updated = await revokeTreeMember(activeTreeId, targetUid, user);
      if (!mountedRef.current || !updated) return;
      setMemberDirectory(updated.memberDirectory);
      onUpdateTreeMeta?.(updated);
      setMsg(tr('memberRevokedMsg', 'Access revoked.'));
    } catch (err) {
      if (mountedRef.current) {
        setMsg(err?.message || 'Could not revoke member access.');
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const handleJoinByCode = async e => {
    e.preventDefault();
    const raw = joinCodeInput.trim();
    if (!raw) return;
    setBusy(true);
    setJoinMsg('');
    setJoinNotifyLinks(null);
    try {
      const found = await findTreeByShareCode(raw);
      if (!mountedRef.current) return;
      if (found) {
        onSelectTree?.(found.id, found);
        handleClose();
      } else {
        setJoinMsg(t('joinByCodeNotFound'));
      }
    } catch (err) {
      if (!mountedRef.current) return;
      if (err?.code === 'AUTH_REQUIRED') {
        if (onRequireSignInForCode) {
          onRequireSignInForCode(raw);
          return;
        }
        setJoinMsg('Please sign in first to request access or open a shared tree.');
      } else if (err?.code === 'APPROVAL_REQUIRED' && err?.treeId) {
        try {
          const requestedRole = err.shareCodeRole === 'editor' ? 'editor' : 'viewer';
          await submitJoinRequest(err.treeId, {
            requestedRole,
            shareCode: err.shareCode || raw.toUpperCase(),
            user
          });
          const notifyRes = await sendOwnerJoinRequestEmail({
            treeId: err.treeId,
            treeTitle: err.treeTitle || '',
            requesterUid: user.uid,
            requesterName: user.displayName || '',
            requesterEmail: user.email || '',
            requestedRole
          });
          if (!mountedRef.current) return;
          setJoinNotifyLinks(notifyRes);
          const treeLabel = err.treeTitle ? ` (${err.treeTitle})` : '';
          setJoinMsg(
            `${notifyRes.sent ? `${t('requestAccessSuccess')} ${t('ownerEmailSentAuto')}` : t('requestAccessSuccess')}${treeLabel}`
          );
        } catch (reqErr) {
          if (mountedRef.current) {
            setJoinMsg(reqErr?.message || t('joinByCodeNotFound'));
          }
        }
      } else if (err?.code === 'functions/resource-exhausted') {
        setJoinMsg('Too many attempts. Please wait a few minutes and try again.');
      } else {
        setJoinMsg(t('joinByCodeNotFound'));
      }
    } finally {
      if (mountedRef.current) {
        setBusy(false);
      }
    }
  };

  const approvedMembers = (() => {
    const editors = Array.isArray(activeTreeMeta?.collaboratorUids) ? activeTreeMeta.collaboratorUids : [];
    const viewers = Array.isArray(activeTreeMeta?.viewerUids) ? activeTreeMeta.viewerUids : [];
    const byUid = new Map();
    editors.forEach(uid => {
      if (!uid || uid === activeTreeMeta?.ownerUid) return;
      const meta = memberDirectory?.[uid] || {};
      byUid.set(uid, {
        uid,
        role: 'editor',
        name: meta.name || '',
        email: meta.email || ''
      });
    });
    viewers.forEach(uid => {
      if (!uid || uid === activeTreeMeta?.ownerUid || byUid.has(uid)) return;
      const meta = memberDirectory?.[uid] || {};
      byUid.set(uid, {
        uid,
        role: 'viewer',
        name: meta.name || '',
        email: meta.email || ''
      });
    });
    return Array.from(byUid.values());
  })();

  return (
    <div className="overlay" onMouseDown={e => e.target === e.currentTarget && handleClose()}>
      <div
        ref={ref}
        className="sheet create-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
      >
        <button className="x" type="button" aria-label={t('close')} onClick={handleClose}>
          ×
        </button>
        <h2 id="share-modal-title">{t('shareModalTitle')}</h2>
        <p className="muted" style={{ marginBottom: '16px' }}>
          {t('shareModalSub')}
        </p>

        {/* Quick Join by Family Access Code (for relatives visiting the site) */}
        <form className="create-option" onSubmit={handleJoinByCode}>
          <h3>{t('joinByCodeTitle')}</h3>
          <p className="muted" style={{ fontSize: '13px', marginBottom: '10px' }}>
            {t('joinByCodeBody')}
          </p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <input
              ref={!isOwner || initialFocusJoinCode ? firstRef : null}
              type="text"
              placeholder={t('joinByCodePh')}
              value={joinCodeInput}
              onChange={e => {
                setJoinCodeInput(e.target.value.toUpperCase());
                setJoinMsg('');
              }}
              style={{ flex: '1 1 200px', textTransform: 'uppercase', fontWeight: 600 }}
            />
            <button type="submit" className="btn" disabled={busy || !joinCodeInput.trim()}>
              {t('joinByCodeBtn')}
            </button>
          </div>
          {joinMsg && <p className="msg">{joinMsg}</p>}
          {joinNotifyLinks && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
              <a
                href={joinNotifyLinks.mailtoUrl}
                className="btn primary"
                style={{ fontSize: '12px', textDecoration: 'none' }}
              >
                {t('notifyOwnerEmailBtn')}
              </a>
            </div>
          )}
        </form>

        {/* Owner Sharing Controls */}
        {isOwner ? (
          <>
            {/* Pending Access Requests (Spark-plan owner approval) */}
            {(pendingRequests.length > 0 || highlightRequesterUid || requestActionMsg) && (
              <div className="create-option" style={{ borderColor: 'var(--accent, #2563eb)' }}>
                <h3>
                  {t('pendingRequestsTitle')} ({pendingRequests.length})
                </h3>
                <p className="muted" style={{ fontSize: '13px', marginBottom: '10px' }}>
                  {t('pendingRequestsSub')}
                </p>
                {pendingRequests.length === 0 ? (
                  <p className="muted" style={{ fontSize: '13px' }}>
                    {t('pendingRequestsEmpty')}
                  </p>
                ) : (
                  <div style={{ display: 'grid', gap: '8px' }}>
                    {pendingRequests.map(reqItem => {
                      const isHighlighted =
                        highlightRequesterUid && reqItem.requesterUid === highlightRequesterUid;
                      return (
                        <div
                          key={reqItem.requesterUid}
                          style={{
                            padding: '10px',
                            borderRadius: '8px',
                            border: isHighlighted
                              ? '2px solid var(--accent, #2563eb)'
                              : '1px solid var(--border, #d4d4d8)',
                            display: 'grid',
                            gap: '6px'
                          }}
                        >
                          <div style={{ fontSize: '13px', fontWeight: 600 }}>
                            {reqItem.requesterName || reqItem.requesterEmail || reqItem.requesterUid}
                            {reqItem.requesterEmail && reqItem.requesterName
                              ? ` (${reqItem.requesterEmail})`
                              : ''}
                            {reqItem.shareCode && (
                              <span
                                className="chip"
                                style={{ marginLeft: 8, fontSize: 11, padding: '2px 8px' }}
                              >
                                {tr('codeAttachedBadge', 'Valid code')}: {reqItem.shareCode}
                              </span>
                            )}
                          </div>
                          {reqItem.note && (
                            <div className="muted" style={{ fontSize: '12px' }}>
                              “{reqItem.note}”
                            </div>
                          )}
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn"
                              style={{ fontSize: '12px' }}
                              disabled={busy}
                              onClick={() => handleRespondRequest(reqItem, true, 'viewer')}
                            >
                              {t('approveViewerBtn')}
                            </button>
                            <button
                              type="button"
                              className="btn primary"
                              style={{ fontSize: '12px' }}
                              disabled={busy}
                              onClick={() => handleRespondRequest(reqItem, true, 'editor')}
                            >
                              {t('approveEditorBtn')}
                            </button>
                            <button
                              type="button"
                              className="btn"
                              style={{ fontSize: '12px' }}
                              disabled={busy}
                              onClick={() => handleRespondRequest(reqItem, false)}
                            >
                              {t('declineRequestBtn')}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {requestActionMsg && <p className="msg">{requestActionMsg}</p>}
              </div>
            )}
            {/* 1. Tree Visibility Toggle */}
            <div className="create-option">
              <h3>{t('shareVisSectionTitle')}</h3>
              <p className="muted" style={{ fontSize: '13px', marginBottom: '10px' }}>
                {t('shareVisSectionSub')}
              </p>
              <div className="seg" role="group" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="zbtn"
                  aria-pressed={!isPublic}
                  disabled={busy}
                  onClick={() => handleToggleVisibility(false)}
                >
                  {t('shareVisPrivateBtn')}
                </button>
                <button
                  type="button"
                  className="zbtn"
                  aria-pressed={isPublic}
                  disabled={busy}
                  onClick={() => handleToggleVisibility(true)}
                >
                  {t('shareVisPublicBtn')}
                </button>
              </div>
            </div>

            {/* 2. Family Access Code & WhatsApp Invite Link */}
            <form className="create-option" onSubmit={handleSaveCode}>
              <h3>{t('shareCodeSectionTitle')}</h3>
              <p className="muted" style={{ fontSize: '13px', marginBottom: '10px' }}>
                {t('shareCodeSectionSub')}
              </p>
              <div className="field">
                <label htmlFor="share-code-input">{t('shareCodeLabel')}</label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <input
                    ref={isOwner && !initialFocusJoinCode ? firstRef : null}
                    id="share-code-input"
                    type="text"
                    placeholder={t('shareCodePlaceholder')}
                    value={shareCode}
                    onChange={e => setShareCode(e.target.value.toUpperCase())}
                    style={{ flex: '1 1 160px', textTransform: 'uppercase', fontWeight: 700 }}
                  />
                  <button
                    type="button"
                    className="zbtn"
                    onClick={handleGenerateCode}
                  >
                    {t('shareCodeGenerateBtn')}
                  </button>
                  <button type="submit" className="btn" disabled={busy}>
                    {t('shareCodeSaveBtn')}
                  </button>
                </div>
              </div>

              <div className="field" style={{ marginTop: '10px' }}>
                <span className="lbl">{t('shareCodeRoleLabel')}</span>
                <div className="seg" role="group">
                  <button
                    type="button"
                    className="zbtn"
                    aria-pressed={shareCodeRole === 'viewer'}
                    onClick={async () => {
                      setShareCodeRole('viewer');
                      if (shareCode.trim()) {
                        await applySharingPatch({
                          shareCode: shareCode.trim().toUpperCase(),
                          shareCodeRole: 'viewer'
                        });
                      }
                    }}
                  >
                    {t('shareRoleViewer')}
                  </button>
                  <button
                    type="button"
                    className="zbtn"
                    aria-pressed={shareCodeRole === 'editor'}
                    onClick={async () => {
                      setShareCodeRole('editor');
                      if (shareCode.trim()) {
                        await applySharingPatch({
                          shareCode: shareCode.trim().toUpperCase(),
                          shareCodeRole: 'editor'
                        });
                      }
                    }}
                  >
                    {t('shareRoleEditor')}
                  </button>
                </div>
              </div>

              <div className="actions" style={{ flexWrap: 'wrap', marginTop: '12px' }}>
                <button type="button" className="btn" onClick={handleCopyInviteLink}>
                  {copiedLink ? t('linkCopied') : t('shareCopyInviteLinkBtn')}
                </button>
                {shareCode.trim() && (
                  <button type="button" className="zbtn" onClick={handleCopyCode}>
                    {copiedCode
                      ? `${t('linkCopied')} (${shareCode.trim().toUpperCase()})`
                      : `${t('shareCopyCodeBtn')}: ${shareCode.trim().toUpperCase()}`}
                  </button>
                )}
              </div>
            </form>

            {/* 3. People with Access (Manage Approved Members & Revoke) */}
            <div className="create-option">
              <h3>{tr('membersWithAccessTitle', '3. People with Access')}</h3>
              <p className="muted" style={{ fontSize: '13px', marginBottom: '10px' }}>
                {tr(
                  'membersWithAccessSub',
                  'View everyone approved on this family tree, change their role, or revoke access anytime.'
                )}
              </p>

              {approvedMembers.length === 0 ? (
                <p className="muted" style={{ fontSize: '13px' }}>
                  {tr(
                    'membersWithAccessEmpty',
                    'No other family members have access yet. Share your Access Code or invite link above.'
                  )}
                </p>
              ) : (
                <ul className="tree-directory">
                  {approvedMembers.map(member => (
                    <li key={member.uid} style={{ flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                        <strong>{member.name || member.email || member.uid}</strong>
                        {member.email && member.name && (
                          <span className="muted" style={{ fontSize: '12px' }}>
                            {' '}
                            ({member.email})
                          </span>
                        )}
                        <span className="muted" style={{ fontSize: '12px' }}>
                          {' '}
                          · {member.role === 'editor' ? t('shareRoleEditor') : t('shareRoleViewer')}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="chip"
                          disabled={busy}
                          onClick={() =>
                            handleChangeMemberRole(
                              member.uid,
                              member.role === 'editor' ? 'viewer' : 'editor'
                            )
                          }
                        >
                          {member.role === 'editor'
                            ? tr('makeViewerBtn', 'Make Viewer')
                            : tr('makeEditorBtn', 'Make Editor')}
                        </button>
                        <button
                          type="button"
                          className="chip"
                          disabled={busy}
                          onClick={() => handleRevokeMember(member.uid)}
                        >
                          {tr('revokeAccessBtn', 'Revoke')}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {msg && <p className="msg">{msg}</p>}
          </>
        ) : activeTreeId ? (
          <div className="create-option">
            <h3>{t('shareCopyInviteLinkBtn')}</h3>
            <div className="actions">
              <button type="button" className="btn" onClick={handleCopyInviteLink}>
                {copiedLink ? t('linkCopied') : t('shareTreeBtn')}
              </button>
              {!user && (
                <button
                  type="button"
                  className="zbtn"
                  onClick={() => {
                    handleClose();
                    onOpenAuth?.();
                  }}
                >
                  {t('signIn')}
                </button>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default ShareTreeModal;

import React, { useState, useEffect, useRef } from 'react';
import UnifiedSearch from './UnifiedSearch.jsx';
import HelpTooltip from './HelpTooltip.jsx';
import {
  IconCalendar,
  IconChevronDown,
  IconDownload,
  IconEdit,
  IconPlus,
  IconPrint,
  IconRedo,
  IconShare,
  IconTrees,
  IconUndo
} from './Icons.jsx';

export function Toolbar({
  viewer = '',
  setViewer,
  searchQuery = '',
  setSearchQuery,
  people = [],
  relations = [],
  familyIndex = null,
  displayName,
  t,
  lang = 'en',
  onSelectPerson,
  onHighlightPath,
  onOpenAddModal,
  onOpenRelationSolver,
  canEdit = true,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onOpenMilestones,
  onExportPng,
  onPrintPoster,
  onOpenShareModal,
  onOpenTreesModal,
  pendingRequestCount = 0,
  inline = false
}) {
  const [isEditMenuOpen, setIsEditMenuOpen] = useState(false);
  const editMenuRef = useRef(null);
  const isHi = lang === 'hi';

  useEffect(() => {
    if (!isEditMenuOpen || typeof document === 'undefined') return;
    const handleOutside = (e) => {
      if (editMenuRef.current && !editMenuRef.current.contains(e.target)) {
        setIsEditMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsEditMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isEditMenuOpen]);

  const translate = typeof t === 'function' ? t : (key => key);
  const tr = (key, fallback) => {
    if (typeof t !== 'function') return fallback;
    const res = t(key);
    return !res || res === key ? fallback : res;
  };

  const safePeople = Array.isArray(people) ? people.filter(p => p && p.id) : [];
  const hasEditActions = Boolean(
    (canEdit && (onOpenAddModal || onUndo || onRedo)) ||
    onExportPng ||
    onPrintPoster
  );

  const editBtnLabel = tr('editMenuBtn', isHi ? 'संपादित करें' : 'Edit');
  const milestonesLabel = tr('milestonesBtn', isHi ? 'मील के पत्थर' : 'Milestones');
  const shareLabel = tr('shareTreeBtn', isHi ? 'साझा करें व कोड' : 'Share & Code');
  const treesLabel = tr('manageTreesBtn', isHi ? 'वृक्ष प्रबंधन' : 'Manage Trees');

  return (
    <div
      className={`bar bar-compact${inline ? ' bar-inline' : ''}`}
      role="region"
      aria-label={translate('controlsAria')}
    >
      <div className="bar-primary-row">
        <div className="bar-search-field">
          <UnifiedSearch
            variant="toolbar"
            lang={lang}
            people={safePeople}
            relations={relations}
            familyIndex={familyIndex}
            viewer={viewer}
            onSetViewer={setViewer}
            onSelectPerson={onSelectPerson}
            onHighlightPath={onHighlightPath}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            displayName={displayName}
            t={t}
          />
        </div>

        <div className="bar-quick-actions">
          {hasEditActions && (
            <div className="edit-menu-wrap" ref={editMenuRef}>
              <button
                id="toolbar-edit-btn"
                data-tour-target="edit"
                type="button"
                className={`btn toolbar-action-btn toolbar-edit-btn${isEditMenuOpen ? ' is-open' : ''}`}
                aria-expanded={isEditMenuOpen}
                aria-haspopup="menu"
                aria-controls="toolbar-edit-popover"
                title={editBtnLabel}
                onClick={() => setIsEditMenuOpen(prev => !prev)}
              >
                <IconEdit size={15} />
                <span className="btn-label">{editBtnLabel}</span>
                <IconChevronDown size={13} className="edit-menu-chevron" />
              </button>

              {isEditMenuOpen && (
                <div
                  id="toolbar-edit-popover"
                  className="edit-menu-popover"
                  role="menu"
                  aria-label={editBtnLabel}
                >
                  <div className="edit-menu-head">
                    <span className="edit-menu-head-title">{editBtnLabel}</span>
                    <HelpTooltip
                      side="bottom"
                      align="right"
                      label={isHi ? 'संपादन मेनू जानकारी' : 'Edit menu info'}
                      text={isHi
                        ? 'नए सदस्य जोड़ें, बदलाव पूर्ववत/पुनः करें, या प्रिंट करने योग्य PNG और PDF पोस्टर निर्यात करें।'
                        : 'Add new family members, undo or redo changes, or export crisp PNG and print-ready PDF posters.'}
                    />
                  </div>
                  {canEdit && onOpenAddModal && (
                    <button
                      type="button"
                      role="menuitem"
                      className="edit-menu-item edit-menu-item-primary toolbar-add-btn"
                      onClick={() => {
                        setIsEditMenuOpen(false);
                        onOpenAddModal();
                      }}
                    >
                      <IconPlus size={15} />
                      <span>{tr('addMember', isHi ? 'सदस्य जोड़ें' : 'Add Member')}</span>
                    </button>
                  )}

                  {canEdit && (onUndo || onRedo) && (
                    <div className="edit-menu-row" role="group" aria-label={isHi ? 'इतिहास' : 'History'}>
                      <button
                        type="button"
                        role="menuitem"
                        className="edit-menu-item edit-menu-half toolbar-undo-btn"
                        disabled={!canUndo}
                        onClick={() => {
                          onUndo?.();
                          setIsEditMenuOpen(false);
                        }}
                      >
                        <IconUndo size={14} />
                        <span>{tr('undoBtn', isHi ? 'पूर्ववत' : 'Undo')}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="edit-menu-item edit-menu-half toolbar-redo-btn"
                        disabled={!canRedo}
                        onClick={() => {
                          onRedo?.();
                          setIsEditMenuOpen(false);
                        }}
                      >
                        <IconRedo size={14} />
                        <span>{tr('redoBtn', isHi ? 'पुनः' : 'Redo')}</span>
                      </button>
                    </div>
                  )}

                  {(onExportPng || onPrintPoster) && canEdit && (
                    <div className="edit-menu-divider" role="separator" />
                  )}

                  {onExportPng && (
                    <button
                      type="button"
                      role="menuitem"
                      className="edit-menu-item toolbar-png-btn"
                      onClick={() => {
                        setIsEditMenuOpen(false);
                        onExportPng();
                      }}
                    >
                      <IconDownload size={14} />
                      <span>{tr('exportPngBtn', isHi ? 'PNG निर्यात' : 'Export PNG')}</span>
                    </button>
                  )}

                  {onPrintPoster && (
                    <button
                      type="button"
                      role="menuitem"
                      className="edit-menu-item toolbar-print-btn"
                      onClick={() => {
                        setIsEditMenuOpen(false);
                        onPrintPoster();
                      }}
                    >
                      <IconPrint size={14} />
                      <span>{tr('printPosterBtn', isHi ? 'प्रिंट / PDF' : 'Print / PDF')}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {onOpenMilestones && (
            <button
              id="toolbar-milestones-btn"
              data-tour-target="milestones"
              type="button"
              className="zbtn toolbar-action-btn toolbar-milestones-btn"
              onClick={() => {
                setIsEditMenuOpen(false);
                onOpenMilestones();
              }}
              title={milestonesLabel}
              aria-label={milestonesLabel}
            >
              <IconCalendar size={15} />
              <span className="btn-label">{milestonesLabel}</span>
            </button>
          )}

          {onOpenShareModal && (
            <button
              id="toolbar-share-btn"
              data-tour-target="share"
              type="button"
              className="zbtn toolbar-action-btn toolbar-share-btn"
              onClick={() => {
                setIsEditMenuOpen(false);
                onOpenShareModal();
              }}
              title={tr('shareModalTitle', isHi ? 'परिवार साझाकरण और पहुँच' : 'Share & Family Access')}
              aria-label={shareLabel}
            >
              <IconShare size={15} />
              <span className="btn-label">{shareLabel}</span>
              {pendingRequestCount > 0 && (
                <span className="nav-badge-count" aria-label={`${pendingRequestCount} pending`}>
                  {pendingRequestCount}
                </span>
              )}
            </button>
          )}

          {onOpenTreesModal && (
            <button
              id="toolbar-trees-btn"
              data-tour-target="trees"
              type="button"
              className="zbtn toolbar-action-btn toolbar-trees-btn"
              onClick={() => {
                setIsEditMenuOpen(false);
                onOpenTreesModal();
              }}
              title={tr('createTitle', isHi ? 'मेरा वंश वृक्ष बनाएँ या चुनें' : 'Create or Select a Family Tree')}
              aria-label={treesLabel}
            >
              <IconTrees size={15} />
              <span className="btn-label">{treesLabel}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default Toolbar;

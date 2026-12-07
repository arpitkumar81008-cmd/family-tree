import React, { useState, useEffect, useMemo, useRef } from 'react';
import { buildFamilyIndex, getInitials } from '../data/familyData.js';
import { solveComplexRelation, HINDI_REL_NAMES } from '../utils/kinship.js';
import HelpTooltip from './HelpTooltip.jsx';
import {
  IconClose,
  IconRelation,
  IconSearch,
  IconSparkle,
  IconSwap
} from './Icons.jsx';

export function UnifiedSearch({
  variant = 'toolbar',
  lang = 'en',
  people = [],
  relations = [],
  familyIndex = null,
  viewer = '',
  onSetViewer,
  onSelectPerson,
  onHighlightPath,
  searchQuery,
  setSearchQuery,
  displayName,
  t
}) {
  const isHi = lang === 'hi';
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState('person'); // 'person' | 'relation'
  const [internalQuery, setInternalQuery] = useState('');
  const [activeResultIndex, setActiveResultIndex] = useState(0);
  const [personA, setPersonA] = useState(viewer || '');
  const [personB, setPersonB] = useState('');

  const rootRef = useRef(null);
  const inputRef = useRef(null);

  const isControlledQuery = typeof searchQuery === 'string' && typeof setSearchQuery === 'function';
  const query = isControlledQuery ? searchQuery : internalQuery;
  const setQuery = isControlledQuery ? setSearchQuery : setInternalQuery;

  const tr = (key, fallback) => {
    if (typeof t !== 'function') return fallback;
    const res = t(key);
    return !res || res === key ? fallback : res;
  };

  const safePeople = useMemo(
    () => (Array.isArray(people) ? people.filter(p => p && p.id) : []),
    [people]
  );

  // Sync default Person A with active viewer when unset
  useEffect(() => {
    if (viewer && !personA) {
      setPersonA(viewer);
    }
  }, [viewer, personA]);

  // Build or reuse familyIndex for live kinship solving
  const resolvedIndex = useMemo(() => {
    if (familyIndex && familyIndex.byId) return familyIndex;
    if (relations && !Array.isArray(relations) && relations.byId) return relations;
    const couples = Array.isArray(relations)
      ? relations
      : (Array.isArray(relations?.couples) ? relations.couples : []);
    return buildFamilyIndex({ people: safePeople, couples });
  }, [familyIndex, relations, safePeople]);

  const resolveName = (personOrId) => {
    if (!personOrId) return '';
    const id = typeof personOrId === 'string' ? personOrId : personOrId.id;
    if (typeof displayName === 'function') {
      const n = displayName(id);
      if (n) return n;
    }
    const p = typeof personOrId === 'object'
      ? personOrId
      : (resolvedIndex?.byId?.[id] || safePeople.find(item => item.id === id));
    if (!p) return String(id || '');
    const enName = p.name || p.n || String(id || '');
    const hiName = p.hi || '';
    return isHi ? (hiName || enName) : enName;
  };

  const resolveSecondaryName = (p) => {
    if (!p) return '';
    const enName = p.name || p.n || '';
    const hiName = p.hi || '';
    if (isHi) return enName && enName !== hiName ? enName : '';
    return hiName && hiName !== enName ? hiName : '';
  };

  // Close on Escape or click outside
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Mode 1: Filtered people (matches English + Hindi names)
  const filteredPeople = useMemo(() => {
    const trimmed = (query || '').trim().toLowerCase();
    if (!trimmed) return safePeople.slice(0, 12);
    return safePeople
      .filter(p => {
        const enName = (p.name || p.n || '').toLowerCase();
        const hiName = (p.hi || '').toLowerCase();
        return enName.includes(trimmed) || hiName.includes(trimmed);
      })
      .slice(0, 16);
  }, [safePeople, query]);

  useEffect(() => {
    setActiveResultIndex(0);
  }, [query, isOpen, mode]);

  // Mode 2: Live kinship calculation
  const isPairValid = Boolean(
    personA &&
    personB &&
    personA !== personB &&
    resolvedIndex?.byId?.[personA] &&
    resolvedIndex?.byId?.[personB]
  );

  const relationResult = useMemo(() => {
    if (!isPairValid) return null;
    const primary = solveComplexRelation(resolvedIndex, personA, personB, lang);
    const enRes = lang === 'en' ? primary : solveComplexRelation(resolvedIndex, personA, personB, 'en');
    const hiRes = lang === 'hi' ? primary : solveComplexRelation(resolvedIndex, personA, personB, 'hi');
    const reciprocal = solveComplexRelation(resolvedIndex, personB, personA, lang);
    return {
      ...primary,
      enShort: enRes.shortLabel,
      hiShort: hiRes.shortLabel || HINDI_REL_NAMES[enRes.shortLabel] || '',
      reciprocalShort: reciprocal.shortLabel,
      connected: primary.lineageSide !== null
    };
  }, [isPairValid, resolvedIndex, personA, personB, lang]);

  const handleSelectPersonItem = (person) => {
    if (!person?.id) return;
    onSetViewer?.(person.id);
    onSelectPerson?.(person.id);
    setIsOpen(false);
  };

  const openMode = (nextMode) => {
    setMode(nextMode);
    setIsOpen(true);
    if (nextMode === 'relation') {
      if (!personA && (viewer || safePeople[0]?.id)) {
        setPersonA(viewer || safePeople[0].id);
      }
      if (!personB && safePeople.length > 1) {
        const defaultA = personA || viewer || safePeople[0].id;
        const other = safePeople.find(p => p.id !== defaultA);
        if (other) setPersonB(other.id);
      }
    } else if (nextMode === 'person') {
      setTimeout(() => inputRef.current?.focus?.(), 0);
    }
  };

  const handleInputKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) setIsOpen(true);
      setMode('person');
      setActiveResultIndex(prev =>
        filteredPeople.length > 0 ? (prev + 1) % filteredPeople.length : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) setIsOpen(true);
      setMode('person');
      setActiveResultIndex(prev =>
        filteredPeople.length > 0 ? (prev - 1 + filteredPeople.length) % filteredPeople.length : 0
      );
    } else if (e.key === 'Enter' && isOpen && mode === 'person' && filteredPeople[activeResultIndex]) {
      e.preventDefault();
      handleSelectPersonItem(filteredPeople[activeResultIndex]);
    }
  };

  const handleSwap = () => {
    const prevA = personA;
    setPersonA(personB);
    setPersonB(prevA);
  };

  const handleHighlight = () => {
    if (!isPairValid || !relationResult?.connected) return;
    onHighlightPath?.(personA, personB);
    setIsOpen(false);
  };

  const viewerName = viewer ? resolveName(viewer) : '';

  const labels = {
    placeholder: tr(
      'unifiedSearchPh',
      isHi ? 'सदस्य खोजें या रिश्ता जानें…' : 'Find a person or relation…'
    ),
    searchAria: tr('searchLabel', isHi ? 'परिवार खोजें' : 'Find a person'),
    tabPerson: tr(
      'unifiedSearchTabPerson',
      isHi ? 'सदस्य व दृष्टिकोण' : 'Find Person'
    ),
    tabRelation: tr(
      'findRelationBtn',
      isHi ? 'रिश्ता खोजें' : 'Find Relation'
    ),
    relBtnShort: isHi ? 'रिश्ता' : 'Relation',
    relationsFrom: tr(
      'unifiedSearchRelationsFrom',
      isHi ? 'दृष्टिकोण:' : 'Relations from:'
    ),
    clearPerspective: isHi ? 'दृष्टिकोण हटाएँ' : 'Clear perspective',
    noMatch: tr('noMatch', isHi ? 'इस नाम से कोई सदस्य नहीं मिला।' : 'No one by that name.'),
    personALabel: tr('first', isHi ? 'व्यक्ति A (से)' : 'Person A (From)'),
    personBLabel: tr('second', isHi ? 'व्यक्ति B (तक)' : 'Person B (To)'),
    selectPersonPh: tr('none', isHi ? 'सदस्य चुनें' : 'Select person'),
    swapLabel: tr('relSolverSwap', isHi ? 'बदलें' : 'Swap'),
    samePerson: tr('samePerson', isHi ? 'कृपया दो अलग-अलग व्यक्ति चुनें।' : 'Pick two different people.'),
    highlightPath: tr(
      'unifiedSearchHighlightPath',
      isHi ? 'वृक्ष पर रास्ता दिखाएँ' : 'Highlight Path on Tree'
    ),
    bloodBadge: tr('relSolverBloodBadge', isHi ? 'रक्त संबंध' : 'Blood Relation'),
    marriageBadge: tr('relSolverMarriageBadge', isHi ? 'विवाह द्वारा' : 'By Marriage'),
    personHint: isHi
      ? 'चुनने पर वृक्ष उस सदस्य के दृष्टिकोण से रिश्ते दिखाएगा।'
      : 'Selecting a person focuses them and shows relations from their perspective.'
  };

  const isToolbar = variant === 'toolbar';

  return (
    <div
      ref={rootRef}
      className={`unified-search unified-search--${variant}${isOpen ? ' is-open' : ''}${viewer ? ' has-viewer' : ''}`}
      data-tour-target={isToolbar ? 'search' : undefined}
    >
      <div className="unified-search-bar">
        <span className="unified-search-icon" aria-hidden="true">
          <IconSearch size={15} />
        </span>

        {isToolbar && viewer && viewerName && (
          <span className="unified-search-chip" title={`${labels.relationsFrom} ${viewerName}`}>
            <span className="unified-search-chip-prefix">{labels.relationsFrom}</span>
            <span className="unified-search-chip-name">{viewerName}</span>
            <button
              type="button"
              className="unified-search-chip-clear"
              aria-label={labels.clearPerspective}
              title={labels.clearPerspective}
              onClick={(e) => {
                e.stopPropagation();
                onSetViewer?.('');
              }}
            >
              <IconClose size={12} />
            </button>
          </span>
        )}

        <input
          ref={inputRef}
          id={isToolbar ? 'search-input' : undefined}
          type="search"
          className="unified-search-input"
          value={query}
          placeholder={labels.placeholder}
          aria-label={labels.searchAria}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          aria-autocomplete="list"
          onFocus={() => {
            setIsOpen(true);
            setMode('person');
          }}
          onClick={() => {
            setIsOpen(true);
            setMode('person');
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
            if (mode !== 'person') setMode('person');
          }}
          onKeyDown={handleInputKeyDown}
        />

        {query && (
          <button
            type="button"
            className="unified-search-clear"
            aria-label={isHi ? 'खोज साफ करें' : 'Clear search'}
            onClick={() => {
              setQuery('');
              inputRef.current?.focus?.();
            }}
          >
            <IconClose size={13} />
          </button>
        )}

        <button
          type="button"
          className={`unified-search-rel-trigger toolbar-relation-btn${isOpen && mode === 'relation' ? ' active' : ''}`}
          aria-label={labels.tabRelation}
          aria-expanded={isOpen && mode === 'relation'}
          title={labels.tabRelation}
          onClick={() => {
            if (isOpen && mode === 'relation') {
              setIsOpen(false);
            } else {
              openMode('relation');
            }
          }}
        >
          <IconRelation size={14} />
          <span className="btn-label">{labels.relBtnShort}</span>
        </button>
      </div>

      {isOpen && (
        <div
          className="unified-search-popover"
          role="dialog"
          aria-label={labels.searchAria}
        >
          <div className="unified-search-popover-head">
            <div
              className="unified-search-tabs"
              role="tablist"
              aria-label={labels.searchAria}
              style={{ '--seg-idx': mode === 'relation' ? 1 : 0 }}
            >
              <span className="unified-search-tab-glider" aria-hidden="true" />
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'person'}
                className={`unified-search-tab${mode === 'person' ? ' active' : ''}`}
                onClick={() => openMode('person')}
              >
                <IconSearch size={13} />
                <span>{labels.tabPerson}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'relation'}
                className={`unified-search-tab toolbar-relation-btn${mode === 'relation' ? ' active' : ''}`}
                onClick={() => openMode('relation')}
              >
                <IconRelation size={13} />
                <span>{labels.tabRelation}</span>
              </button>
            </div>
            <HelpTooltip
              side="bottom"
              align="right"
              label={isHi ? 'खोज के बारे में' : 'About Unified Search'}
              text={isHi
                ? 'सदस्य खोजें चुनकर किसी के दृष्टिकोण से सभी रिश्ते देखें, या रिश्ता खोजें से किन्हीं दो सदस्यों के बीच की कड़ी जानें।'
                : 'Use Find Person to focus a member and view all relations from their perspective, or Find Relation to trace the kinship path between any two relatives.'}
            />
          </div>

          {mode === 'person' ? (
            <div className="unified-search-panel" role="tabpanel">
              <p className="unified-search-hint">{labels.personHint}</p>

              {!isToolbar && viewer && viewerName && (
                <div className="unified-search-active-row">
                  <span className="unified-search-chip">
                    <span className="unified-search-chip-prefix">{labels.relationsFrom}</span>
                    <span className="unified-search-chip-name">{viewerName}</span>
                    <button
                      type="button"
                      className="unified-search-chip-clear"
                      aria-label={labels.clearPerspective}
                      onClick={() => onSetViewer?.('')}
                    >
                      <IconClose size={12} />
                    </button>
                  </span>
                </div>
              )}

              {filteredPeople.length === 0 ? (
                <div className="unified-search-empty">{labels.noMatch}</div>
              ) : (
                <ul className="unified-search-results" role="listbox">
                  {filteredPeople.map((p, idx) => {
                    const primaryName = resolveName(p);
                    const secondaryName = resolveSecondaryName(p);
                    const isSelectedViewer = viewer === p.id;
                    const isActive = idx === activeResultIndex;
                    return (
                      <li key={p.id} role="option" aria-selected={isSelectedViewer}>
                        <button
                          type="button"
                          className={`unified-search-item${isActive ? ' is-focused' : ''}${isSelectedViewer ? ' is-viewer' : ''}`}
                          onMouseEnter={() => setActiveResultIndex(idx)}
                          onClick={() => handleSelectPersonItem(p)}
                        >
                          <span
                            className={`unified-search-avatar${p.g === 'F' ? ' is-female' : ' is-male'}`}
                            aria-hidden="true"
                          >
                            {getInitials(primaryName) || '?'}
                          </span>
                          <span className="unified-search-item-text">
                            <span className="unified-search-item-name">{primaryName}</span>
                            {secondaryName && (
                              <span className="unified-search-item-sub">{secondaryName}</span>
                            )}
                          </span>
                          {isSelectedViewer && (
                            <span className="unified-search-item-badge">
                              {isHi ? 'सक्रिय' : 'Active'}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : (
            <div className="unified-search-panel unified-search-relation-panel" role="tabpanel">
              <div className="unified-rel-selectors">
                <div className="unified-rel-field">
                  <label htmlFor={`unified-rel-a-${variant}`}>{labels.personALabel}</label>
                  <select
                    id={`unified-rel-a-${variant}`}
                    value={personA}
                    onChange={(e) => setPersonA(e.target.value)}
                  >
                    <option value="">{labels.selectPersonPh}</option>
                    {safePeople.map(p => (
                      <option key={p.id} value={p.id}>
                        {resolveName(p)}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  className="unified-rel-swap-btn"
                  aria-label={labels.swapLabel}
                  title={labels.swapLabel}
                  onClick={handleSwap}
                >
                  <IconSwap size={15} />
                </button>

                <div className="unified-rel-field">
                  <label htmlFor={`unified-rel-b-${variant}`}>{labels.personBLabel}</label>
                  <select
                    id={`unified-rel-b-${variant}`}
                    value={personB}
                    onChange={(e) => setPersonB(e.target.value)}
                  >
                    <option value="">{labels.selectPersonPh}</option>
                    {safePeople.map(p => (
                      <option key={p.id} value={p.id}>
                        {resolveName(p)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {personA && personB && personA === personB && (
                <div className="unified-rel-notice">{labels.samePerson}</div>
              )}

              {relationResult && (
                <div className="unified-rel-result">
                  <div className="unified-rel-result-head">
                    <span className="unified-rel-term">{relationResult.enShort}</span>
                    {relationResult.hiShort && relationResult.hiShort !== relationResult.enShort && (
                      <span className="unified-rel-hindi">{relationResult.hiShort}</span>
                    )}
                    {relationResult.connected && (
                      <span className={`unified-rel-badge${relationResult.isBlood ? ' is-blood' : ' is-marriage'}`}>
                        {relationResult.isBlood ? labels.bloodBadge : labels.marriageBadge}
                      </span>
                    )}
                  </div>
                  <p className="unified-rel-desc">
                    <strong>{resolveName(personB)}</strong>
                    {isHi ? ' हैं ' : ' is '}
                    <strong>{resolveName(personA)}</strong>
                    {isHi ? ` के ${relationResult.shortLabel}` : `'s ${relationResult.shortLabel}`}
                    {relationResult.description ? ` (${relationResult.description})` : ''}
                  </p>
                  {relationResult.connected && onHighlightPath && (
                    <button
                      type="button"
                      className="btn unified-rel-highlight-btn"
                      onClick={handleHighlight}
                    >
                      <IconSparkle size={14} />
                      <span>{labels.highlightPath}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default UnifiedSearch;

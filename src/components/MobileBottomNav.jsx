import React from 'react';
import { IconHome, IconPlus, IconSettings, IconTree } from './Icons.jsx';

export function MobileBottomNav({
  currentView = 'home',
  activeTreeId = '',
  hasPrivateTree,
  onNavigateHome,
  onNavigateDemo,
  onNavigateMyTree,
  onCreatePrivateTree,
  onToggleMenu,
  isMenuOpen = false,
  t
}) {
  const tr = (key, fallback) => {
    if (typeof t !== 'function') return fallback;
    const res = t(key);
    return !res || res === key ? fallback : res;
  };

  const cleanTreeId = typeof activeTreeId === 'string' ? activeTreeId.trim() : '';
  const isHomeActive = currentView === 'home';
  const isDemoActive = currentView === 'tree' && !cleanTreeId;
  const isMyTreeActive = currentView === 'tree' && Boolean(cleanTreeId);

  const showDemoBtn = hasPrivateTree !== true;
  const showMyTreeBtn = hasPrivateTree !== false;
  const showCreateBtn = hasPrivateTree === false;

  const visibleKeys = [
    'home',
    ...(showDemoBtn ? ['demo'] : []),
    ...(showMyTreeBtn ? ['mytree'] : []),
    ...(showCreateBtn ? ['create'] : []),
    'menu'
  ];
  const navCount = visibleKeys.length;

  let activeKey = 'home';
  if (isMenuOpen) {
    activeKey = 'menu';
  } else if (isHomeActive) {
    activeKey = 'home';
  } else if (isDemoActive && showDemoBtn) {
    activeKey = 'demo';
  } else if (isMyTreeActive && showMyTreeBtn) {
    activeKey = 'mytree';
  }
  const activeIdx = Math.max(0, visibleKeys.indexOf(activeKey));

  return (
    <nav
      className="mobile-bottom-nav"
      aria-label={tr('navSwitchView', 'Switch workspace view')}
      style={{
        '--nav-count': navCount,
        '--nav-active-idx': activeIdx
      }}
    >
      <span className="mobile-nav-glider" aria-hidden="true" />

      <button
        type="button"
        className={`mobile-nav-btn${isHomeActive && !isMenuOpen ? ' active' : ''}`}
        aria-current={isHomeActive ? 'page' : undefined}
        onClick={() => onNavigateHome?.()}
      >
        <span className="mobile-nav-icon" aria-hidden="true"><IconHome size={17} /></span>
        <span className="mobile-nav-label">{tr('mobileNavHome', 'Home')}</span>
      </button>

      {showDemoBtn && (
        <button
          type="button"
          className={`mobile-nav-btn${isDemoActive && !isMenuOpen ? ' active' : ''}`}
          aria-current={isDemoActive ? 'page' : undefined}
          onClick={() => onNavigateDemo?.()}
        >
          <span className="mobile-nav-icon" aria-hidden="true"><IconTree size={17} /></span>
          <span className="mobile-nav-label">{tr('mobileNavDemo', 'Demo')}</span>
        </button>
      )}

      {showMyTreeBtn && (
        <button
          type="button"
          className={`mobile-nav-btn${isMyTreeActive && !isMenuOpen ? ' active' : ''}`}
          aria-current={isMyTreeActive ? 'page' : undefined}
          onClick={() => onNavigateMyTree?.()}
        >
          <span className="mobile-nav-icon" aria-hidden="true"><IconTree size={17} /></span>
          <span className="mobile-nav-label">{tr('mobileNavMyTree', 'My Tree')}</span>
        </button>
      )}

      {showCreateBtn && (
        <button
          type="button"
          className="mobile-nav-btn mobile-nav-create-btn"
          onClick={() => (onCreatePrivateTree ? onCreatePrivateTree() : onNavigateMyTree?.())}
        >
          <span className="mobile-nav-icon" aria-hidden="true"><IconPlus size={17} /></span>
          <span className="mobile-nav-label">{tr('mobileNavCreatePrivate', 'Create')}</span>
        </button>
      )}

      <button
        type="button"
        className={`mobile-nav-btn${isMenuOpen ? ' active' : ''}`}
        aria-expanded={Boolean(isMenuOpen)}
        aria-haspopup="dialog"
        onClick={() => onToggleMenu?.()}
      >
        <span className="mobile-nav-icon" aria-hidden="true"><IconSettings size={17} /></span>
        <span className="mobile-nav-label">{tr('mobileNavMenu', 'Menu')}</span>
      </button>
    </nav>
  );
}

export default MobileBottomNav;

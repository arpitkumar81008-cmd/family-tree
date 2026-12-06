/**
 * Non-blocking Google One Tap (Google Identity Services / FedCM) helper.
 * Loads https://accounts.google.com/gsi/client lazily in the browser only
 * and exchanges the returned Google ID token with Firebase Auth.
 */
import { GOOGLE_ONE_TAP_CLIENT_ID, signInWithGoogleIdToken } from './firebase.js';

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
const DISMISS_KEY = 'vv_onetap_dismissed';
const ONE_TAP_SELECTOR =
  '#credential_picker_container, #credential_picker_iframe, iframe[src*="accounts.google.com"]';

let gisLoadPromise = null;
let initializedClientId = null;
let oneTapObserver = null;
let isEnforcingTransparency = false;

function applyTransparentOneTapStyles(el) {
  if (!el || !el.style) return;
  el.style.setProperty('background', 'transparent', 'important');
  el.style.setProperty('background-color', 'transparent', 'important');
  el.style.setProperty('border', '0', 'important');
  el.style.setProperty('box-shadow', 'none', 'important');
  el.style.setProperty('color-scheme', 'light', 'important');

  if (el.tagName && el.tagName.toUpperCase() === 'IFRAME') {
    if (el.getAttribute('allowtransparency') !== 'true') {
      el.setAttribute('allowtransparency', 'true');
    }
  }
}

/**
 * Enforces transparent backing and matching color-scheme on GIS One Tap
 * containers and cross-origin iframes so Chromium/Brave never paints an
 * opaque white rectangle in dark mode.
 *
 * @param {ParentNode} [root]
 */
export function enforceOneTapTransparency(root = typeof document !== 'undefined' ? document : null) {
  if (!root || typeof root.querySelectorAll !== 'function') return;

  const prevFlag = isEnforcingTransparency;
  isEnforcingTransparency = true;
  try {
    const nodes = root.querySelectorAll(ONE_TAP_SELECTOR);
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      applyTransparentOneTapStyles(node);
      if (node.id === 'credential_picker_container' && typeof node.querySelectorAll === 'function') {
        const nestedIframes = node.querySelectorAll('iframe');
        for (let j = 0; j < nestedIframes.length; j += 1) {
          applyTransparentOneTapStyles(nestedIframes[j]);
        }
      }
    }
  } finally {
    isEnforcingTransparency = prevFlag;
  }
}

function isOneTapRelatedElement(node) {
  if (!node || node.nodeType !== 1) return false;
  if (typeof node.matches === 'function' && node.matches(ONE_TAP_SELECTOR)) {
    return true;
  }
  if (node.tagName && node.tagName.toUpperCase() === 'IFRAME' && node.closest?.('#credential_picker_container')) {
    return true;
  }
  if (typeof node.querySelector === 'function' && node.querySelector(ONE_TAP_SELECTOR)) {
    return true;
  }
  return false;
}

function startOneTapObserver() {
  if (
    typeof MutationObserver === 'undefined' ||
    typeof document === 'undefined' ||
    !document.body
  ) {
    return;
  }
  if (oneTapObserver) return;

  oneTapObserver = new MutationObserver(mutations => {
    if (isEnforcingTransparency) return;

    let shouldEnforce = false;
    for (let i = 0; i < mutations.length; i += 1) {
      const mutation = mutations[i];
      if (mutation.type === 'attributes') {
        if (isOneTapRelatedElement(mutation.target)) {
          shouldEnforce = true;
          break;
        }
      } else if (mutation.type === 'childList') {
        if (isOneTapRelatedElement(mutation.target)) {
          shouldEnforce = true;
          break;
        }
        const added = mutation.addedNodes;
        for (let j = 0; j < added.length; j += 1) {
          if (isOneTapRelatedElement(added[j])) {
            shouldEnforce = true;
            break;
          }
        }
        if (shouldEnforce) break;
      }
    }

    if (shouldEnforce) {
      enforceOneTapTransparency(document);
    }
  });

  oneTapObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'class']
  });
}

function stopOneTapObserver() {
  if (oneTapObserver) {
    oneTapObserver.disconnect();
    oneTapObserver = null;
  }
}

function loadGisScript() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google.accounts.id);
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise(resolve => {
    const existing = document.querySelector(`script[src="${GIS_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google?.accounts?.id || null), { once: true });
      existing.addEventListener('error', () => resolve(null), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google?.accounts?.id || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

/**
 * Prompts Google One Tap for signed-out guests unless dismissed in this session.
 *
 * @param {{ onSuccess?: (user: object) => void, onError?: (err: Error) => void }} [options]
 * @returns {Promise<void>}
 */
export async function promptGoogleOneTap({ onSuccess, onError } = {}) {
  if (typeof window === 'undefined' || !GOOGLE_ONE_TAP_CLIENT_ID) return;
  try {
    if (window.sessionStorage?.getItem(DISMISS_KEY) === '1') return;
  } catch {}

  const gsiId = await loadGisScript();
  if (!gsiId) return;

  if (initializedClientId !== GOOGLE_ONE_TAP_CLIENT_ID) {
    gsiId.initialize({
      client_id: GOOGLE_ONE_TAP_CLIENT_ID,
      auto_select: false,
      cancel_on_tap_outside: true,
      context: 'signin',
      use_fedcm_for_prompt: true,
      itp_support: true,
      callback: async response => {
        if (!response?.credential) return;
        try {
          const user = await signInWithGoogleIdToken(response.credential);
          onSuccess?.(user);
        } catch (err) {
          onError?.(err);
        }
      }
    });
    initializedClientId = GOOGLE_ONE_TAP_CLIENT_ID;
  }

  enforceOneTapTransparency(document);
  startOneTapObserver();

  try {
    gsiId.prompt(notification => {
      enforceOneTapTransparency(document);
      if (notification?.isDismissedMoment?.()) {
        try {
          window.sessionStorage?.setItem(DISMISS_KEY, '1');
        } catch {}
      }
      if (
        notification?.isNotDisplayed?.() ||
        notification?.isSkippedMoment?.() ||
        notification?.isDismissedMoment?.()
      ) {
        try {
          document.getElementById('credential_picker_container')?.remove();
        } catch {}
        stopOneTapObserver();
      }
    });
  } catch {
    // Gracefully ignore if browser blocks One Tap / FedCM
  }
}

/**
 * Cancels any active Google One Tap prompt (e.g. after sign-in or when AuthModal opens).
 */
export function cancelGoogleOneTap() {
  stopOneTapObserver();
  if (typeof window === 'undefined') return;
  try {
    window.google?.accounts?.id?.cancel?.();
  } catch {}
}

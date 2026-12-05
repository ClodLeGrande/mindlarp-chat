'use client';

import { useEffect, useState } from 'react';

const CONSENT_COOKIE = 'mindlarp_consent';
const CONSENT_VERSION = 'v3';
const MAX_AGE = 60 * 60 * 24 * 180;

type Choice = 'all' | 'necessary';

function readConsent() {
  if (typeof document === 'undefined') return null;
  const entry = document.cookie.split('; ').find((item) => item.startsWith(`${CONSENT_COOKIE}=`));
  return entry ? decodeURIComponent(entry.split('=').slice(1).join('=')) : null;
}

function saveConsent(choice: Choice) {
  const value = `${CONSENT_VERSION}:${choice}`;
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(value)}; Max-Age=${MAX_AGE}; Path=/; Domain=.mindlarp.com; SameSite=Lax; Secure`;
}

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(readConsent() !== `${CONSENT_VERSION}:all` && readConsent() !== `${CONSENT_VERSION}:necessary`);
  }, []);

  if (!visible) return null;

  const choose = (choice: Choice) => {
    saveConsent(choice);
    setVisible(false);
  };

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-description"
      style={{
        position: 'fixed', zIndex: 10000, left: 20, right: 20, bottom: 20,
        maxWidth: 620, marginLeft: 'auto', padding: 24, borderRadius: 16,
        border: '1px solid rgba(255,255,255,.18)', background: '#111311',
        color: '#f5f7f5', boxShadow: '0 18px 70px rgba(0,0,0,.48)',
        fontFamily: 'inherit',
      }}
    >
      <div style={{ fontSize: 11, letterSpacing: '.12em', textTransform: 'uppercase', color: '#9aa69c', marginBottom: 9 }}>
        MindLarp · Privacy
      </div>
      <h2 id="cookie-consent-title" style={{ fontSize: 20, lineHeight: 1.25, margin: '0 0 9px', fontWeight: 600 }}>
        Your cookie preferences
      </h2>
      <p id="cookie-consent-description" style={{ fontSize: 14, lineHeight: 1.55, color: '#c2c9c3', margin: '0 0 18px' }}>
        We use essential cookies to keep the service secure and working. Optional analytics cookies are used only with your permission. You can change your choice at any time.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <button type="button" onClick={() => choose('all')} style={{ border: 0, borderRadius: 9, padding: '11px 16px', background: '#d8f36a', color: '#10130a', fontWeight: 650, cursor: 'pointer' }}>
          Accept all
        </button>
        <button type="button" onClick={() => choose('necessary')} style={{ border: '1px solid rgba(255,255,255,.28)', borderRadius: 9, padding: '11px 16px', background: 'transparent', color: '#f5f7f5', fontWeight: 550, cursor: 'pointer' }}>
          Necessary only
        </button>
      </div>
    </section>
  );
}

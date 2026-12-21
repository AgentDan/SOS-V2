import { useEffect, useRef, useState } from 'react';
import { Button } from '../ui/Button.jsx';
import { LanguageSwitch } from './LanguageSwitch.jsx';
import { SignInDialog } from './SignInDialog.jsx';
import { getInitialLang, LANGS, saveLang, textsFor } from './i18n.js';
import './landing.css';

const SESSION_EXPIRED = 'sessionExpired';

export function Landing({ message, onSuccess }) {
  const [lang, setLang] = useState(getInitialLang);
  const [dialogOpen, setDialogOpen] = useState(message === SESSION_EXPIRED);
  const [bgFailed, setBgFailed] = useState(false);
  const signInRef = useRef(null);
  const copy = textsFor(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (message === SESSION_EXPIRED) setDialogOpen(true);
  }, [message]);

  function changeLang(next) {
    setLang(next);
    saveLang(next);
    document.documentElement.lang = next;
  }

  return (
    <div className="landing">
      {bgFailed ? null : (
        <img
          className="landing-bg"
          alt=""
          aria-hidden="true"
          src="/landing/watercolor-1440.jpg"
          srcSet="/landing/watercolor-1440.jpg 1440w, /landing/watercolor-2880.jpg 2880w"
          sizes="100vw"
          onError={() => setBgFailed(true)}
        />
      )}
      <header className="landing-header">
        <span className="landing-logo" tabIndex={0}>SOS</span>
        <div className="landing-header-right">
          <LanguageSwitch lang={lang} onChange={changeLang} />
          <Button
            ref={signInRef}
            kind="secondary"
            className="landing-signin"
            onClick={() => setDialogOpen(true)}
          >
            <span className="landing-signin-sizer" aria-hidden="true">
              {LANGS.map((code) => (
                <span key={code}>{textsFor(code).signIn}</span>
              ))}
            </span>
            <span className="landing-signin-label">{copy.signIn}</span>
          </Button>
        </div>
      </header>
      <div className="landing-hero">
        <h1 className="landing-headline" lang={lang}>
          <span className="landing-headline-line">{copy.headline1}</span>
          <span className="landing-headline-line landing-headline-italic">{copy.headline2}</span>
        </h1>
        <p className="landing-sentence">{copy.sentence}</p>
      </div>
      <footer className="landing-footer">
        <span>{copy.footerLeft}</span>
        <span>© 2026 SOS</span>
      </footer>
      {dialogOpen ? (
        <SignInDialog
          copy={copy}
          initialError={message === SESSION_EXPIRED ? copy.sessionExpired : ''}
          onClose={() => setDialogOpen(false)}
          onSuccess={onSuccess}
          returnFocusRef={signInRef}
        />
      ) : null}
    </div>
  );
}

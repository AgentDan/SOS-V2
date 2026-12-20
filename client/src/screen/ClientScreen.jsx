import { useEffect, useRef, useState } from 'react';
import { AnswerPanel } from './AnswerPanel.jsx';
import { sendAnswer, startDialog } from './dialog-source.js';
import { buildAnswer } from './forms.js';
import { Header } from './Header.jsx';
import { getInitialLang, saveLang, textsFor } from './i18n.js';
import { InputBar } from './InputBar.jsx';
import { ReplyWindow } from './ReplyWindow.jsx';
import { createSpeechSession, isVoiceSupported, mergeTranscript } from './voice.js';

export function ClientScreen({ user, onLogout, onScene }) {
  const [lang, setLang] = useState(getInitialLang);
  const [question, setQuestion] = useState(null);
  const [reply, setReply] = useState('');
  const [input, setInput] = useState('');
  const [micState, setMicState] = useState(() => (isVoiceSupported(globalThis) ? 'idle' : 'unavailable'));
  const [voiceError, setVoiceError] = useState('');
  const copy = textsFor(lang);
  const sessionRef = useRef(null);
  const prefixRef = useRef('');
  const busyRef = useRef(false);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve(startDialog()).then((turn) => {
      if (cancelled) return;
      if (turn.scene != null) onScene?.(turn.scene);
      setReply(turn.done ? textsFor(lang).dialogDone : (turn.reply || ''));
      setQuestion(turn.question || null);
    });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  useEffect(() => () => {
    sessionRef.current?.stop();
  }, []);

  function changeLang(next) {
    sessionRef.current?.stop();
    sessionRef.current = null;
    setMicState(isVoiceSupported(globalThis) ? 'idle' : 'unavailable');
    setLang(next);
    saveLang(next);
    document.documentElement.lang = next;
  }

  async function applyTurn(answer) {
    if (busyRef.current) return;
    busyRef.current = true;
    setQuestion(null);
    try {
      const turn = await Promise.resolve(sendAnswer(answer));
      if (turn.scene != null) onScene?.(turn.scene);
      setReply(turn.done ? copy.dialogDone : (turn.reply || ''));
      setQuestion(turn.question || null);
    } finally {
      busyRef.current = false;
    }
  }

  function sendText() {
    const text = input.trim();
    if (!text) return;
    sessionRef.current?.stop();
    sessionRef.current = null;
    setMicState(isVoiceSupported(globalThis) ? 'idle' : 'unavailable');
    setInput('');
    setVoiceError('');
    applyTurn({ type: 'text', text });
  }

  function sendForm(value) {
    if (!question) return;
    applyTurn(buildAnswer(question, value));
  }

  function stopMic() {
    sessionRef.current?.stop();
    sessionRef.current = null;
    setMicState(isVoiceSupported(globalThis) ? 'idle' : 'unavailable');
  }

  function toggleMic() {
    if (micState === 'unavailable') return;
    if (micState === 'listening') {
      stopMic();
      return;
    }
    setVoiceError('');
    prefixRef.current = input;
    const session = createSpeechSession({
      lang,
      onText: (recognized) => {
        setInput(mergeTranscript(prefixRef.current, recognized));
      },
      onError: () => {
        setVoiceError(copy.voiceError);
        stopMic();
      },
      onEnd: () => {
        sessionRef.current = null;
        setMicState(isVoiceSupported(globalThis) ? 'idle' : 'unavailable');
      },
    });
    if (!session) {
      setMicState('unavailable');
      return;
    }
    sessionRef.current = session;
    setMicState('listening');
    try {
      session.start();
    } catch {
      setVoiceError(copy.voiceError);
      stopMic();
    }
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col">
      <Header
        login={user.login}
        lang={lang}
        copy={copy}
        onLang={changeLang}
        onLogout={onLogout}
      />
      <ReplyWindow copy={copy} reply={reply} error={voiceError} />
      <div className="mt-auto flex flex-col items-center gap-3 px-3 pb-4">
        <AnswerPanel key={question?.id || 'none'} question={question} copy={copy} onAnswer={sendForm} />
        <InputBar
          copy={copy}
          value={input}
          micState={micState}
          onChange={setInput}
          onSend={sendText}
          onMic={toggleMic}
        />
      </div>
    </div>
  );
}

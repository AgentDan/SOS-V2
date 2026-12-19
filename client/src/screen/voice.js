export function recognitionLang(lang) {
  if (lang === 'ru') return 'ru-RU';
  if (lang === 'sr') return 'sr-RS';
  return 'en-US';
}

export function isVoiceSupported(win) {
  return Boolean(win && (win.SpeechRecognition || win.webkitSpeechRecognition));
}

export function mergeTranscript(finalText, interimText) {
  const finalPart = String(finalText || '').trim();
  const interimPart = String(interimText || '').trim();
  if (finalPart && interimPart) return `${finalPart} ${interimPart}`;
  return finalPart || interimPart;
}

export function createSpeechSession({
  win = globalThis,
  lang,
  onText,
  onError,
  onEnd,
} = {}) {
  const Ctor = win?.SpeechRecognition || win?.webkitSpeechRecognition;
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.lang = recognitionLang(lang);

  let finalText = '';
  let stopped = false;

  recognition.onresult = (event) => {
    let interimText = '';
    const start = event.resultIndex || 0;
    for (let i = start; i < event.results.length; i += 1) {
      const piece = event.results[i][0]?.transcript || '';
      if (event.results[i].isFinal) finalText = mergeTranscript(finalText, piece);
      else interimText = mergeTranscript(interimText, piece);
    }
    onText?.(mergeTranscript(finalText, interimText));
  };

  recognition.onerror = (event) => {
    stopped = true;
    onError?.(event?.error || 'error');
  };

  recognition.onend = () => {
    onEnd?.(finalText, { stopped });
  };

  return {
    start() {
      finalText = '';
      stopped = false;
      recognition.lang = recognitionLang(lang);
      recognition.start();
    },
    stop() {
      stopped = true;
      try {
        recognition.stop();
      } catch {
        // Already stopped.
      }
    },
  };
}

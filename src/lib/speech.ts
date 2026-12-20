/** Spracheingabe über die Web Speech API (Chrome, Edge, Safari ab iOS 14.5; Firefox nicht). */

type Alt = { transcript: string; confidence: number };
type RecResult = { isFinal: boolean; length: number; [i: number]: Alt };
type RecEvent = { resultIndex: number; results: { length: number; [i: number]: RecResult } };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: RecEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionCtor = new () => Recognition;

function ctor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speechSupported(): boolean {
  return ctor() !== null;
}

const ERRORS: Record<string, string> = {
  'not-allowed': 'Kein Zugriff aufs Mikrofon. Erlaub es in den Browser-Einstellungen für diese Seite.',
  'service-not-allowed': 'Spracherkennung ist aus. Auf dem iPhone: Einstellungen › Siri muss an sein.',
  'no-speech': 'Ich habe nichts gehört. Tipp noch mal aufs Mikro und sprich direkt los.',
  'audio-capture': 'Kein Mikrofon gefunden.',
  network: 'Die Spracherkennung braucht Internet.',
  aborted: 'Abgebrochen.',
};

export type Listening = { stop: () => void; result: Promise<string[]> };

/**
 * Hört einmal zu und liefert die erkannten Varianten (beste zuerst).
 * onInterim zeigt live, was gerade verstanden wird.
 */
export function listenOnce(lang: string, onInterim?: (text: string) => void, maxMs = 9000): Listening {
  const C = ctor();
  if (!C) return { stop: () => undefined, result: Promise.reject(new Error('Dieser Browser kann keine Spracheingabe.')) };
  const rec = new C();
  rec.lang = lang;
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 5;

  let done = false;
  let lastInterim = '';
  const result = new Promise<string[]>((resolve, reject) => {
    const timer = window.setTimeout(() => rec.stop(), maxMs);
    const finish = (fn: () => void) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      fn();
    };
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          const alts: string[] = [];
          for (let j = 0; j < r.length; j++) if (r[j]?.transcript) alts.push(r[j].transcript.trim());
          finish(() => resolve(alts));
          return;
        }
        lastInterim = r[0]?.transcript ?? lastInterim;
        onInterim?.(lastInterim);
      }
    };
    rec.onerror = (e) => finish(() => reject(new Error(ERRORS[e.error] ?? `Spracherkennung: ${e.error}`)));
    // Manche Browser enden ohne finales Ergebnis: dann das Zwischenergebnis nehmen
    rec.onend = () => finish(() => (lastInterim ? resolve([lastInterim]) : reject(new Error(ERRORS['no-speech']))));
  });
  try {
    rec.start();
  } catch (e) {
    return { stop: () => undefined, result: Promise.reject(e) };
  }
  return { stop: () => rec.stop(), result };
}

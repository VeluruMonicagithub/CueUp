import { useCallback, useEffect, useRef, useState } from 'react';
import { LanguageCode } from '../types';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function useSpeech(language: LanguageCode) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const speakSeqRef = useRef(0);
  const speakTimerRef = useRef<number | null>(null);

  const recognitionSupported = Boolean(getSpeechRecognitionCtor());
  const synthesisSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!synthesisSupported) return;
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setAvailableVoices(voices);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [synthesisSupported]);

  const stopSpeaking = useCallback(() => {
    speakSeqRef.current += 1;
    if (speakTimerRef.current !== null) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    if (!synthesisSupported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors in restricted sandboxes
    }
    setIsSpeaking(false);
  }, [synthesisSupported]);

  const speak = useCallback(
    (text: string, langOverride?: LanguageCode, onDone?: () => void) => {
      speakSeqRef.current += 1;
      const currentSeq = speakSeqRef.current;
      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
        speakTimerRef.current = null;
      }

      const scheduleDone = (delayMs: number) => {
        if (!onDone) return;
        speakTimerRef.current = window.setTimeout(() => {
          speakTimerRef.current = null;
          if (speakSeqRef.current === currentSeq) {
            onDone();
          }
        }, delayMs);
      };

      if (!synthesisSupported || voiceMuted || !text.trim()) {
        setIsSpeaking(false);
        scheduleDone(180);
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        const targetLang = langOverride ?? language;
        utterance.lang = targetLang;
        utterance.rate = targetLang === 'te-IN' || targetLang === 'hi-IN' ? 0.96 : 1.02;
        utterance.pitch = 1.0;

        // Pick best matching browser voice (e.g., Telugu, Hindi, or Indian English)
        const voices =
          availableVoices.length > 0
            ? availableVoices
            : window.speechSynthesis.getVoices();
        const exactMatch = voices.find(
          (v) => v.lang.toLowerCase() === targetLang.toLowerCase()
        );
        const prefixMatch = voices.find((v) =>
          v.lang.toLowerCase().startsWith(targetLang.split('-')[0].toLowerCase())
        );
        if (exactMatch) {
          utterance.voice = exactMatch;
        } else if (prefixMatch) {
          utterance.voice = prefixMatch;
        }

        let finished = false;
        const handleFinish = () => {
          if (finished) return;
          finished = true;
          if (speakSeqRef.current !== currentSeq) return;
          setIsSpeaking(false);
          // Short pause so speaker audio clears before auto-activating mic
          scheduleDone(200);
        };

        utterance.onstart = () => {
          if (speakSeqRef.current === currentSeq) {
            setIsSpeaking(true);
          }
        };
        utterance.onend = handleFinish;
        utterance.onerror = handleFinish;

        setIsSpeaking(true);
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
        scheduleDone(180);
      }
    },
    [availableVoices, language, synthesisSupported, voiceMuted]
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(
    (
      onFinalTranscript: (transcript: string) => void,
      onError?: (errorCode: string) => void
    ) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setErrorMessage(
          'Browser voice recognition is unavailable here. Use the text box or one-tap voice phrases below.'
        );
        onError?.('unsupported');
        return;
      }

      stopSpeaking();
      setErrorMessage(null);
      setInterimTranscript('');

      try {
        if (recognitionRef.current) {
          recognitionRef.current.abort();
        }
        const recognition = new Ctor();
        recognition.lang = language;
        recognition.continuous = false;
        recognition.interimResults = true;

        let handledFinal = false;

        recognition.onstart = () => {
          setIsListening(true);
        };

        recognition.onresult = (event: SpeechRecognitionEventLike) => {
          let interim = '';
          let finalText = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const chunk = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalText += chunk;
            } else {
              interim += chunk;
            }
          }
          setInterimTranscript(interim || finalText);
          if (finalText.trim() && !handledFinal) {
            handledFinal = true;
            setIsListening(false);
            setInterimTranscript('');
            try {
              recognition.stop();
            } catch {
              // ignore
            }
            onFinalTranscript(finalText.trim());
          }
        };

        recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
          setIsListening(false);
          setInterimTranscript('');
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setErrorMessage(
              'Microphone permission was denied. Allow mic access or type / tap a voice phrase below.'
            );
            onError?.(event.error);
          } else if (event.error === 'no-speech') {
            setErrorMessage('No speech detected. Tap the microphone and try speaking again.');
            onError?.(event.error);
          } else if (event.error !== 'aborted') {
            setErrorMessage(
              'Voice input could not capture audio in this environment. You can type or tap a quick phrase below.'
            );
            onError?.(event.error);
          }
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        setIsListening(false);
        setErrorMessage(
          'Unable to start microphone in this browser. Please type your response or tap a sample voice phrase.'
        );
        onError?.('start-failed');
      }
    },
    [language, stopSpeaking]
  );

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      stopSpeaking();
    };
  }, [stopSpeaking]);

  const toggleMute = useCallback(() => {
    setVoiceMuted((prev) => {
      const next = !prev;
      if (next) stopSpeaking();
      return next;
    });
  }, [stopSpeaking]);

  return {
    isListening,
    isSpeaking,
    interimTranscript,
    recognitionSupported,
    synthesisSupported,
    errorMessage,
    clearError: () => setErrorMessage(null),
    voiceMuted,
    toggleMute,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Globe,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getRestaurantById, RESTAURANTS, SUPPORTED_LANGUAGES } from '../data/restaurants';
import { useAppState } from '../context/AppStateContext';
import { useSpeech } from '../hooks/useSpeech';
import { ChatMessage, LanguageCode, SeatingPreference, VoiceBookingDraft } from '../types';
import { calculateKitchenPrepPlan } from '../utils/kitchenPlanner';
import {
  createInitialDraft,
  getContextualSuggestions,
  getGreetingMessage,
  processVoiceUtterance,
} from '../utils/voiceAgentEngine';

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function VoiceBookingView() {
  const {
    selectedRestaurantId,
    setSelectedRestaurantId,
    preselectedDishes,
    setPreselectedDishes,
    language,
    setLanguage,
    reservations,
    setActiveReservationId,
    createReservation,
    setCustomerView,
  } = useAppState();

  const restaurant = getRestaurantById(selectedRestaurantId);
  const speech = useSpeech(language);

  const [draft, setDraft] = useState<VoiceBookingDraft>(() =>
    createInitialDraft(
      restaurant.id,
      preselectedDishes.filter((d) => restaurant.menu.some((m) => m.id === d.dishId))
    )
  );

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'greet-initial',
      sender: 'agent',
      text: getGreetingMessage(restaurant, language),
      timestamp: formatTimeNow(),
      language,
    },
  ]);

  const [textInput, setTextInput] = useState('');
  const [handsFreeActive, setHandsFreeActive] = useState(false);
  const handsFreeRef = useRef(false);
  const chatContainerRef = useRef<HTMLDivElement | null>(null);
  const prevMessageCountRef = useRef(messages.length);
  const prevRestaurantIdRef = useRef(restaurant.id);
  const prevLangRef = useRef(language);

  const stopHandsFree = () => {
    handsFreeRef.current = false;
    setHandsFreeActive(false);
  };

  // Reset conversation gracefully when restaurant changes
  useEffect(() => {
    if (prevRestaurantIdRef.current !== restaurant.id) {
      prevRestaurantIdRef.current = restaurant.id;
      handsFreeRef.current = false;
      setHandsFreeActive(false);
      speech.stopSpeaking();
      speech.stopListening();
      const filteredPreselected = preselectedDishes.filter((d) =>
        restaurant.menu.some((m) => m.id === d.dishId)
      );
      setDraft(createInitialDraft(restaurant.id, filteredPreselected));
      const greeting = getGreetingMessage(restaurant, language);
      setMessages([
        {
          id: `greet-${Date.now()}`,
          sender: 'agent',
          text: greeting,
          timestamp: formatTimeNow(),
          language,
        },
      ]);
    }
  }, [restaurant, preselectedDishes, language, speech]);

  // Announce language switch cleanly
  useEffect(() => {
    if (prevLangRef.current !== language) {
      prevLangRef.current = language;
      const notice =
        language === 'te-IN'
          ? `భాష తెలుగులోకి మార్చబడింది. ${restaurant.teluguName} లో టేబుల్ బుకింగ్ కొనసాగించండి.`
          : language === 'hi-IN'
            ? `भाषा हिन्दी में बदल दी गई है। ${restaurant.hindiName ?? restaurant.name} के लिए अपनी टेबल बुकिंग जारी रखें।`
            : `Switched to English (India). Continue your booking for ${restaurant.name}.`;
      setMessages((prev) => [
        ...prev,
        {
          id: `lang-${Date.now()}`,
          sender: 'agent',
          text: notice,
          timestamp: formatTimeNow(),
          language,
        },
      ]);
      speech.speak(
        notice,
        language,
        handsFreeRef.current
          ? () => {
              if (handsFreeRef.current) {
                startListeningLoopRef.current();
              }
            }
          : undefined
      );
    }
  }, [language, restaurant, speech]);

  // Scroll only inside the chat transcript container when new messages arrive (never scroll the page window)
  useEffect(() => {
    const container = chatContainerRef.current;
    const hasNewMessages = messages.length > prevMessageCountRef.current;
    prevMessageCountRef.current = messages.length;
    if (container && (hasNewMessages || Boolean(speech.interimTranscript))) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, speech.interimTranscript]);

  const confirmedReservation = useMemo(
    () =>
      draft.confirmedReservationId
        ? reservations.find((r) => r.id === draft.confirmedReservationId) ?? null
        : null,
    [draft.confirmedReservationId, reservations]
  );

  const prepPlan = useMemo(
    () =>
      calculateKitchenPrepPlan(
        confirmedReservation ? confirmedReservation.selectedDishes : draft.selectedDishes,
        {
          arrivalTime: confirmedReservation
            ? confirmedReservation.arrivalTime
            : (draft.arrivalTime ?? undefined),
          arrivalMinutesFromNow: confirmedReservation?.arrivalMinutesFromNow,
          runningLateMinutes: confirmedReservation?.runningLateMinutes,
          status: confirmedReservation?.status,
        }
      ),
    [confirmedReservation, draft.selectedDishes, draft.arrivalTime]
  );

  const suggestions = useMemo(
    () => getContextualSuggestions(draft, restaurant, language),
    [draft, restaurant, language]
  );

  const finalizeBooking = (finalDraft: VoiceBookingDraft) => {
    const created = createReservation({
      restaurantId: restaurant.id,
      customerName: finalDraft.customerName || 'Priya Sharma',
      partySize: finalDraft.partySize ?? 4,
      date: finalDraft.date ?? 'Today',
      arrivalTime: finalDraft.arrivalTime ?? '8:00 PM',
      seatingPreference: finalDraft.seatingPreference,
      specialRequests: finalDraft.specialRequests,
      selectedDishes: finalDraft.selectedDishes,
      languageUsed: language,
    });
    setDraft((prev) => ({
      ...prev,
      step: 'completed',
      confirmedReservationId: created.id,
    }));
  };

  const handleUserUtteranceRef = useRef<(utterance: string, fromVoice?: boolean) => void>(() => {});
  const startListeningLoopRef = useRef<() => void>(() => {});

  const handleUserUtterance = (utterance: string, fromVoice = false) => {
    const cleaned = utterance.trim();
    if (!cleaned) return;

    const customerMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'customer',
      text: cleaned,
      timestamp: formatTimeNow(),
      language,
    };

    const result = processVoiceUtterance(cleaned, draft, restaurant, language);

    const agentMsg: ChatMessage = {
      id: `agent-${Date.now() + 1}`,
      sender: 'agent',
      text: result.reply,
      timestamp: formatTimeNow(),
      language,
      actionSummary: result.actionSummary,
    };

    setMessages((prev) => [...prev, customerMsg, agentMsg]);
    setDraft(result.updatedDraft);

    const bookingCompleted =
      Boolean(result.shouldFinalizeBooking) ||
      result.updatedDraft.step === 'completed' ||
      Boolean(draft.confirmedReservationId);

    if (result.shouldFinalizeBooking && !draft.confirmedReservationId) {
      finalizeBooking(result.updatedDraft);
    }

    if (bookingCompleted) {
      stopHandsFree();
      speech.speak(result.reply, language);
      return;
    }

    const shouldResumeMic =
      (fromVoice || handsFreeRef.current) && speech.recognitionSupported;

    if (shouldResumeMic) {
      handsFreeRef.current = true;
      setHandsFreeActive(true);
      speech.speak(result.reply, language, () => {
        if (handsFreeRef.current) {
          startListeningLoopRef.current();
        }
      });
    } else {
      speech.speak(result.reply, language);
    }
  };

  handleUserUtteranceRef.current = handleUserUtterance;

  startListeningLoopRef.current = () => {
    speech.startListening(
      (transcript) => {
        handleUserUtteranceRef.current(transcript, true);
      },
      () => {
        stopHandsFree();
      }
    );
  };

  const handleMicToggle = () => {
    if (speech.isListening || (handsFreeActive && speech.isSpeaking)) {
      stopHandsFree();
      speech.stopListening();
      speech.stopSpeaking();
    } else {
      handsFreeRef.current = true;
      setHandsFreeActive(true);
      startListeningLoopRef.current();
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    handleUserUtterance(textInput, false);
    setTextInput('');
  };

  const handleRestartConversation = () => {
    stopHandsFree();
    speech.stopSpeaking();
    speech.stopListening();
    speech.clearError();
    setTextInput('');
    setPreselectedDishes([]);
    setDraft(createInitialDraft(restaurant.id, []));
    const greeting = getGreetingMessage(restaurant, language);
    setMessages([
      {
        id: `reset-${Date.now()}`,
        sender: 'agent',
        text: greeting,
        timestamp: formatTimeNow(),
        language,
        actionSummary: 'Conversation & booking draft reset',
      },
    ]);
    speech.speak(greeting, language);
  };

  const canConfirmDirectly =
    Boolean(draft.partySize && draft.arrivalTime) && !draft.confirmedReservationId;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-14">
      {/* Header & Controls Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950">
            Speak to book {restaurant.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Restaurant Switcher */}
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-medium sr-only sm:not-sr-only">Restaurant</span>
            <select
              value={restaurant.id}
              onChange={(e) => setSelectedRestaurantId(e.target.value)}
              aria-label="Select restaurant"
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-900 focus:border-burgundy-500 focus:outline-none cursor-pointer"
            >
              {RESTAURANTS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.area})
                </option>
              ))}
            </select>
          </label>

          {/* Language Selector (English + Telugu + Hindi active, Indian languages extensible) */}
          <div
            role="group"
            aria-label="Voice language selector"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            {SUPPORTED_LANGUAGES.filter((lang) => lang.supported).map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code as LanguageCode)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  language === lang.code
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Globe className="w-3.5 h-3.5 text-burgundy-600" />
                <span>{lang.nativeLabel}</span>
              </button>
            ))}
          </div>

          {/* Audio Output Mute Toggle */}
          <button
            type="button"
            onClick={speech.toggleMute}
            aria-label={speech.voiceMuted ? 'Unmute agent voice' : 'Mute agent voice'}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            {speech.voiceMuted ? (
              <>
                <VolumeX className="w-4 h-4 text-slate-400" />
                <span>Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-burgundy-600" />
                <span>Voice On</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleRestartConversation}
            title="Start fresh conversation"
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Sequential Voice-First Workspace: 1. Voice Assistant -> 2. Chat -> 3. Live Booking Summary */}
      <div className="pt-6 max-w-5xl mx-auto space-y-6">
        {/* 1. Voice Assistant Console */}
        <section
          aria-label="Voice assistant controls"
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950">
                Voice Assistant
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tap the microphone to speak in{' '}
                {language === 'te-IN'
                  ? 'తెలుగు (Telugu)'
                  : language === 'hi-IN'
                    ? 'हिन्दी (Hindi)'
                    : 'English (India)'}
                , tap a quick phrase, or type below.
              </p>
            </div>
          </div>

          {/* Unsupported browser / mic permission friendly notice */}
          {(!speech.recognitionSupported || speech.errorMessage) && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start justify-between gap-3">
              <p>
                {speech.errorMessage ??
                  'Browser microphone speech recognition is unavailable in this browser. You can type below or tap any sample spoken phrase to test the complete voice workflow.'}
              </p>
              {speech.errorMessage && (
                <button
                  type="button"
                  onClick={speech.clearError}
                  className="text-amber-800 underline shrink-0 cursor-pointer"
                >
                  Dismiss
                </button>
              )}
            </div>
          )}

          {/* Central Microphone & Waveform */}
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <button
              type="button"
              onClick={handleMicToggle}
              className={`relative flex items-center justify-center gap-3 w-full sm:w-auto px-6 py-4 min-h-[56px] rounded-2xl text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                speech.isListening
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : handsFreeActive && speech.isSpeaking
                    ? 'bg-slate-900 text-white hover:bg-slate-800'
                    : 'bg-burgundy-600 text-white hover:bg-burgundy-700'
              }`}
            >
              {speech.isListening ? (
                <>
                  <MicOff className="w-5 h-5 shrink-0" />
                  <span>Listening… Tap to Stop</span>
                </>
              ) : handsFreeActive && speech.isSpeaking ? (
                <>
                  <MicOff className="w-5 h-5 shrink-0" />
                  <span>Agent Speaking… Tap to Stop</span>
                </>
              ) : (
                <>
                  <Mic className="w-5 h-5 shrink-0" />
                  <span>
                    {language === 'te-IN'
                      ? 'మాట్లాడటానికి నొక్కండి'
                      : language === 'hi-IN'
                        ? 'बोलने के लिए टैप करें'
                        : 'Tap & Speak'}
                  </span>
                </>
              )}
            </button>

            {/* Animated Voice Waveform (animates strictly during real listening or speaking) */}
            <div className="flex-1 w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 min-h-[56px]">
              <div className="flex items-center gap-1 h-6" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((n) => (
                  <span
                    key={n}
                    className={`w-1 rounded-full transition-colors ${
                      speech.isListening
                        ? `h-6 bg-burgundy-600 voice-bar voice-bar-${n}`
                        : speech.isSpeaking
                          ? `h-5 bg-emerald-600 voice-bar voice-bar-${n}`
                          : 'h-2 bg-slate-300'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs font-medium text-slate-600 text-right">
                {speech.isListening
                  ? language === 'te-IN'
                    ? 'మీ మాట వింటోంది...'
                    : language === 'hi-IN'
                      ? 'आपकी आवाज़ सुन रहा हूँ...'
                      : 'Listening for your voice...'
                  : speech.isSpeaking
                    ? handsFreeActive
                      ? language === 'te-IN'
                        ? 'సమాధానం చెబుతోంది… తర్వాత మైక్ ఆటోమేటిక్‌గా ఆన్ అవుతుంది'
                        : language === 'hi-IN'
                          ? 'जवाब दे रहा हूँ… इसके बाद माइक अपने-आप ऑन होगा'
                          : 'Agent speaking… mic turns on automatically next'
                      : 'Agent speaking...'
                    : language === 'te-IN'
                      ? 'మైక్ నొక్కండి లేదా క్రింది వాక్యం ఎంచుకోండి'
                      : language === 'hi-IN'
                        ? 'माइक टैप करें या नीचे दिया वाक्य चुनें'
                        : 'Ready · Speak once for hands-free conversation'}
              </span>
            </div>
          </div>

          {/* Contextual One-Tap Voice Prompts */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500">
              {language === 'te-IN'
                ? 'త్వరిత వాయిస్ ఉదాహరణలు (నొక్కి పరీక్షించండి):'
                : language === 'hi-IN'
                  ? 'त्वरित वॉइस उदाहरण (टैप करके आज़माएं):'
                  : 'Try saying (or tap to simulate voice):'}
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => handleUserUtterance(phrase)}
                  className="px-3 py-2 min-h-[38px] rounded-xl bg-slate-100 hover:bg-burgundy-50 hover:text-burgundy-800 text-slate-800 text-xs font-medium text-left transition-colors cursor-pointer"
                >
                  “{phrase}”
                </button>
              ))}
            </div>
          </div>

          {/* Text Input Fallback */}
          <form onSubmit={handleFormSubmit} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={
                language === 'te-IN'
                  ? 'టైప్ చేయండి (ఉదా: నలుగురికి ఈరోజు రాత్రి 8 గంటలకు టేబుల్ కావాలి)...'
                  : language === 'hi-IN'
                    ? 'टाइप करें (उदा: आज रात 8 बजे 4 लोगों के लिए टेबल बुक करें)...'
                    : 'Type fallback (e.g., "Book for 4 today at 8 PM with 2 paneer tikka")...'
              }
              aria-label="Type message to booking agent"
              className="flex-1 px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-burgundy-500 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-slate-900 text-white hover:bg-slate-800 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          {/* Extensible Indian Languages Architecture Note */}
          <p className="text-[11px] text-slate-500">
            Active voice languages: English (en-IN) · తెలుగు (te-IN) · हिन्दी (hi-IN). Extensible
            NLU architecture ready for தமிழ் and ಕನ್ನಡ.
          </p>
        </section>

        {/* 2. Conversation Chat Transcript */}
        <section
          aria-label="Booking conversation chat"
          className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-950">
              Conversation Chat
            </h2>
            <span className="text-xs text-slate-500">
              {restaurant.name} Assistant · {messages.length} messages
            </span>
          </div>

          <div
            ref={chatContainerRef}
            className="p-4 sm:p-6 space-y-4 max-h-[340px] overflow-y-auto bg-[#FAFAFB]"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'customer' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.sender === 'customer'
                      ? 'bg-slate-900 text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-slate-900 rounded-bl-sm'
                  }`}
                >
                  <p>{msg.text}</p>
                  {msg.actionSummary && (
                    <p className="mt-2 pt-2 border-t border-slate-100 text-xs font-medium text-emerald-700">
                      Updated: {msg.actionSummary}
                    </p>
                  )}
                </div>
                <span className="mt-1 text-[11px] text-slate-400 font-mono tabular-nums px-1">
                  {msg.sender === 'agent' ? `${restaurant.name} Assistant` : 'You'} · {msg.timestamp}
                </span>
              </div>
            ))}

            {speech.interimTranscript && (
              <div className="flex flex-col items-end">
                <div className="max-w-[85%] rounded-2xl px-4 py-2.5 text-sm bg-burgundy-50 border border-burgundy-200 text-burgundy-950 italic">
                  “{speech.interimTranscript}”
                </div>
                <span className="mt-1 text-[11px] text-burgundy-700 px-1">Listening live...</span>
              </div>
            )}
          </div>
        </section>

        {/* 3. Live Booking Summary (Preview before confirmation -> Clean Receipt after confirmation) */}
        <section
          aria-label={confirmedReservation ? 'Booking confirmation receipt' : 'Live booking preview'}
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
        >
          {confirmedReservation ? (
            /* Confirmed Reservation Receipt — clean read-only state synced with shared reservations */
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      <span className="font-mono font-semibold text-slate-700">
                        #{confirmedReservation.id}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-semibold text-emerald-700">
                        {confirmedReservation.status === 'confirmed'
                          ? 'Booking Confirmed'
                          : confirmedReservation.status === 'awaiting_arrival'
                            ? 'Reminder Sent'
                            : confirmedReservation.status === 'arrival_confirmed'
                              ? 'Arrival Confirmed'
                              : confirmedReservation.status === 'preparing'
                                ? 'Kitchen Preparing'
                                : confirmedReservation.status === 'ready'
                                  ? 'Dishes Ready'
                                  : confirmedReservation.status === 'completed'
                                    ? 'Completed'
                                    : 'Cancelled'}
                      </span>
                    </div>
                    <h2 className="font-display text-xl font-bold text-slate-950 mt-0.5">
                      {confirmedReservation.restaurantName}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {confirmedReservation.restaurantArea} · Table {confirmedReservation.tableNumber}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-slate-500">
                  Shared with restaurant
                </span>
              </div>

              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm tabular-nums">
                <div>
                  <dt className="text-xs text-slate-500">Date &amp; Time</dt>
                  <dd className="font-semibold text-slate-950 mt-0.5">
                    {confirmedReservation.date}, {confirmedReservation.arrivalTime}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Guests</dt>
                  <dd className="font-semibold text-slate-950 mt-0.5">
                    {confirmedReservation.partySize}{' '}
                    {confirmedReservation.partySize === 1 ? 'Guest' : 'Guests'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Guest Name</dt>
                  <dd className="font-semibold text-slate-950 mt-0.5 truncate">
                    {confirmedReservation.customerName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Seating</dt>
                  <dd className="font-semibold text-slate-950 mt-0.5">
                    {confirmedReservation.seatingPreference}
                  </dd>
                </div>
              </dl>

              {confirmedReservation.specialRequests && (
                <p className="text-xs text-slate-700 bg-slate-50 rounded-xl px-3.5 py-2.5">
                  <span className="font-semibold text-slate-900">Special note: </span>
                  {confirmedReservation.specialRequests}
                </p>
              )}

              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between text-sm">
                  <h3 className="font-semibold text-slate-950">
                    Advance-Selected Dishes ({prepPlan.totalItems})
                  </h3>
                  <span className="font-mono tabular-nums font-semibold text-slate-950">
                    ₹{prepPlan.totalPrice}
                  </span>
                </div>

                {confirmedReservation.selectedDishes.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Table-only reservation — no advance dishes selected.
                  </p>
                ) : (
                  <>
                    <ul className="divide-y divide-slate-100 border-y border-slate-100">
                      {confirmedReservation.selectedDishes.map((item) => (
                        <li
                          key={item.dishId}
                          className="py-2.5 flex items-center justify-between gap-3 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">
                              {item.name}{' '}
                              <span className="font-mono text-slate-500">×{item.quantity}</span>
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {item.station} · Advance prep {item.miseEnPlaceMinutes}m + Final cook{' '}
                              {item.finalCookMinutes}m
                            </p>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-semibold text-slate-800 shrink-0">
                            ₹{item.price * item.quantity}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2.5 tabular-nums">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                        <Clock className="w-3.5 h-3.5 text-burgundy-600" />
                        Estimated Prep: {prepPlan.concurrentTotalMinutes} min
                      </span>
                      <span>
                        Advance prep {prepPlan.miseEnPlaceMinutes} min · Final cooking{' '}
                        {prepPlan.finalCookMinutes} min (starts {prepPlan.recommendedStartTimeLabel} on arrival)
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveReservationId(confirmedReservation.id);
                    setCustomerView('bookings');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                >
                  <span>View My Bookings</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRestartConversation}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Book Another</span>
                </button>
              </div>
            </>
          ) : (
            /* Live Booking Preview — editable while booking is in progress */
            <>
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-xs font-medium text-burgundy-700">Booking Preview</p>
                  <h2 className="font-display text-lg font-bold text-slate-950 mt-0.5">
                    Live Booking Summary
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {restaurant.name} · {restaurant.area}
                  </p>
                </div>
                <span className="text-xs text-slate-500">Syncs as you speak</span>
              </div>

              {/* Core Slots & Guest Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                <div className="bg-slate-50 rounded-xl p-3">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Users className="w-3.5 h-3.5" />
                    <span>Party Size</span>
                  </div>
                  <p className="font-semibold text-slate-950 mt-1 tabular-nums">
                    {draft.partySize ? `${draft.partySize} Guests` : 'Not set yet'}
                  </p>
                </div>

                <div className="bg-slate-50 rounded-xl p-3">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Date &amp; Time</span>
                  </div>
                  <p className="font-semibold text-slate-950 mt-1 tabular-nums">
                    {draft.arrivalTime
                      ? `${draft.date ?? 'Today'}, ${draft.arrivalTime}`
                      : 'Not set yet'}
                  </p>
                </div>

                <label className="block">
                  <span className="text-xs font-medium text-slate-500 block mb-1">
                    Guest Name (optional)
                  </span>
                  <input
                    type="text"
                    value={draft.customerName}
                    onChange={(e) => setDraft((prev) => ({ ...prev, customerName: e.target.value }))}
                    placeholder="e.g., Priya Sharma"
                    className="w-full px-3 py-2 min-h-[40px] rounded-xl border border-slate-200 text-sm text-slate-900 focus:border-burgundy-500 focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-500 block mb-1">Seating</span>
                  <select
                    value={draft.seatingPreference}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        seatingPreference: e.target.value as SeatingPreference,
                      }))
                    }
                    className="w-full px-3 py-2 min-h-[40px] rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:border-burgundy-500 focus:outline-none"
                  >
                    <option value="No Preference">No Preference</option>
                    {restaurant.seatingOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {draft.specialRequests && (
                <div className="text-xs text-slate-700 bg-slate-50 rounded-xl px-3.5 py-2.5">
                  <span className="font-semibold text-slate-900">Special note: </span>
                  {draft.specialRequests}
                </div>
              )}

              {/* Advance-Selected Dishes */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-950">
                    Advance-Selected Dishes ({prepPlan.totalItems})
                  </h3>
                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-950">
                    ₹{prepPlan.totalPrice}
                  </span>
                </div>

                {draft.selectedDishes.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Say dish names (e.g., “2 Paneer Tikka and 1 Chicken Biryani”) or ask about popular
                    items.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 border-y border-slate-100">
                    {draft.selectedDishes.map((item) => (
                      <li key={item.dishId} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">
                            {item.name}{' '}
                            <span className="font-mono text-slate-500">×{item.quantity}</span>
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {item.station} · Advance prep {item.miseEnPlaceMinutes}m + Final cook{' '}
                            {item.finalCookMinutes}m
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums text-xs font-semibold text-slate-800">
                            ₹{item.price * item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${item.name}`}
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                selectedDishes: prev.selectedDishes.filter(
                                  (d) => d.dishId !== item.dishId
                                ),
                              }))
                            }
                            className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Mathematically Consistent Two-Phase Kitchen Prep Estimate */}
                {draft.selectedDishes.length > 0 && (
                  <div className="bg-slate-50 rounded-xl p-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between font-semibold text-slate-900 tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-burgundy-600" />
                        Estimated Preparation Time
                      </span>
                      <span className="font-mono">{prepPlan.concurrentTotalMinutes} min</span>
                    </div>
                    <div className="pt-1.5 border-t border-slate-200/70 grid grid-cols-1 sm:grid-cols-2 gap-2 tabular-nums">
                      <div>
                        <p className="font-semibold text-slate-900">
                          Advance Prep (Mise en Place): {prepPlan.miseEnPlaceMinutes} min
                        </p>
                        <p className="text-slate-600">
                          Ingredients staged before you arrive
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 inline-flex items-center gap-1">
                          <Flame className="w-3 h-3 text-burgundy-600" />
                          Final Cooking: {prepPlan.finalCookMinutes} min
                        </p>
                        <p className="text-slate-600">
                          {draft.arrivalTime
                            ? `Starts at ${prepPlan.recommendedStartTimeLabel} once arrival is confirmed`
                            : 'Starts only after you confirm arrival'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={!canConfirmDirectly}
                onClick={() => {
                  stopHandsFree();
                  speech.stopListening();
                  finalizeBooking(draft);
                  const msg =
                    language === 'te-IN'
                      ? `మీ రిజర్వేషన్ నిర్ధారించబడింది! ${restaurant.teluguName} వంటశాలకు వివరాలు పంపబడ్డాయి.`
                      : language === 'hi-IN'
                        ? `आपकी बुकिंग कन्फर्म हो गई है! ${restaurant.hindiName ?? restaurant.name} की किचन को विवरण भेज दिए गए हैं।`
                        : `Reservation confirmed for ${draft.partySize} at ${restaurant.name} (${draft.date ?? 'Today'} at ${draft.arrivalTime}). Sent directly to the kitchen!`;
                  setMessages((prev) => [
                    ...prev,
                    {
                      id: `direct-confirm-${Date.now()}`,
                      sender: 'agent',
                      text: msg,
                      timestamp: formatTimeNow(),
                      language,
                      actionSummary: 'Reservation confirmed',
                    },
                  ]);
                  speech.speak(msg, language);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 active:scale-[0.98] transition-all cursor-pointer disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {canConfirmDirectly
                    ? 'Confirm Reservation Now'
                    : 'Provide Guests & Time to Confirm'}
                </span>
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

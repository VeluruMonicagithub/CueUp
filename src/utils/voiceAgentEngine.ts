import {
  Dish,
  LanguageCode,
  Restaurant,
  SeatingPreference,
  SelectedDishItem,
  VoiceBookingDraft,
} from '../types';
import { calculateKitchenPrepPlan } from './kitchenPlanner';

export interface VoiceAgentTurnResult {
  reply: string;
  updatedDraft: VoiceBookingDraft;
  actionSummary?: string;
  shouldFinalizeBooking?: boolean;
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  a: 1,
  an: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twelve: 12,
  // Telugu script & Romanized Telugu
  'ఒక': 1,
  'ఒకటి': 1,
  'రెండు': 2,
  'ఇద్దరు': 2,
  'ఇద్దరికి': 2,
  'మూడు': 3,
  'ముగ్గురు': 3,
  'ముగ్గురికి': 3,
  'నాలుగు': 4,
  'నలుగురు': 4,
  'నలుగురికి': 4,
  'ఐదు': 5,
  'ఐదుగురికి': 5,
  'ఆరు': 6,
  'ఆరుగురికి': 6,
  'ఏడు': 7,
  'ఎనిమిది': 8,
  oka: 1,
  okati: 1,
  rendu: 2,
  iddaru: 2,
  iddariki: 2,
  moodu: 3,
  mugguru: 3,
  mugguriki: 3,
  nalugu: 4,
  naluguru: 4,
  naluguriki: 4,
  aidu: 5,
  aiduguriki: 5,
  aaru: 6,
  // Hindi script & Romanized Hindi (Hinglish)
  'एक': 1,
  'दो': 2,
  'तीन': 3,
  'चार': 4,
  'पाँच': 5,
  'पांच': 5,
  'छह': 6,
  'छे': 6,
  'सात': 7,
  'आठ': 8,
  'नौ': 9,
  'दस': 10,
  ek: 1,
  do: 2,
  teen: 3,
  chaar: 4,
  char: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  cheh: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
};

function getLocalizedRestaurantName(restaurant: Restaurant, language: LanguageCode): string {
  if (language === 'te-IN') return restaurant.teluguName;
  if (language === 'hi-IN') return restaurant.hindiName ?? restaurant.name;
  return restaurant.name;
}

function getLocalizedDishName(
  dish: { name: string; teluguName: string; hindiName?: string },
  language: LanguageCode
): string {
  if (language === 'te-IN') return dish.teluguName;
  if (language === 'hi-IN') return dish.hindiName ?? dish.name;
  return dish.name;
}

export function createInitialDraft(
  restaurantId: string,
  preselectedDishes: SelectedDishItem[] = []
): VoiceBookingDraft {
  return {
    restaurantId,
    customerName: '',
    partySize: null,
    date: null,
    arrivalTime: null,
    seatingPreference: 'No Preference',
    specialRequests: '',
    selectedDishes: preselectedDishes,
    step: 'greeting',
  };
}

export function getGreetingMessage(_restaurant: Restaurant, language: LanguageCode): string {
  if (language === 'te-IN') {
    return `CueUp కు స్వాగతం! ఈరోజు మీకు టేబుల్ బుక్ చేయడంలో మరియు ముందుగా వంటకాలు ఎంచుకోవడంలో నేను ఎలా సహాయం చేయగలను?`;
  }
  if (language === 'hi-IN') {
    return `CueUp में आपका स्वागत है! आज मैं आपके लिए टेबल बुक करने और पहले से डिश चुनने में कैसे मदद कर सकता हूँ?`;
  }
  return `Welcome to CueUp! How can I help you today? You can tell me how many guests are dining, your preferred time, or ask about our popular dishes.`;
}

export function getContextualSuggestions(
  draft: VoiceBookingDraft,
  restaurant: Restaurant,
  language: LanguageCode
): string[] {
  const sig1 = restaurant.menu.find((d) => d.available && d.isSignature);
  const sig2 = restaurant.menu.find((d) => d.available && d.id !== sig1?.id && d.isSignature) ??
    restaurant.menu.find((d) => d.available && d.id !== sig1?.id);

  if (language === 'te-IN') {
    if (!draft.partySize) {
      return [
        'నలుగురికి టేబుల్ బుక్ చేయాలి',
        'మీ స్పెషల్ వంటకాలు ఏమిటి?',
        'ఈరోజు రాత్రి 8 గంటలకు 4 మందికి టేబుల్ కావాలి',
      ];
    }
    if (!draft.arrivalTime) {
      return ['ఈరోజు రాత్రి 8 గంటలకు', 'రేపు రాత్రి 7:30 గంటలకు', '6 మందికి మార్చండి'];
    }
    if (draft.selectedDishes.length === 0) {
      return [
        `రెండు ${sig1?.teluguName ?? 'పనీర్ టిక్కా'} మరియు ఒక ${sig2?.teluguName ?? 'చికెన్ బిర్యానీ'} కావాలి`,
        `${sig1?.teluguName ?? 'బిర్యానీ'} ధర ఎంత?`,
        'తయారీకి ఎంత సమయం పడుతుంది?',
      ];
    }
    if (draft.step !== 'confirm') {
      return ['ఇంకేమీ వద్దు, బుకింగ్ నిర్ధారించండి', 'బయట సీటింగ్ కావాలి', 'కారం తక్కువగా చేయండి'];
    }
    return ['అవును, బుకింగ్ నిర్ధారించండి', 'సమయం 8:30 PM కు మార్చండి'];
  }

  if (language === 'hi-IN') {
    const hi1 = sig1?.hindiName ?? sig1?.name ?? 'पनीर टिक्का';
    const hi2 = sig2?.hindiName ?? sig2?.name ?? 'चिकन बिरयानी';
    if (!draft.partySize) {
      return [
        '4 लोगों के लिए टेबल बुक करना है',
        'आपकी मशहूर डिश कौन सी हैं?',
        'आज रात 8 बजे 4 लोगों के लिए टेबल चाहिए',
      ];
    }
    if (!draft.arrivalTime) {
      return ['आज रात 8 बजे', 'कल शाम 7:30 बजे', '6 लोगों के लिए बदल दें'];
    }
    if (draft.selectedDishes.length === 0) {
      return [
        `दो ${hi1} और एक ${hi2} जोड़ दें`,
        `${hi1} की कीमत कितनी है?`,
        'तैयारी में कितना समय लगता है?',
      ];
    }
    if (draft.step !== 'confirm') {
      return ['बस इतना ही, बुकिंग कन्फर्म करें', 'बाहर गार्डन सीटिंग चाहिए', 'कम तीखा बनाइएगा'];
    }
    return ['हाँ, बुकिंग कन्फर्म करें', 'समय 8:30 PM कर दें'];
  }

  if (!draft.partySize) {
    return [
      'I want to book a table for 4 people',
      'What are your popular dishes?',
      `Book for 4 today at 8 PM with 2 ${sig1?.name ?? 'Paneer Tikka'} and 1 ${sig2?.name ?? 'Chicken Biryani'}`,
    ];
  }
  if (!draft.arrivalTime) {
    return ['Today at 8 PM', 'Tomorrow at 7:30 PM', 'Change it to 6 people'];
  }
  if (draft.selectedDishes.length === 0) {
    return [
      `Yes, 2 ${sig1?.name ?? 'Paneer Tikka'} and 1 ${sig2?.name ?? 'Chicken Biryani'}`,
      `How much is ${sig2?.name ?? 'Chicken Biryani'}?`,
      `How long does ${sig2?.name ?? 'Chicken Biryani'} take to prepare?`,
    ];
  }
  if (draft.step !== 'confirm') {
    return ['No, that is all', 'Outdoor courtyard seating please', 'Less spicy please'];
  }
  return ['Yes, confirm my booking', 'Change time to 8:30 PM'];
}

function extractPartySize(text: string): number | null {
  const lower = text.toLowerCase();

  // Explicit party size patterns
  const digitPatterns = [
    /(?:table\s+for|book\s+for|for|party\s+of|make\s+it|change\s+(?:it\s+)?to)\s+(\d{1,2})(?:\s*(?:people|persons|guests|pax|members|మంది|మందికి|लोगों|लोग|मेहमानों|logo|logon))?/i,
    /(\d{1,2})\s*(?:people|persons|guests|pax|members|మందికి|మంది|लोगों|लोग|मेहमानों|मेहमान|logo|logon|log)/i,
  ];
  for (const regex of digitPatterns) {
    const match = lower.match(regex);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num >= 1 && num <= 20) return num;
    }
  }

  // Word-based party size patterns in English, Telugu & Hindi
  for (const [word, val] of Object.entries(NUMBER_WORDS)) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const enPattern = new RegExp(
      `(?:table\\s+for|book\\s+for|for|party\\s+of|make\\s+it)\\s+${escaped}(?:\\s+(?:people|guests|persons))?\\b`,
      'i'
    );
    const peoplePattern = new RegExp(
      `(?:^|\\s)${escaped}\\s*(?:people|guests|persons|members|लोगों|लोग|मेहमानों|मेहमान|logo|logon|log)(?:\\s|$|[.,!?])`,
      'i'
    );
    if (enPattern.test(lower) || peoplePattern.test(lower) || peoplePattern.test(text)) {
      return val;
    }
    if (
      ['నలుగురికి', 'నలుగురు', 'ఇద్దరికి', 'ఇద్దరు', 'ముగ్గురికి', 'ముగ్గురు', 'ఐదుగురికి', 'ఆరుగురికి', 'naluguriki', 'iddariki', 'mugguriki', 'aiduguriki'].includes(
        word
      ) &&
      lower.includes(word)
    ) {
      return val;
    }
  }

  return null;
}

function extractDate(text: string): string | null {
  const lower = text.toLowerCase();
  if (
    /\b(today|tonight|this evening|aaj)\b/.test(lower) ||
    text.includes('ఈరోజు') ||
    lower.includes('eroju') ||
    text.includes('आज')
  ) {
    return 'Today';
  }
  if (
    /\b(tomorrow|kal)\b/.test(lower) ||
    text.includes('రేపు') ||
    lower.includes('repu') ||
    text.includes('कल')
  ) {
    return 'Tomorrow';
  }
  const dayMatch = lower.match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
  if (dayMatch) {
    const day = dayMatch[1];
    return day.charAt(0).toUpperCase() + day.slice(1);
  }
  return null;
}

function extractTime(text: string): string | null {
  const lower = text.toLowerCase();

  // Matches "8 PM", "8:30 PM", "7.30 pm"
  const amPmMatch = lower.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/i);
  if (amPmMatch) {
    const hour = parseInt(amPmMatch[1], 10);
    const mins = amPmMatch[2] ?? '00';
    const meridiem = amPmMatch[3].toLowerCase().startsWith('a') ? 'AM' : 'PM';
    if (hour >= 1 && hour <= 12) {
      return `${hour}:${mins} ${meridiem}`;
    }
  }

  // Matches Telugu time ("8 గంటలకు", "8:30 కి")
  const teluguTimeMatch = text.match(/(\d{1,2})(?::(\d{2}))?\s*(?:గంటలకు|గంటలకి|కి)/);
  if (teluguTimeMatch) {
    const hour = parseInt(teluguTimeMatch[1], 10);
    const mins = teluguTimeMatch[2] ?? '00';
    const isMorning = text.includes('ఉదయం');
    if (hour >= 1 && hour <= 12) {
      return `${hour}:${mins} ${isMorning ? 'AM' : 'PM'}`;
    }
  }

  // Matches Hindi / Hinglish time ("8 बजे", "7:30 बजे", "8 baje")
  const hindiTimeMatch = text.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(?:बजे|baje)/i);
  if (hindiTimeMatch) {
    const hour = parseInt(hindiTimeMatch[1], 10);
    const mins = hindiTimeMatch[2] ?? '00';
    const isMorning = text.includes('सुबह') || /\bsubah\b/i.test(lower);
    if (hour >= 1 && hour <= 12) {
      return `${hour}:${mins} ${isMorning ? 'AM' : 'PM'}`;
    }
  }

  const atHourMatch = lower.match(/\b(?:at|to|around)\s+(\d{1,2})(?::(\d{2}))?\b/);
  if (atHourMatch) {
    const hour = parseInt(atHourMatch[1], 10);
    const mins = atHourMatch[2] ?? '00';
    if (hour >= 1 && hour <= 12) {
      const meridiem = hour >= 1 && hour <= 11 ? 'PM' : 'PM';
      return `${hour}:${mins} ${meridiem}`;
    }
  }

  return null;
}

function extractSeating(text: string): SeatingPreference | null {
  const lower = text.toLowerCase();
  if (
    lower.includes('outdoor') ||
    lower.includes('courtyard') ||
    lower.includes('garden') ||
    lower.includes('bahar') ||
    text.includes('బయట') ||
    text.includes('बाहर') ||
    text.includes('गार्डन')
  ) {
    return 'Outdoor Courtyard';
  }
  if (
    lower.includes('indoor') ||
    lower.includes('inside') ||
    lower.includes('ac') ||
    lower.includes('andar') ||
    text.includes('లోపల') ||
    text.includes('अंदर')
  ) {
    return 'Indoor';
  }
  if (
    lower.includes('quiet') ||
    lower.includes('corner') ||
    lower.includes('window') ||
    text.includes('शांत') ||
    text.includes('खिड़की')
  ) {
    return 'Quiet Corner';
  }
  if (lower.includes('booth') || lower.includes('family') || text.includes('परिवार')) {
    return 'Family Booth';
  }
  return null;
}

function extractCustomerName(text: string): string | null {
  const enMatch = text.match(/(?:my name is|name is|this is|under the name|under)\s+([A-Z]?[a-z]+(?:\s+[A-Z]?[a-z]+)?)/i);
  if (enMatch && !['today', 'tomorrow', 'four', 'two', 'three', 'indoor', 'outdoor'].includes(enMatch[1].toLowerCase())) {
    return enMatch[1]
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }
  const teMatch = text.match(/నా పేరు\s+([^\s.,!?]+)/);
  if (teMatch) return teMatch[1];
  const hiMatch = text.match(/(?:मेरा नाम|mera naam)\s+([^\s.,!?]+)/i);
  if (hiMatch) return hiMatch[1];
  return null;
}

function extractSpecialRequest(text: string): string | null {
  const lower = text.toLowerCase();
  const hints = [
    'less spicy',
    'extra spicy',
    'mild',
    'no onion',
    'no garlic',
    'jain',
    'no nuts',
    'allergy',
    'birthday',
    'anniversary',
    'baby chair',
    'high chair',
    'window',
    'కారం తక్కువ',
    'పుట్టినరోజు',
    'कम तीखा',
    'ज्यादा तीखा',
    'बिना प्याज',
    'जैन',
    'जन्मदिन',
    'सालगिरह',
    'kam teekha',
    'janmdin',
  ];
  if (hints.some((h) => lower.includes(h) || text.includes(h))) {
    return text.trim();
  }
  return null;
}

function findMatchingDishes(
  text: string,
  menu: Dish[]
): Array<{ dish: Dish; quantity: number; isRemove: boolean }> {
  const lower = text.toLowerCase();
  const isRemove =
    /\b(remove|delete|cancel|drop|no more|take off|hatao|nahi chahiye)\b/.test(lower) ||
    text.includes('తీసివేయండి') ||
    text.includes('వద్దు') ||
    text.includes('हटाओ') ||
    text.includes('हटाएं') ||
    text.includes('हटा दें') ||
    text.includes('नहीं चाहिए');
  const results: Array<{ dish: Dish; quantity: number; isRemove: boolean }> = [];
  const matchedIds = new Set<string>();

  // Sort aliases longest first so "chicken biryani" beats "biryani"
  const candidates: Array<{ dish: Dish; alias: string }> = [];
  for (const dish of menu) {
    candidates.push({ dish, alias: dish.name.toLowerCase() });
    candidates.push({ dish, alias: dish.teluguName });
    if (dish.hindiName) {
      candidates.push({ dish, alias: dish.hindiName });
    }
    for (const alias of dish.aliases) {
      candidates.push({ dish, alias: alias.toLowerCase() });
    }
  }
  candidates.sort((a, b) => b.alias.length - a.alias.length);

  for (const { dish, alias } of candidates) {
    if (matchedIds.has(dish.id)) continue;
    const idx = lower.indexOf(alias.toLowerCase());
    if (idx === -1 && !text.includes(alias)) continue;

    // Look slightly before the dish mention for a quantity
    const pos = idx !== -1 ? idx : text.indexOf(alias);
    const beforeSlice = text.slice(Math.max(0, pos - 24), pos).trim().toLowerCase();
    const afterSlice = text.slice(pos + alias.length, pos + alias.length + 12).trim().toLowerCase();

    let qty = 1;
    const beforeDigit = beforeSlice.match(/(\d+)\s*(?:x|×|plates?|orders?|nos?|प्लेट)?\s*$/);
    const afterDigit = afterSlice.match(/^(?:x|×|\*)\s*(\d+)/);

    if (beforeDigit) {
      qty = Math.min(10, Math.max(1, parseInt(beforeDigit[1], 10)));
    } else if (afterDigit) {
      qty = Math.min(10, Math.max(1, parseInt(afterDigit[1], 10)));
    } else {
      const tokens = beforeSlice.split(/\s+/).filter(Boolean);
      const lastToken = tokens[tokens.length - 1];
      if (lastToken && NUMBER_WORDS[lastToken]) {
        qty = NUMBER_WORDS[lastToken];
      }
    }

    matchedIds.add(dish.id);
    results.push({ dish, quantity: qty, isRemove });
  }

  return results;
}

function toSelectedDish(dish: Dish, quantity: number): SelectedDishItem {
  return {
    dishId: dish.id,
    name: dish.name,
    teluguName: dish.teluguName,
    hindiName: dish.hindiName,
    price: dish.price,
    quantity,
    prepTimeMinutes: dish.prepTimeMinutes,
    miseEnPlaceMinutes: dish.miseEnPlaceMinutes,
    finalCookMinutes: dish.finalCookMinutes,
    station: dish.station,
    isVeg: dish.isVeg,
    miseEnPlaceNote: dish.miseEnPlaceNote,
    finalCookNote: dish.finalCookNote,
    prepStatus: 'queued',
  };
}

export function processVoiceUtterance(
  rawInput: string,
  draft: VoiceBookingDraft,
  restaurant: Restaurant,
  language: LanguageCode
): VoiceAgentTurnResult {
  const text = rawInput.trim();
  const lower = text.toLowerCase();
  const nextDraft: VoiceBookingDraft = {
    ...draft,
    selectedDishes: [...draft.selectedDishes],
  };

  const isTe = language === 'te-IN';
  const isHi = language === 'hi-IN';
  const restLabel = getLocalizedRestaurantName(restaurant, language);

  // 1. Check if the customer is asking a MENU QUESTION (popular, price, prep time, availability)
  const askingPopular =
    /\b(popular|signature|best|recommend|special|famous|menu|mashhoor|khas)\b/.test(lower) ||
    text.includes('స్పెషల్') ||
    text.includes('ప్రసిద్ధ') ||
    text.includes('మెనూ') ||
    text.includes('स्पेशल') ||
    text.includes('मशहूर') ||
    text.includes('प्रसिद्ध') ||
    text.includes('खास') ||
    text.includes('मेनू') ||
    text.includes('मेन्यू');

  const askingPrice =
    /\b(price|cost|how much|rate|rupees|keemat|daam|kitne ka)\b/.test(lower) ||
    text.includes('ధర') ||
    text.includes('ఎంత') ||
    text.includes('कीमत') ||
    text.includes('दाम') ||
    text.includes('कितने') ||
    text.includes('कितना');

  const askingPrepTime =
    /\b(how long|prep time|preparation time|minutes|take to prepare|time to cook|kitna samay|kitni der)\b/.test(
      lower
    ) ||
    text.includes('ఎంత సమయం') ||
    text.includes('టైం') ||
    text.includes('कितना समय') ||
    text.includes('कितनी देर') ||
    text.includes('तैयारी में') ||
    text.includes('कितने मिनट');

  const askingAvailability =
    /\b(available|availability|do you have|is there|in stock|sold out|uplabdh|mil jayega)\b/.test(
      lower
    ) ||
    text.includes('అందుబాటులో') ||
    text.includes('ఉందా') ||
    text.includes('उपलब्ध') ||
    text.includes('मिलेगा') ||
    text.includes('मिल जाएगा') ||
    text.includes('है क्या');

  const matchedDishes = findMatchingDishes(text, restaurant.menu);

  if (askingPopular && matchedDishes.length === 0) {
    const signatures = restaurant.menu.filter((d) => d.isSignature && d.available).slice(0, 3);
    const listText = signatures
      .map((d) => `${getLocalizedDishName(d, language)} (₹${d.price}, ${d.prepTimeMinutes} min)`)
      .join(', ');
    return {
      reply: isTe
        ? `${restaurant.teluguName} లో మా ప్రసిద్ధ వంటకాలు: ${listText}. వీటిలో ఏవైనా ముందుగా ఎంచుకోవాలనుకుంటున్నారా?`
        : isHi
          ? `${restLabel} की हमारी मशहूर डिश हैं: ${listText}। क्या आप इनमें से कोई डिश पहले से ऑर्डर में जोड़ना चाहेंगे?`
          : `Our signature dishes at ${restaurant.name} are ${listText}. Would you like me to add any of these to your advance selection?`,
      updatedDraft: nextDraft,
      actionSummary: 'Answered popular dishes inquiry',
    };
  }

  if (askingPrice && matchedDishes.length > 0) {
    const answer = matchedDishes
      .map(({ dish }) =>
        isTe
          ? `${dish.teluguName} ధర ₹${dish.price}`
          : isHi
            ? `${getLocalizedDishName(dish, language)} की कीमत ₹${dish.price} है`
            : `${dish.name} is ₹${dish.price}`
      )
      .join(', ');
    return {
      reply: isTe
        ? `${answer}. దీనిని మీ అడ్వాన్స్ ఆర్డర్‌లో చేర్చమంటారా?`
        : isHi
          ? `${answer}। क्या मैं इसे आपके एडवांस ऑर्डर में जोड़ दूँ?`
          : `${answer}. Would you like to add ${matchedDishes.length > 1 ? 'them' : 'it'} to your advance order?`,
      updatedDraft: nextDraft,
      actionSummary: 'Provided dish pricing',
    };
  }

  if (askingPrepTime) {
    if (matchedDishes.length > 0) {
      const answer = matchedDishes
        .map(({ dish }) =>
          isTe
            ? `${dish.teluguName} తయారీకి మొత్తం ${dish.prepTimeMinutes} నిమిషాలు పడుతుంది (${dish.miseEnPlaceMinutes} నిమిషాల ముందు తయారీ + ${dish.finalCookMinutes} నిమిషాల తుది వంట)`
            : isHi
              ? `${getLocalizedDishName(dish, language)} की तैयारी में कुल ${dish.prepTimeMinutes} मिनट लगते हैं (${dish.miseEnPlaceMinutes} मिनट पहले की तैयारी + ${dish.finalCookMinutes} मिनट अंतिम कुकिंग)`
              : `${dish.name} takes about ${dish.prepTimeMinutes} minutes total (${dish.miseEnPlaceMinutes} min advance ingredient prep + ${dish.finalCookMinutes} min final cooking)`
        )
        .join('. ');
      return {
        reply: isTe
          ? `${answer}. మీరు వస్తున్నానని నిర్ధారించిన తర్వాతే తుది వంట మొదలుపెడతాము.`
          : isHi
            ? `${answer}। हमारी किचन पहले सामग्री तैयार रखती है और आपके रास्ते में होने की पुष्टि के बाद ही अंतिम कुकिंग शुरू करती है।`
            : `${answer}. Our kitchen stages ingredients early and starts final cooking once you confirm you're on your way.`,
        updatedDraft: nextDraft,
        actionSummary: 'Explained dish prep time',
      };
    }
    const plan = calculateKitchenPrepPlan(nextDraft.selectedDishes);
    return {
      reply:
        nextDraft.selectedDishes.length > 0
          ? isTe
            ? `మీరు ఎంచుకున్న వంటకాలకు మొత్తం ${plan.concurrentTotalMinutes} నిమిషాలు పడుతుంది (${plan.miseEnPlaceMinutes} నిమిషాల ముందు తయారీ + ${plan.finalCookMinutes} నిమిషాల తుది వంట).`
            : isHi
              ? `आपकी चुनी हुई डिश की तैयारी में कुल ${plan.concurrentTotalMinutes} मिनट लगेंगे (${plan.miseEnPlaceMinutes} मिनट पहले की तैयारी + ${plan.finalCookMinutes} मिनट अंतिम कुकिंग)।`
              : `Your selected dishes will take ${plan.concurrentTotalMinutes} minutes total (${plan.miseEnPlaceMinutes} min advance prep + ${plan.finalCookMinutes} min final cooking after you confirm arrival).`
          : isTe
            ? `చాలా వంటకాలకు 12 నుండి 25 నిమిషాలు పడుతుంది. ఏ వంటకం గురించి తెలుసుకోవాలనుకుంటున్నారు?`
            : isHi
              ? `अधिकांश डिश तैयार होने में 12 से 25 मिनट लगते हैं। आप किस डिश के बारे में जानना चाहते हैं?`
              : `Most dishes take between 12 and 25 minutes. Which dish would you like to ask about?`,
      updatedDraft: nextDraft,
      actionSummary: 'Provided kitchen prep time estimate',
    };
  }

  if (askingAvailability && matchedDishes.length > 0) {
    const parts = matchedDishes.map(({ dish }) => {
      if (dish.available) {
        return isTe
          ? `${dish.teluguName} అందుబాటులో ఉంది (₹${dish.price})`
          : isHi
            ? `हाँ, ${getLocalizedDishName(dish, language)} आज ₹${dish.price} में उपलब्ध है`
            : `Yes, ${dish.name} is available today at ₹${dish.price}`;
      }
      const alt = restaurant.menu.find((d) => d.available && d.category === dish.category) ?? restaurant.menu[0];
      return isTe
        ? `క్షమించండి, ${dish.teluguName} ఈరోజు అందుబాటులో లేదు. బదులుగా ${alt.teluguName} ప్రయత్నించవచ్చు`
        : isHi
          ? `माफ़ कीजिए, ${getLocalizedDishName(dish, language)} आज उपलब्ध नहीं है। क्या आप इसकी जगह ${getLocalizedDishName(alt, language)} लेना चाहेंगे?`
          : `Sorry, ${dish.name} is sold out today. Would you like ${alt.name} instead?`;
    });
    return {
      reply: parts.join('. '),
      updatedDraft: nextDraft,
      actionSummary: 'Checked dish availability',
    };
  }

  // 2. Extract booking details from the utterance
  const actions: string[] = [];

  const extractedGuests = extractPartySize(text);
  if (extractedGuests) {
    const changed = nextDraft.partySize !== null && nextDraft.partySize !== extractedGuests;
    nextDraft.partySize = extractedGuests;
    actions.push(changed ? `Updated guests to ${extractedGuests}` : `Party size: ${extractedGuests}`);
  }

  const extractedDate = extractDate(text);
  if (extractedDate) {
    nextDraft.date = extractedDate;
    actions.push(`Date: ${extractedDate}`);
  }

  const extractedTime = extractTime(text);
  if (extractedTime) {
    const changed = nextDraft.arrivalTime !== null && nextDraft.arrivalTime !== extractedTime;
    nextDraft.arrivalTime = extractedTime;
    if (!nextDraft.date) nextDraft.date = 'Today';
    actions.push(changed ? `Updated time to ${extractedTime}` : `Arrival: ${extractedTime}`);
  }

  const extractedSeating = extractSeating(text);
  if (extractedSeating) {
    nextDraft.seatingPreference = extractedSeating;
    actions.push(`Seating: ${extractedSeating}`);
  }

  const extractedName = extractCustomerName(text);
  if (extractedName) {
    nextDraft.customerName = extractedName;
    actions.push(`Guest: ${extractedName}`);
  }

  const extractedRequest = extractSpecialRequest(text);
  if (extractedRequest && matchedDishes.length === 0) {
    nextDraft.specialRequests = nextDraft.specialRequests
      ? `${nextDraft.specialRequests}; ${extractedRequest}`
      : extractedRequest;
    actions.push('Added special request');
  }

  // Handle dish additions or removals
  const unavailableMentioned: string[] = [];
  if (matchedDishes.length > 0) {
    for (const { dish, quantity, isRemove } of matchedDishes) {
      if (isRemove) {
        const beforeLen = nextDraft.selectedDishes.length;
        nextDraft.selectedDishes = nextDraft.selectedDishes.filter((d) => d.dishId !== dish.id);
        if (nextDraft.selectedDishes.length < beforeLen) {
          actions.push(`Removed ${dish.name}`);
        }
      } else if (!dish.available) {
        unavailableMentioned.push(getLocalizedDishName(dish, language));
      } else {
        const existingIdx = nextDraft.selectedDishes.findIndex((d) => d.dishId === dish.id);
        if (existingIdx >= 0) {
          nextDraft.selectedDishes[existingIdx] = {
            ...nextDraft.selectedDishes[existingIdx],
            quantity: nextDraft.selectedDishes[existingIdx].quantity + quantity,
          };
        } else {
          nextDraft.selectedDishes.push(toSelectedDish(dish, quantity));
        }
        actions.push(`Added ${quantity}× ${dish.name}`);
      }
    }
  }

  // 3. Check confirmation / negation intents
  const isConfirmIntent =
    /\b(yes|yeah|yep|sure|confirm|book it|go ahead|lock it|looks good|finalize|proceed|done|haan|ha|confirm karo|book karo)\b/.test(
      lower
    ) ||
    text.includes('అవును') ||
    text.includes('నిర్ధారించండి') ||
    text.includes('బుక్ చేయండి') ||
    lower.includes('avunu') ||
    lower.includes('confirm cheyandi') ||
    text.includes('हाँ') ||
    text.includes('हां') ||
    text.includes('कन्फर्म') ||
    text.includes('पुष्टि') ||
    text.includes('बुक करें') ||
    text.includes('बुक कर दो') ||
    text.includes('ठीक है');

  const isDoneAddingDishes =
    /\b(no|nope|nothing else|that's all|that is all|no thanks|skip|done|nahi|bas|aur kuch nahi)\b/.test(
      lower
    ) ||
    text.includes('వద్దు') ||
    text.includes('ఇంకేమీ వద్దు') ||
    text.includes('చాలు') ||
    lower.includes('vaddu') ||
    lower.includes('chalu') ||
    text.includes('नहीं') ||
    text.includes('बस इतना ही') ||
    text.includes('और कुछ नहीं') ||
    text.includes('काफी है');

  const hiDateLabel = nextDraft.date === 'Tomorrow' ? 'कल' : nextDraft.date ?? 'आज';

  // If user is at confirm step and says confirm
  if (
    nextDraft.partySize &&
    nextDraft.arrivalTime &&
    (nextDraft.step === 'confirm' ||
      /\b(confirm|book it|finalize|confirm karo|book karo)\b/.test(lower) ||
      text.includes('నిర్ధారించండి') ||
      text.includes('कन्फर्म') ||
      text.includes('पुष्टि')) &&
    isConfirmIntent &&
    actions.length === 0
  ) {
    nextDraft.step = 'completed';
    const plan = calculateKitchenPrepPlan(nextDraft.selectedDishes, {
      arrivalTime: nextDraft.arrivalTime,
    });
    return {
      reply: isTe
        ? `అద్భుతం! ${restaurant.teluguName} లో ${nextDraft.partySize} మందికి ${nextDraft.date ?? 'ఈరోజు'} ${nextDraft.arrivalTime} కు మీ టేబుల్ రిజర్వేషన్ నిర్ధారించబడింది. వంటశాలకు మీ అడ్వాన్స్ వంటకాల జాబితా పంపబడింది (${plan.concurrentTotalMinutes} నిమిషాల అంచనా తయారీ). మీరు బయలుదేరే ముందు 30 నిమిషాల రిమైండర్ పంపుతాము.`
        : isHi
          ? `बढ़िया! ${restLabel} में ${hiDateLabel} ${nextDraft.arrivalTime} पर ${nextDraft.partySize} लोगों के लिए आपकी टेबल बुकिंग कन्फर्म हो गई है। हमने आपकी एडवांस डिश किचन को भेज दी हैं (अनुमानित तैयारी ${plan.concurrentTotalMinutes} मिनट)। आपके निकलने से 30 मिनट पहले हम आपको रिमाइंडर भेजेंगे।`
          : `Your table for ${nextDraft.partySize} at ${restaurant.name} for ${nextDraft.date ?? 'Today'} at ${nextDraft.arrivalTime} is confirmed! We have shared your advance dish selection with the kitchen (estimated ${plan.concurrentTotalMinutes} min concurrent prep). We will remind you 30 minutes before arrival so the kitchen cooks right on time.`,
      updatedDraft: nextDraft,
      actionSummary: 'Reservation confirmed & sent to kitchen',
      shouldFinalizeBooking: true,
    };
  }

  // 4. Determine next conversational prompt based on missing slots
  if (!nextDraft.partySize) {
    nextDraft.step = 'party_size';
    return {
      reply: isTe
        ? `తప్పకుండా! ఎంత మంది అతిథులకు టేబుల్ బుక్ చేయాలి?`
        : isHi
          ? `ज़रूर! आप कितने लोगों के लिए टेबल बुक करना चाहते हैं?`
          : `Sure! How many people will be dining with you?`,
      updatedDraft: nextDraft,
      actionSummary: actions.join(' · ') || undefined,
    };
  }

  if (!nextDraft.arrivalTime) {
    nextDraft.step = 'date_time';
    return {
      reply: isTe
        ? `${nextDraft.partySize} మందికి టేబుల్ సిద్ధం చేస్తాము. మీరు ఏ తేదీ మరియు ఏ సమయానికి రావాలనుకుంటున్నారు?`
        : isHi
          ? `ठीक है, ${nextDraft.partySize} लोगों के लिए टेबल। आप किस दिन और कितने बजे आना चाहेंगे?`
          : `Got it, a table for ${nextDraft.partySize}. What date and time would you like to visit?`,
      updatedDraft: nextDraft,
      actionSummary: actions.join(' · ') || undefined,
    };
  }

  // If unavailable dishes were requested
  if (unavailableMentioned.length > 0 && actions.length === 0) {
    const sig = restaurant.menu.find((d) => d.available && d.isSignature) ?? restaurant.menu[0];
    return {
      reply: isTe
        ? `క్షమించండి, ${unavailableMentioned.join(', ')} ఈరోజు అందుబాటులో లేదు. బదులుగా మా స్పెషల్ ${sig.teluguName} చేర్చమంటారా?`
        : isHi
          ? `माफ़ कीजिए, ${unavailableMentioned.join(', ')} आज उपलब्ध नहीं है। क्या आप इसकी जगह हमारी मशहूर ${getLocalizedDishName(sig, language)} जोड़ना चाहेंगे?`
          : `Sorry, ${unavailableMentioned.join(', ')} is currently unavailable today. Would you like our popular ${sig.name} instead?`,
      updatedDraft: nextDraft,
    };
  }

  // If dishes were just added or removed
  if (matchedDishes.length > 0) {
    nextDraft.step = 'dishes';
    const plan = calculateKitchenPrepPlan(nextDraft.selectedDishes, {
      arrivalTime: nextDraft.arrivalTime,
    });
    const dishSummary = nextDraft.selectedDishes
      .map((d) => `${d.quantity} ${getLocalizedDishName(d, language)}`)
      .join(', ');

    if (nextDraft.selectedDishes.length === 0) {
      return {
        reply: isTe
          ? `ఆ వంటకాన్ని తొలగించాను. ఇంకేమైనా అడ్వాన్స్ వంటకాలు చేర్చాలనుకుంటున్నారా, లేక బుకింగ్ నిర్ధారించాలా?`
          : isHi
            ? `मैंने वह डिश हटा दी है। क्या आप कोई और एडवांस डिश जोड़ना चाहेंगे, या बुकिंग कन्फर्म करें?`
            : `Removed that item. Would you like to add any other dishes in advance, or proceed to confirm your table?`,
        updatedDraft: nextDraft,
        actionSummary: actions.join(' · '),
      };
    }

    return {
      reply: isTe
        ? `సరే! మీ అడ్వాన్స్ ఆర్డర్‌లో ${dishSummary} చేర్చాను (మొత్తం ₹${plan.totalPrice}, అంచనా తయారీ ${plan.concurrentTotalMinutes} నిమిషాలు). ఇంకేమైనా వంటకాలు జోడించాలా?`
        : isHi
          ? `जी बिल्कुल! मैंने आपके एडवांस ऑर्डर में ${dishSummary} जोड़ दिया है (कुल ₹${plan.totalPrice}, अनुमानित तैयारी ${plan.concurrentTotalMinutes} मिनट)। क्या आप कुछ और जोड़ना चाहेंगे, या बुकिंग कन्फर्म करें?`
          : `Got it! I've updated your advance selection with ${dishSummary} (₹${plan.totalPrice}, estimated ${plan.concurrentTotalMinutes} min kitchen prep). Would you like to add anything else, or shall we confirm your booking?`,
      updatedDraft: nextDraft,
      actionSummary: actions.join(' · '),
    };
  }

  // If they haven't been asked about dishes yet and haven't said "no/skip"
  if (nextDraft.selectedDishes.length === 0 && !isDoneAddingDishes && nextDraft.step !== 'confirm') {
    nextDraft.step = 'dishes';
    const topTwo = restaurant.menu
      .filter((d) => d.available && d.isSignature)
      .slice(0, 2)
      .map((d) => getLocalizedDishName(d, language))
      .join(isTe ? ' లేదా ' : isHi ? ' या ' : ' or ');

    return {
      reply: isTe
        ? `${nextDraft.date ?? 'ఈరోజు'} ${nextDraft.arrivalTime} కు ${nextDraft.partySize} మందికి టేబుల్ అందుబాటులో ఉంది. మీ రాక కోసం కిచెన్ ముందుగా సిద్ధం చేయడానికి కొన్ని వంటకాలు (${topTwo} వంటివి) ముందుగా ఎంచుకోవాలనుకుంటున్నారా?`
        : isHi
          ? `${hiDateLabel} ${nextDraft.arrivalTime} के लिए ${nextDraft.partySize} लोगों की टेबल उपलब्ध है। क्या आप पहले से कुछ डिश चुनना चाहेंगे — जैसे ${topTwo} — ताकि किचन समय पर तैयारी कर सके?`
          : `We have a table for ${nextDraft.partySize} on ${nextDraft.date ?? 'Today'} at ${nextDraft.arrivalTime}. Would you like to choose some dishes in advance — like ${topTwo} — so the kitchen can plan ingredients for your visit?`,
      updatedDraft: nextDraft,
      actionSummary: actions.join(' · ') || undefined,
    };
  }

  // Move to final confirmation summary
  nextDraft.step = 'confirm';
  const plan = calculateKitchenPrepPlan(nextDraft.selectedDishes, {
    arrivalTime: nextDraft.arrivalTime,
  });
  const dishLine =
    nextDraft.selectedDishes.length > 0
      ? isTe
        ? `అడ్వాన్స్ వంటకాలు: ${nextDraft.selectedDishes.map((d) => `${d.quantity} ${d.teluguName}`).join(', ')} (₹${plan.totalPrice}).`
        : isHi
          ? `एडवांस डिश: ${nextDraft.selectedDishes.map((d) => `${d.quantity} ${getLocalizedDishName(d, language)}`).join(', ')} (₹${plan.totalPrice}, ~${plan.concurrentTotalMinutes} मिनट तैयारी)।`
          : `Advance dishes: ${nextDraft.selectedDishes.map((d) => `${d.quantity}× ${d.name}`).join(', ')} (₹${plan.totalPrice}, ~${plan.concurrentTotalMinutes} min prep).`
      : isTe
        ? 'అడ్వాన్స్ వంటకాలు లేవు.'
        : isHi
          ? 'कोई एडवांस डिश नहीं चुनी गई है।'
          : 'No advance dishes selected.';

  return {
    reply: isTe
      ? `మీ టేబుల్ రిజర్వేషన్ నిర్ధారణకు సిద్ధంగా ఉంది: ${restaurant.teluguName}, ${nextDraft.partySize} మంది, ${nextDraft.date ?? 'ఈరోజు'} ${nextDraft.arrivalTime}. ${dishLine} మీ బుకింగ్‌ను నిర్ధారించమంటారా?`
      : isHi
        ? `आपकी टेबल बुकिंग कन्फर्म करने के लिए तैयार है: ${restLabel}, ${nextDraft.partySize} लोग, ${hiDateLabel} ${nextDraft.arrivalTime}। ${dishLine} क्या मैं बुकिंग कन्फर्म कर दूँ?`
        : `Your table reservation is ready for confirmation: ${restaurant.name} for ${nextDraft.partySize} guests on ${nextDraft.date ?? 'Today'} at ${nextDraft.arrivalTime}. ${dishLine} Would you like to confirm your booking?`,
    updatedDraft: nextDraft,
    actionSummary: actions.join(' · ') || 'Ready to confirm',
  };
}

export type ArrivalVoiceIntent = 'on_my_way' | 'running_late' | 'cancel' | 'unknown';

export function parseArrivalVoiceIntent(text: string): ArrivalVoiceIntent {
  const lower = text.toLowerCase();
  if (
    /\b(on my way|coming|leaving now|yes|confirm|headed|arriving|start cooking|aa raha|aa rahi|raste mein|nikal gaya|haan)\b/.test(
      lower
    ) ||
    text.includes('వస్తున్నాను') ||
    text.includes('బయలుదేరాను') ||
    text.includes('అవును') ||
    lower.includes('vastunnanu') ||
    text.includes('आ रहा') ||
    text.includes('आ रही') ||
    text.includes('रास्ते में') ||
    text.includes('निकल चुका') ||
    text.includes('निकल चुकी') ||
    text.includes('पहुंच रहा') ||
    text.includes('हाँ') ||
    text.includes('हां')
  ) {
    return 'on_my_way';
  }
  if (
    /\b(late|delay|traffic|15 min|20 min|stuck|deri)\b/.test(lower) ||
    text.includes('ఆలస్యం') ||
    text.includes('देरी') ||
    text.includes('लेट') ||
    text.includes('ट्रैफिक') ||
    lower.includes('late')
  ) {
    return 'running_late';
  }
  if (
    /\b(cancel|not coming|can't make it|cannot make it)\b/.test(lower) ||
    text.includes('రద్దు') ||
    text.includes('कैंसल') ||
    text.includes('रद्द') ||
    text.includes('नहीं आ') ||
    lower.includes('cancel')
  ) {
    return 'cancel';
  }
  return 'unknown';
}

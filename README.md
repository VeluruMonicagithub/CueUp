# CueUp — From Your Voice to the Kitchen.

**CueUp** is a mobile-first, voice-first restaurant booking and advance kitchen preparation coordination prototype built for the **Smart Business** track. It connects two synchronized experiences in a single application:

1. **Customer Mode** — Discover nearby Indian restaurants, reserve tables conversationally by voice in **English**, **Telugu (`తెలుగు`)**, or **Hindi (`हिन्दी`)**, pre-select dishes in advance, view confirmation receipts and booking history in **My Bookings**, and respond when the restaurant sends an arrival reminder.
2. **Restaurant Mode (Staff & Kitchen Dashboard)** — Receive incoming reservations and advance dish selections automatically, initiate arrival reminders when reservations approach, receive live **Customer Confirmed Arrival** alerts, and manage kitchen preparation statuses (**Not Started**, **Preparing**, **Ready**) synced back to the customer.

> **Zero API Keys Required:** CueUp runs out of the box using browser-native Web Speech APIs (`SpeechRecognition` & `SpeechSynthesis`), a deterministic multilingual NLU engine (English, Telugu & Hindi), and `localStorage` persistence.

---

## The Problem & Business Value

Dine-in restaurants frequently face long table and food wait times, manual phone booking overhead, no-shows, and premature cooking that wastes perishable ingredients.

**CueUp separates kitchen preparation into two coordinated phases:**
- **Phase 1 — Advance Preparation (Mise en Place):** As soon as a customer reserves a table and pre-selects dishes, the kitchen stages marinades, cuts vegetables, portions gravies, and prepares bases ahead of arrival.
- **Phase 2 — Arrival-Triggered Final Cooking:** Perishable cooking steps (tandoor roasting, dum finishing, naan baking, dosa crisping) are held until restaurant staff send an arrival reminder and the customer confirms *"Yes, I'm on my way"*—reducing guest wait times while preventing wasted food from late arrivals or cancellations.

---

## Core Prototype Features

- **Restaurant Discovery & Menus:** Simulated GPS lookup, manual Hyderabad neighborhood selection, search by restaurant or dish, availability filters (`Available`, `Limited Seats`, `Busy`), and 6 sample Indian restaurants with full menus and dish prep breakdowns.
- **Multilingual Voice-First Booking Agent (English, Telugu & Hindi):**
  - Browser Web Speech API microphone capture with animated waveform, SpeechSynthesis spoken responses, and hands-free auto-listening between follow-up questions.
  - Supports **English (`en-IN`)**, **Telugu (`te-IN` / `తెలుగు`)**, and **Hindi (`hi-IN` / `हिन्दी`)**, including romanized Telugu/Hinglish phrases and localized dish recognition.
  - Handles multi-turn or single-sentence booking, guest count/time updates, adding or removing dishes, seating preferences, and menu Q&A (prices, signature dishes, prep times, availability).
  - Text input fallback and one-tap suggested voice phrases when a microphone is unavailable.
  - Live **Booking Preview** while speaking, transitioning into a clean read-only **Confirmation Receipt** once confirmed.
- **Restaurant-Initiated Arrival Reminder & Customer Confirmation:**
  - Staff click **Send Arrival Reminder** on an upcoming reservation in the Restaurant Dashboard (`Reminder Sent` status with timestamp and duplicate-send guard).
  - The reminder card appears in the customer's **My Bookings** view with **Yes, I'm on my way** (primary), **Not yet**, and voice reply options.
  - Confirming updates shared state to **Customer Confirmed Arrival**, displays a confirmation message to the customer, removes duplicate confirmation buttons, and raises a live priority alert on the Restaurant Dashboard.
- **Kitchen Preparation Coordination (`src/utils/kitchenPlanner.ts`):**
  - Consistent two-phase preparation math (**Advance Prep + Final Cooking = Total Estimated Prep**) synchronized across booking previews, receipts, My Bookings, and Kitchen Dashboard.
  - Kitchen status controls (**Not Started**, **Preparing**, **Ready**) and per-dish status toggles that immediately update the customer's 5-stage progress tracker (**Booked → Reminder → On the Way → Preparing → Ready**).
- **My Bookings & Past Bookings:**
  - Compact active reservation list with structured booking details, arrival countdown, live progress tracker, booking cancellation/deletion, and a **Past Bookings** section with one-tap re-booking of favorite restaurants and dishes.
- **Reset Demo Data:**
  - Accessible confirmation modal (**Reset Demo Data?**) that safely clears only CueUp's demo bookings, reminders, arrival confirmations, kitchen progress, notifications, and counters to a clean empty demo state without touching restaurants, menus, ratings, or voice functionality.

---

## Architecture Overview

```text
├── src/
│   ├── context/AppStateContext.tsx     # Shared state, localStorage persistence & Reset Demo Data modal state
│   ├── data/
│   │   ├── restaurants.ts              # 6 sample Indian restaurants, menus, stations & multilingual aliases
│   │   └── initialReservations.ts      # Seed demo reservations
│   ├── hooks/useSpeech.ts              # Browser Web Speech API & SpeechSynthesis wrapper with auto-listen
│   ├── utils/
│   │   ├── kitchenPlanner.ts           # Consistent two-phase Advance Prep + Final Cooking calculator
│   │   └── voiceAgentEngine.ts         # Multilingual (English, Telugu & Hindi) booking & arrival NLU
│   └── components/
│       ├── TopNav.tsx                  # CueUp header with Customer | Restaurant mode switch & mobile nav
│       ├── DiscoverView.tsx            # Restaurant discovery, location search & availability filters
│       ├── RestaurantDetailView.tsx    # Restaurant menu, prep breakdown & advance dish selection
│       ├── VoiceBookingView.tsx        # Voice assistant, chat transcript, Booking Preview & Confirmation Receipt
│       ├── BookingsView.tsx            # Active bookings, restaurant-triggered reminders, tracker & Past Bookings
│       ├── KitchenDashboardView.tsx    # Restaurant Dashboard: KPIs, Send Arrival Reminder & Kitchen Status controls
│       └── ResetDemoModal.tsx          # Confirmation modal for safely resetting demo data
├── server.mjs                          # Lightweight Express static server bound to 0.0.0.0:3000
├── Dockerfile                          # Multi-stage Node 22 Alpine container build using npm ci
└── docker-compose.yml                  # Single-command launch (`cueup` service) exposing port 3000
```

---

## Running with Docker (Recommended)

Start the entire CueUp application with a single command (no `.env` file or API keys required):

```bash
docker compose up --build
```

Then open **`http://localhost:3000`** in your browser.

---

## Running Locally (Node.js 22+)

```bash
npm install
npm run dev
```

The development server binds to `0.0.0.0:3000` and is accessible at **`http://localhost:3000`**.

To build and run the production bundle locally (matching the Docker container):

```bash
npm run build
npm start
```

---

## Connected End-to-End Demo Walkthrough

1. Open **Customer** mode (`Discover`) and click **Start Voice Booking** (or **Voice Book** on any restaurant).
2. Tap the microphone (or click a suggested phrase) in **English**, **తెలుగు**, or **हिन्दी** to reserve a table and pre-select dishes (for example, 4 guests today at 8:00 PM with *2 Paneer Tikka* and *1 Chicken Biryani*).
3. Confirm the booking to see the clean **Confirmation Receipt**, then click **View My Bookings**.
4. Switch to **Restaurant** mode in the top header—the new reservation appears automatically in the **Staff & Kitchen Dashboard**.
5. Click **Send Arrival Reminder** on the reservation. The ticket updates to **Reminder Sent**.
6. Switch back to **Customer** mode → **My Bookings**. The arrival reminder card now appears—click **Yes, I'm on my way** (or reply by voice).
7. Switch to **Restaurant** mode to see the live **Customer Confirmed Arrival** alert and highlighted priority ticket.
8. Update the ticket's kitchen status from **Not Started** → **Preparing** → **Ready**, then view **My Bookings** in Customer mode to see the live progress tracker and dish statuses update automatically.
9. Before starting a fresh demo, click **Reset Demo Data** and confirm in the modal to clear all demo bookings, reminders, arrival confirmations, kitchen statuses, and alerts while keeping all restaurants and menus intact.

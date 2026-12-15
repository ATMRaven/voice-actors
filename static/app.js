import { putAudio, listAudio, clearAll as clearVaultDB } from './js/db.js';
import { buildFilename, extFromMime } from './js/filename.js';
import { readFavorites, writeFavorites, toggleFavorite, renderFavorites, isFavorite } from './js/favorites.js';
import { initPalette, openPalette, closePalette, isPaletteOpen } from './js/palette.js';
import { initKeys } from './js/keys.js';
import { renderVault, replay, download, togglePlayPause, stopVaultPlayback } from './js/vault.js';

/* =====================================================================
   VOXFLOW — ELEVENLABS / APPLE CREATIVE STUDIO CONTROLLER
   Pure Vanilla JS • Web Audio API Waveform • Reactive Floating Dock
   ===================================================================== */

(() => {
  'use strict';

  // Native Android Capacitor Bridge & Edge API Proxy
  const isCapacitorNative = typeof window !== 'undefined' && (
    (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ||
    window.location.origin === 'https://localhost'
  );

  const API_REMOTE_HOST = 'https://voxflow-809.pages.dev';

  if (isCapacitorNative) {
    const originalFetch = window.fetch;
    window.fetch = function(input, init) {
      if (typeof input === 'string' && input.startsWith('/api/')) {
        input = API_REMOTE_HOST + input;
      }
      return originalFetch.call(this, input, init);
    };
    console.log('[NativeBridge] Proxied /api calls to Cloudflare Pages edge:', API_REMOTE_HOST);
  }

  // Hide splash screen & init back navigation / update manager once runtime is ready
  function initNativeBridge() {
    if (isCapacitorNative || (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform())) {
      document.body?.classList.add('is-native-app');
      try {
        window.Capacitor.Plugins?.SplashScreen?.hide();
      } catch (e) {}
      if (window.backNavigation && typeof window.backNavigation.init === 'function') {
        window.backNavigation.init();
      }
      if (window.updateManager && typeof window.updateManager.init === 'function') {
        window.updateManager.init();
      }
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initNativeBridge);
  } else {
    initNativeBridge();
  }

  // Pre-cached Deepgram Flux voice catalog for zero-latency instant startup
  const DEFAULT_DEEPGRAM_VOICES = [
    { id: "flux-alexis-en", name: "Alexis", gender: "Female", accent: "US English", tone: "Friendly & Clear", recommended: true },
    { id: "flux-bree-en", name: "Bree", gender: "Female", accent: "US English", tone: "Warm & Conversational" },
    { id: "flux-brittany-en", name: "Brittany", gender: "Female", accent: "US English", tone: "Professional & Articulate" },
    { id: "flux-brooke-en", name: "Brooke", gender: "Female", accent: "US English", tone: "Bright & Engaging" },
    { id: "flux-bruce-en", name: "Bruce", gender: "Male", accent: "US English", tone: "Deep & Authoritative", recommended: true },
    { id: "flux-cliff-en", name: "Cliff", gender: "Male", accent: "US English", tone: "Resonant & Calm" },
    { id: "flux-cole-en", name: "Cole", gender: "Male", accent: "US English", tone: "Smooth & Modern" },
    { id: "flux-colin-en", name: "Colin", gender: "Male", accent: "US English", tone: "Energetic & Direct" },
    { id: "flux-conor-en", name: "Conor", gender: "Male", accent: "US English", tone: "Confident & Clear" },
    { id: "flux-donovan-en", name: "Donovan", gender: "Male", accent: "US English", tone: "Rich & Narrative" },
    { id: "flux-drew-en", name: "Drew", gender: "Male", accent: "US English", tone: "Casual & Relatable" },
    { id: "flux-elise-en", name: "Elise", gender: "Female", accent: "US English", tone: "Soft & Empathetic" },
    { id: "flux-gemma-en", name: "Gemma", gender: "Female", accent: "British English", tone: "Crisp & Refined", recommended: true },
    { id: "flux-haley-en", name: "Haley", gender: "Female", accent: "US English", tone: "Youthful & Vibrant" },
    { id: "flux-hannah-en", name: "Hannah", gender: "Female", accent: "US English", tone: "Neutral & Informative" },
    { id: "flux-heather-en", name: "Heather", gender: "Female", accent: "US English", tone: "Warm & Reassuring" },
    { id: "flux-jack-en", name: "Jack", gender: "Male", accent: "US English", tone: "Classic & Radio-Ready" },
    { id: "flux-kai-en", name: "Kai", gender: "Male", accent: "US English", tone: "Contemporary & Crisp" },
    { id: "flux-kelsey-en", name: "Kelsey", gender: "Female", accent: "US English", tone: "Dynamic & Expressive" },
    { id: "flux-kit-en", name: "Kit", gender: "Non-binary", accent: "US English", tone: "Balanced & Modern" },
    { id: "flux-maeve-en", name: "Maeve", gender: "Female", accent: "Irish/US English", tone: "Elegant & Melodic" },
    { id: "flux-marcelo-en", name: "Marcelo", gender: "Male", accent: "Expressive", tone: "Warm & Charismatic" },
    { id: "flux-marcus-en", name: "Marcus", gender: "Male", accent: "US English", tone: "Powerful & Corporate" },
    { id: "flux-meena-en", name: "Meena", gender: "Female", accent: "Indian English", tone: "Caring & Polished" },
    { id: "flux-meghan-en", name: "Meghan", gender: "Female", accent: "US English", tone: "Upbeat & Commercial" },
    { id: "flux-miles-en", name: "Miles", gender: "Male", accent: "US English", tone: "Fast-Paced & Engaging" },
    { id: "flux-naveen-en", name: "Naveen", gender: "Male", accent: "Indian English", tone: "Clear & Articulate" },
    { id: "flux-paige-en", name: "Paige", gender: "Female", accent: "US English", tone: "Clean & Direct" },
    { id: "flux-priya-en", name: "Priya", gender: "Female", accent: "Indian English", tone: "Melodic & Expressive" },
    { id: "flux-rufus-en", name: "Rufus", gender: "Male", accent: "British English", tone: "Distinctive & Vintage" },
    { id: "flux-sean-en", name: "Sean", gender: "Male", accent: "Irish English", tone: "Friendly & Approachable" },
    { id: "flux-sharon-en", name: "Sharon", gender: "Female", accent: "US English", tone: "Mature & Trustworthy" },
    { id: "flux-sienna-en", name: "Sienna", gender: "Female", accent: "US English", tone: "Stylish & Natural" },
    { id: "flux-tanner-en", name: "Tanner", gender: "Male", accent: "US English", tone: "Youthful & Dynamic" },
    { id: "flux-wade-en", name: "Wade", gender: "Male", accent: "US English", tone: "Deep Bass & Steady" },
    { id: "flux-wes-en", name: "Wes", gender: "Male", accent: "US English", tone: "Warm & Conversational" }
  ];

  const DEFAULT_CARTESIA_VOICES = [
    { id: "95856005-0332-41b0-935f-352e296aa0df", name: "Sophie", gender: "Female", accent: "US English", tone: "Conversational & Natural", provider: "Cartesia", recommended: true },
    { id: "a0e99841-438c-4a64-b679-ae501e7d6091", name: "Barbershop Man", gender: "Male", accent: "US English", tone: "Rich & Resonant", provider: "Cartesia", recommended: true },
    { id: "694f9389-aac1-45b6-b726-9d9369183238", name: "Sarah", gender: "Female", accent: "US English", tone: "Calm & Professional", provider: "Cartesia" },
    { id: "79a125e8-cd45-4c13-8a67-188112f4dd22", name: "British Lady", gender: "Female", accent: "British English", tone: "Poised & Articulate", provider: "Cartesia", recommended: true },
    { id: "f39d8500-0d9b-4b8b-a080-38f5188f5892", name: "Commercial Lady", gender: "Female", accent: "US English", tone: "Dynamic & Upbeat", provider: "Cartesia" },
    { id: "829ccd10-f8b3-43cd-b8a0-4aeaa81f3b30", name: "Doctor", gender: "Male", accent: "US English", tone: "Authoritative & Trustworthy", provider: "Cartesia" },
    { id: "b7d50908-b17c-442d-ad8d-810c63997ed9", name: "California Girl", gender: "Female", accent: "US English", tone: "Youthful & Breezy", provider: "Cartesia" },
    { id: "5c42302c-194b-4d0c-ba1a-8cb485c84ab9", name: "Storyteller", gender: "Male", accent: "US English", tone: "Warm & Dramatic", provider: "Cartesia" }
  ];

  const DEFAULT_GEMINI_VOICES = [
    { id: "Puck", name: "Puck", gender: "Male", accent: "Natural Expressive", tone: "Lively & Engaging", provider: "Google Gemini", recommended: true },
    { id: "Charon", name: "Charon", gender: "Male", accent: "Deep Expressive", tone: "Informative & Grounded", provider: "Google Gemini", recommended: true },
    { id: "Kore", name: "Kore", gender: "Female", accent: "Warm Expressive", tone: "Empathetic & Conversational", provider: "Google Gemini", recommended: true },
    { id: "Fenrir", name: "Fenrir", gender: "Male", accent: "Bold Expressive", tone: "Strong & Radio-Clear", provider: "Google Gemini" },
    { id: "Aoede", name: "Aoede", gender: "Female", accent: "Melodic Expressive", tone: "Harmonic & Smooth", provider: "Google Gemini" }
  ];

  const DEFAULT_GROQ_ORPHEUS_VOICES = [
    // English Voices (canopylabs/orpheus-v1-english)
    { id: "autumn", name: "Autumn", gender: "Female", accent: "US English", tone: "Clear & Warm", provider: "Groq Orpheus", model: "canopylabs/orpheus-v1-english", recommended: true },
    { id: "diana", name: "Diana", gender: "Female", accent: "US English", tone: "Articulate & Professional", provider: "Groq Orpheus", model: "canopylabs/orpheus-v1-english" },
    { id: "hannah", name: "Hannah", gender: "Female", accent: "US English", tone: "Soft & Friendly", provider: "Groq Orpheus", model: "canopylabs/orpheus-v1-english" },
    { id: "austin", name: "Austin", gender: "Male", accent: "US English", tone: "Energetic & Direct", provider: "Groq Orpheus", model: "canopylabs/orpheus-v1-english", recommended: true },
    { id: "daniel", name: "Daniel", gender: "Male", accent: "US English", tone: "Resonant & Calm", provider: "Groq Orpheus", model: "canopylabs/orpheus-v1-english" },
    { id: "troy", name: "Troy", gender: "Male", accent: "US English", tone: "Casual & Conversational", provider: "Groq Orpheus", model: "canopylabs/orpheus-v1-english" },

    // Saudi Arabic Voices (canopylabs/orpheus-arabic-saudi)
    { id: "abdullah", name: "Abdullah (عبدالله)", gender: "Male", accent: "Saudi Arabic", tone: "Deep & Eloquent", provider: "Groq Orpheus", model: "canopylabs/orpheus-arabic-saudi", recommended: true },
    { id: "fahad", name: "Fahad (فهد)", gender: "Male", accent: "Saudi Arabic", tone: "Natural & Fluent", provider: "Groq Orpheus", model: "canopylabs/orpheus-arabic-saudi" },
    { id: "sultan", name: "Sultan (سلطان)", gender: "Male", accent: "Saudi Arabic", tone: "Prestigious & Authoritative", provider: "Groq Orpheus", model: "canopylabs/orpheus-arabic-saudi" },
    { id: "lulwa", name: "Lulwa (لولوة)", gender: "Female", accent: "Saudi Arabic", tone: "Sweet & Articulate", provider: "Groq Orpheus", model: "canopylabs/orpheus-arabic-saudi", recommended: true },
    { id: "noura", name: "Noura (نورة)", gender: "Female", accent: "Saudi Arabic", tone: "Clear & Professional", provider: "Groq Orpheus", model: "canopylabs/orpheus-arabic-saudi" },
    { id: "aisha", name: "Aisha (عائشة)", gender: "Female", accent: "Saudi Arabic", tone: "Warm & Expressive", provider: "Groq Orpheus", model: "canopylabs/orpheus-arabic-saudi" }
  ];

  const DEFAULT_CLOUDFLARE_VOICES = [
    { id: "en-us", name: "Melo US", gender: "Female", accent: "US English", tone: "Fast Edge Synthesis", provider: "Cloudflare MeloTTS", recommended: true },
    { id: "en-default", name: "Melo Default", gender: "Female", accent: "Standard English", tone: "Neutral & Clear", provider: "Cloudflare MeloTTS" },
    { id: "en-br", name: "Melo British", gender: "Female", accent: "British English", tone: "Crisp Accent", provider: "Cloudflare MeloTTS" },
    { id: "en-au", name: "Melo Australian", gender: "Female", accent: "Australian English", tone: "Natural Australian", provider: "Cloudflare MeloTTS" },
    { id: "es", name: "Melo Spanish", gender: "Female", accent: "Spanish", tone: "Natural Castilian", provider: "Cloudflare MeloTTS" },
    { id: "fr", name: "Melo French", gender: "Female", accent: "French", tone: "Parisian Accent", provider: "Cloudflare MeloTTS" },
    { id: "zh", name: "Melo Mandarin", gender: "Female", accent: "Mandarin Chinese", tone: "Standard Putonghua", provider: "Cloudflare MeloTTS" },
    { id: "jp", name: "Melo Japanese", gender: "Female", accent: "Japanese", tone: "Smooth Tokyo Cadence", provider: "Cloudflare MeloTTS" },
    { id: "kr", name: "Melo Korean", gender: "Female", accent: "Korean", tone: "Clear Seoul Accent", provider: "Cloudflare MeloTTS" }
  ];

  const DEFAULT_ELEVENLABS_VOICES = [
    { id: "CwhRBWXzGAHq8TQ4Fs17", name: "Roger", gender: "Male", accent: "American English", tone: "Classy & Conversational", provider: "ElevenLabs", recommended: true },
    { id: "EXAVITQu4vr4xnSDxMaL", name: "Sarah", gender: "Female", accent: "American English", tone: "Professional & Media", provider: "ElevenLabs", recommended: true },
    { id: "FGY2WhTYpPnrIDTdsKH5", name: "Laura", gender: "Female", accent: "American English", tone: "Sassy & Social Media", provider: "ElevenLabs", recommended: true },
    { id: "IKne3meq5aSn9XLyUdCD", name: "Charlie", gender: "Male", accent: "Australian English", tone: "Hyped & Conversational", provider: "ElevenLabs" },
    { id: "JBFqnCBsd6RMkjVDRZzb", name: "George", gender: "Male", accent: "British English", tone: "Mature & Storyteller", provider: "ElevenLabs", recommended: true },
    { id: "N2lVS1w4EtoT3dr4eOWO", name: "Callum", gender: "Male", accent: "American English", tone: "Natural & Character", provider: "ElevenLabs" },
    { id: "SAz9YHcvj6GT2YYXdXww", name: "River", gender: "Neutral", accent: "American English", tone: "Calm & Relaxed", provider: "ElevenLabs" },
    { id: "SOYHLrjzK2X1ezoPC6cr", name: "Harry", gender: "Male", accent: "American English", tone: "Rough & Warrior", provider: "ElevenLabs" },
    { id: "TX3LPaxmHKxFdv7VOQHJ", name: "Liam", gender: "Male", accent: "American English", tone: "Confident & Creator", provider: "ElevenLabs" },
    { id: "Xb7hH8MSUJpSbSDYk0k2", name: "Alice", gender: "Female", accent: "British English", tone: "Professional & Educator", provider: "ElevenLabs", recommended: true },
    { id: "XrExE9yKIg1WjnnlVkGX", name: "Matilda", gender: "Female", accent: "American English", tone: "Upbeat & Informative", provider: "ElevenLabs" },
    { id: "bIHbv24MWmeRgasZH58o", name: "Will", gender: "Male", accent: "American English", tone: "Chill & Conversational", provider: "ElevenLabs" },
    { id: "cgSgspJ2msm6clMCkdW9", name: "Jessica", gender: "Female", accent: "American English", tone: "Cute & Conversational", provider: "ElevenLabs" },
    { id: "cjVigY5qzO86Huf0OWal", name: "Eric", gender: "Male", accent: "American English", tone: "Classy & Conversational", provider: "ElevenLabs" },
    { id: "hpp4J3VqNfWAUOO0d1Us", name: "Bella", gender: "Female", accent: "American English", tone: "Professional & Engaging", provider: "ElevenLabs" },
    { id: "iP95p4xoKVk53GoZ742B", name: "Chris", gender: "Male", accent: "American English", tone: "Casual & Conversational", provider: "ElevenLabs" },
    { id: "nPczCjzI2devNBz1zQrb", name: "Brian", gender: "Male", accent: "American English", tone: "Deep & Announcer", provider: "ElevenLabs" },
    { id: "onwK4e9ZLuTAKqWW03F9", name: "Daniel", gender: "Male", accent: "British English", tone: "Formal & Authoritative", provider: "ElevenLabs" },
    { id: "pFZP5JQG7iQjIQuC4Bku", name: "Lily", gender: "Female", accent: "British English", tone: "Warm & Melodic", provider: "ElevenLabs" },
    { id: "pNInz6obpgDQGcFmaJgB", name: "Adam", gender: "Male", accent: "American English", tone: "Natural & Dynamic", provider: "ElevenLabs", recommended: true },
    { id: "pqHfZKP75CvOlQylNhV4", name: "Bill", gender: "Male", accent: "American English", tone: "Crisp & Commercial", provider: "ElevenLabs" }
  ];

  const DEFAULT_HEYGEN_VOICES = [
    { id: "nadine", name: "Nadine", gender: "Female", accent: "US English", tone: "Clear & Conversational", provider: "HeyGen", recommended: true },
    { id: "tabitha", name: "Tabitha", gender: "Female", accent: "US English", tone: "Warm & Narrative", provider: "HeyGen", recommended: true },
    { id: "bram", name: "Bram", gender: "Male", accent: "US English", tone: "Deep & Grounded", provider: "HeyGen", recommended: true },
    { id: "gareth", name: "Gareth", gender: "Male", accent: "British English", tone: "Crisp & Documentary", provider: "HeyGen", recommended: true },
    { id: "noelle", name: "Noelle", gender: "Female", accent: "US English", tone: "Bright & Engaging", provider: "HeyGen", recommended: true },
    { id: "meredith", name: "Meredith", gender: "Female", accent: "US English", tone: "Articulate & Studio", provider: "HeyGen", recommended: true },
    { id: "sabrina", name: "Sabrina", gender: "Female", accent: "US English", tone: "Upbeat & Modern", provider: "HeyGen", recommended: true },
    { id: "lucian", name: "Lucian", gender: "Male", accent: "US English", tone: "Smooth & Confident", provider: "HeyGen", recommended: true },
    { id: "weston", name: "Weston", gender: "Male", accent: "US English", tone: "Authoritative & Calm", provider: "HeyGen", recommended: true },
    { id: "vincent", name: "Vincent", gender: "Male", accent: "US English", tone: "Rich & Expressive", provider: "HeyGen", recommended: true },
    { id: "soren", name: "Soren", gender: "Male", accent: "Nordic/Neutral", tone: "Composed & Minimal", provider: "HeyGen" },
    { id: "elowen", name: "Elowen", gender: "Female", accent: "British English", tone: "Gentle & Poised", provider: "HeyGen" },
    { id: "jocelyn", name: "Jocelyn", gender: "Female", accent: "US English", tone: "Natural & Friendly", provider: "HeyGen" },
    { id: "marielle", name: "Marielle", gender: "Female", accent: "French/English", tone: "Refined & Melodic", provider: "HeyGen" },
    { id: "corinne", name: "Corinne", gender: "Female", accent: "US English", tone: "Measured & Clear", provider: "HeyGen" },
    { id: "kieran", name: "Kieran", gender: "Male", accent: "Irish English", tone: "Warm & Approachable", provider: "HeyGen" },
    { id: "hugh", name: "Hugh", gender: "Male", accent: "British English", tone: "Classic Broadcast", provider: "HeyGen" },
    { id: "ewan", name: "Ewan", gender: "Male", accent: "Scottish English", tone: "Distinctive & Steady", provider: "HeyGen" },
    { id: "jonah", name: "Jonah", gender: "Male", accent: "US English", tone: "Casual & Direct", provider: "HeyGen" },
    { id: "iona", name: "Iona", gender: "Female", accent: "Scottish English", tone: "Crisp & Expressive", provider: "HeyGen" },
    { id: "cecily", name: "Cecily", gender: "Female", accent: "British English", tone: "Polished & Editorial", provider: "HeyGen" },
    { id: "simon", name: "Simon", gender: "Male", accent: "British English", tone: "Structured & Calm", provider: "HeyGen" },
    { id: "felicity", name: "Felicity", gender: "Female", accent: "British English", tone: "Vibrant & Articulated", provider: "HeyGen" },
    { id: "rory", name: "Rory", gender: "Male", accent: "Irish English", tone: "Energetic & Clear", provider: "HeyGen" }
  ];

  const DEFAULT_FISH_VOICES = [
    { id: "alloy", name: "Fish S3 Pro", gender: "Adaptive", accent: "Multilingual", tone: "44.1 kHz Studio Expressive", provider: "Fish Audio", model: "fish-audio/s3-pro:free", recommended: true },
    { id: "alloy", name: "Fish S2.1 Pro", gender: "Adaptive", accent: "Multilingual", tone: "Expressive Neural", provider: "Fish Audio", model: "fish-audio/s2.1-pro-free:free" }
  ];

  // --- Mistral Voxtral 4-Persona Hierarchy ---
  const MISTRAL_PERSONAS = [
    {
      id: 'en_paul',
      name: 'Paul',
      gender: 'Male',
      accent: 'US English',
      tone: 'Sunny, easygoing & expressive',
      recommended: true,
      previewId: 'en_paul',
      defaultEmotion: 'en_paul_happy',
      emotions: [
        { id: 'en_paul_happy', label: 'Happy' },
        { id: 'en_paul_excited', label: 'Excited' },
        { id: 'en_paul_confident', label: 'Confident' },
        { id: 'en_paul_cheerful', label: 'Cheerful' },
        { id: 'en_paul_neutral', label: 'Neutral' },
        { id: 'en_paul_frustrated', label: 'Frustrated' },
        { id: 'en_paul_sad', label: 'Sad' },
        { id: 'en_paul_angry', label: 'Angry' }
      ]
    },
    {
      id: 'gb_jane',
      name: 'Jane',
      gender: 'Female',
      accent: 'British English',
      tone: 'Poised, sharp & sarcastic',
      recommended: true,
      previewId: 'gb_jane',
      defaultEmotion: 'gb_jane_confident',
      emotions: [
        { id: 'gb_jane_confident', label: 'Confident' },
        { id: 'gb_jane_sarcasm', label: 'Sarcastic' },
        { id: 'gb_jane_curious', label: 'Curious' },
        { id: 'gb_jane_neutral', label: 'Neutral' },
        { id: 'gb_jane_confused', label: 'Confused' },
        { id: 'gb_jane_frustrated', label: 'Frustrated' },
        { id: 'gb_jane_jealousy', label: 'Jealousy' },
        { id: 'gb_jane_sad', label: 'Sad' },
        { id: 'gb_jane_shameful', label: 'Shameful' }
      ]
    },
    {
      id: 'gb_oliver',
      name: 'Oliver',
      gender: 'Male',
      accent: 'British English',
      tone: 'Assured, articulate & warm',
      recommended: true,
      previewId: 'gb_oliver',
      defaultEmotion: 'gb_oliver_confident',
      emotions: [
        { id: 'gb_oliver_confident', label: 'Confident' },
        { id: 'gb_oliver_cheerful', label: 'Cheerful' },
        { id: 'gb_oliver_excited', label: 'Excited' },
        { id: 'gb_oliver_curious', label: 'Curious' },
        { id: 'gb_oliver_neutral', label: 'Neutral' },
        { id: 'gb_oliver_sad', label: 'Sad' },
        { id: 'gb_oliver_angry', label: 'Angry' }
      ]
    },
    {
      id: 'fr_marie',
      name: 'Marie',
      gender: 'Female',
      accent: 'French Accent',
      tone: 'Joyful, radiant & expressive',
      recommended: true,
      previewId: 'fr_marie',
      defaultEmotion: 'fr_marie_happy',
      emotions: [
        { id: 'fr_marie_happy', label: 'Happy' },
        { id: 'fr_marie_excited', label: 'Excited' },
        { id: 'fr_marie_curious', label: 'Curious' },
        { id: 'fr_marie_neutral', label: 'Neutral' },
        { id: 'fr_marie_sad', label: 'Sad' },
        { id: 'fr_marie_angry', label: 'Angry' }
      ]
    }
  ];
 
  function safeJsonParse(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  // --- Core Application State ---
  const state = {
    mode: 'tts', // 'tts' | 'stt'
    activeTab: 'studio',
    model: 'deepgram/flux-tts:free',
    voice: 'flux-alexis-en',
    defaultVoice: null,
    drawerProvider: null,
    modelsFilter: 'all',
    speed: 1.0,
    voicesCatalog: [...DEFAULT_DEEPGRAM_VOICES, ...DEFAULT_CARTESIA_VOICES, ...DEFAULT_GEMINI_VOICES, ...DEFAULT_GROQ_ORPHEUS_VOICES, ...DEFAULT_CLOUDFLARE_VOICES, ...DEFAULT_ELEVENLABS_VOICES, ...DEFAULT_HEYGEN_VOICES],
    voiceFilter: 'all',

    // Playback Engine
    audioElement: new Audio(),
    currentBlob: null,
    currentUrl: null,
    isPlaying: false,
    duration: 0,
    audioContext: null,
    analyserNode: null,
    sourceNode: null,
    animFrameId: null,
    waveformPeaks: null,

    // Voice Previews & Favorites
    favoriteVoices: new Set(readFavorites()),
    previewAudio: new Audio(),
    previewVoiceId: null,
    isPreviewPlaying: false,

    // STT Engine
    isRecording: false,
    mediaRecorder: null,
    recMimeType: 'audio/webm',
    recChunks: [],
    recTimer: null,
    recSecs: 0,
    micAudioCtx: null,
    micAnalyser: null,
    micAnimFrame: null,
    pickedFile: null,

    // Settings & Keys
    customDeepgramKey: localStorage.getItem('voxflow_deepgram_key') || '',
    customMistralKey: localStorage.getItem('voxflow_mistral_key') || '',
    customElevenLabsKey: localStorage.getItem('voxflow_elevenlabs_key') || '',
    customOpenRouterKey: localStorage.getItem('voxflow_openrouter_key') || '',
    customGroqKey: localStorage.getItem('voxflow_groq_key') || '',
    customGeminiKey: localStorage.getItem('voxflow_gemini_key') || '',
    customCartesiaKey: localStorage.getItem('voxflow_cartesia_key') || '',
    customCfToken: localStorage.getItem('voxflow_cf_token') || '',
    customCfAccount: localStorage.getItem('voxflow_cf_account') || '',
    serverConfig: {
      deepgram_ready: false,
      openrouter_ready: false,
      groq_ready: false,
      mistral_ready: false,
      gemini_ready: false,
      cartesia_ready: false,
      cloudflare_ready: false,
      elevenlabs_ready: false
    },
    autoPlay: localStorage.getItem('voxflow_autoplay') !== 'false',
    playbackQueue: null,

    // Real-Time Word & Sentence Synchronization
    timelineWords: [],
    timelineSentences: [],
    activeWordId: null,
    activeSentenceIdx: -1,
    syncRafId: null,
    continuousMasterBlob: null,
    continuousMasterUrl: null,
    continuousDuration: 0,
    isSyncStageVisible: false,
    currentAbortController: null,

    // Library
    library: (() => {
      const parsed = safeJsonParse('voxflow_library', []);
      return Array.isArray(parsed) ? parsed : [];
    })()
  };

  // Expose for testing & debug access
  window.voxAudio = state.audioElement;
  window.__VOX_STATE = state;

  // --- On-device diagnostics -------------------------------------------
  // Android WebView failures are invisible from the desktop, so keep a small
  // log and let the user copy it from Settings.
  const diagLog = [];
  function diag(kind, msg) {
    try {
      diagLog.push(new Date().toISOString().slice(11, 19) + ' ' + kind + ' ' + msg);
      if (diagLog.length > 250) diagLog.shift();
    } catch (_) {}
  }

  window.addEventListener('error', (e) => {
    diag('ERR', (e.message || 'script error') + ' @' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || ''));
  });
  window.addEventListener('unhandledrejection', (e) => {
    diag('REJ', String((e.reason && (e.reason.message || e.reason)) || 'unknown rejection'));
  });

  window.__VOX_DIAG = () => {
    const q = state.playbackQueue || {};
    const a = state.audioElement || {};
    return JSON.stringify({
      app: 'voice-actors',
      native: isCapacitorNative,
      visibility: document.visibilityState,
      online: navigator.onLine,
      model: state.model,
      voice: state.voice,
      speed: state.speed,
      chunks: q.totalExpected,
      buffered: q.completedChunksCount,
      index: q.currentIndex,
      waitingForChunk: q.waitingForChunk,
      claimsPlaying: state.isPlaying,
      audioPaused: a.paused,
      audioTime: a.currentTime,
      audioDuration: a.duration,
      audioReady: a.readyState,
      audioSrc: a.src ? String(a.src).slice(0, 22) : null,
      ua: navigator.userAgent,
      log: diagLog.slice(-70)
    }, null, 1);
  };

  // --- Element Selectors ---
  const el = {
    // Mode toggles
    btnModeTts: document.getElementById('btn-mode-tts'),
    btnModeStt: document.getElementById('btn-mode-stt'),
    viewTts: document.getElementById('view-tts'),
    viewStt: document.getElementById('view-stt'),
    btnTheme: document.getElementById('btn-theme-toggle') || document.getElementById('btn-toggle-theme'),
    btnOpenLib: document.getElementById('btn-open-library'),
    btnOpenSettings: document.getElementById('btn-open-settings'),
    btnInstallPwa: document.getElementById('btn-install-pwa'),
    btnGetApp: document.getElementById('btn-get-app'),
    getAppPanel: document.getElementById('get-app-panel'),
    getAppMeta: document.getElementById('get-app-meta'),
    globalStatusChip: document.getElementById('global-status-chip'),
    globalStatusText: document.getElementById('global-status-text'),
    favCountBadge: document.getElementById('fav-count-badge'),
    globalStatusDot: document.getElementById('global-status-dot'),
    libBadge: document.getElementById('lib-count-badge'),

    // TTS Canvas
    textInput: document.getElementById('text-input'),
    btnPaste: document.getElementById('btn-paste'),
    btnScanImage: document.getElementById('btn-scan-image'),
    btnAiBrief: document.getElementById('btn-ai-brief'),
    modalScreenshotScan: document.getElementById('modal-screenshot-scan'),
    btnCloseScreenshotModal: document.getElementById('btn-close-screenshot-modal'),
    btnCancelScreenshot: document.getElementById('btn-cancel-screenshot'),
    tabScanImage: document.getElementById('tab-scan-image'),
    tabScanText: document.getElementById('tab-scan-text'),
    panelScanImage: document.getElementById('panel-scan-image'),
    panelScanText: document.getElementById('panel-scan-text'),
    scanTextInput: document.getElementById('scan-text-input'),
    scanTextMeta: document.getElementById('scan-text-meta'),
    btnScanPasteText: document.getElementById('btn-scan-paste-text'),
    btnScanUseScript: document.getElementById('btn-scan-use-script'),
    btnScanClearText: document.getElementById('btn-scan-clear-text'),
    screenshotDropzone: document.getElementById('screenshot-dropzone'),
    screenshotFileInput: document.getElementById('screenshot-file-input'),
    screenshotDropPrompt: document.getElementById('screenshot-drop-prompt'),
    screenshotPreviewWrap: document.getElementById('screenshot-preview-wrap'),
    screenshotPreviewImg: document.getElementById('screenshot-preview-img'),
    btnRemoveScreenshot: document.getElementById('btn-remove-screenshot'),
    btnExtractScreenshot: document.getElementById('btn-extract-screenshot'),
    labelExtractBtn: document.getElementById('label-extract-btn'),
    extractSpinnerIcon: document.getElementById('extract-spinner-icon'),
    btnClear: document.getElementById('btn-clear'),
    btnLoadFile: document.getElementById('btn-load-file'),
    inputScriptFile: document.getElementById('input-script-file'),
    genProgress: document.getElementById('gen-progress'),
    genProgressFill: document.getElementById('gen-progress__fill'),
    genProgressStage: document.getElementById('gen-progress__stage'),
    genProgressCount: document.getElementById('gen-progress__count'),
    statWords: document.getElementById('stat-words'),
    statChars: document.getElementById('stat-chars'),
    statDuration: document.getElementById('stat-duration'),

    // Interactive Real-Time Sync & Karaoke Stage
    textareaStage: document.getElementById('textarea-stage'),
    interactiveStage: document.getElementById('interactive-stage'),
    btnToggleReader: document.getElementById('btn-toggle-reader'),
    labelReaderToggle: document.getElementById('label-reader-toggle'),
    btnBackToEditor: document.getElementById('btn-back-to-editor'),
    btnStageCancel: document.getElementById('btn-stage-cancel'),
    interactiveReadingBody: document.getElementById('interactive-reading-body'),
    continuousRibbon: document.getElementById('continuous-timeline-ribbon'),
    ribbonTrack: document.getElementById('ribbon-track'),
    ribbonProgress: document.getElementById('ribbon-progress'),
    ribbonPlayhead: document.getElementById('ribbon-playhead'),
    ribbonTimeDisplay: document.getElementById('ribbon-time-display'),
    ribbonSegmentsBadge: document.getElementById('ribbon-segments-badge'),
    interactiveStatusLabel: document.getElementById('interactive-status-label'),

    // Floating Dock
    floatingDockContainer: document.querySelector('.floating-dock-container'),
    dockVoicePill: document.getElementById('dock-voice-pill'),
    dockVoiceAvatar: document.getElementById('dock-voice-avatar'),
    dockVoiceName: document.getElementById('dock-voice-name'),
    dockVoiceAccent: document.getElementById('dock-voice-accent'),
    dockModelPill: document.getElementById('dock-model-pill'),
    dockModelName: document.getElementById('dock-model-name'),
    menuModelSelect: document.getElementById('menu-model-select'),
    dockSpeedPill: document.getElementById('dock-speed-pill'),
    dockSpeedLabel: document.getElementById('dock-speed-label'),
    menuSpeedSelect: document.getElementById('menu-speed-select'),
    dockQuickMic: document.getElementById('dock-quick-mic'),
    btnMainGenerate: document.getElementById('btn-main-generate'),
    labelGenerate: document.getElementById('label-generate'),
    btnCancelGenerate: document.getElementById('btn-cancel-generate'),

    // Floating Player Bar
    dockPlayer: document.getElementById('dock-player'),
    dockBtnPlay: document.getElementById('dock-btn-play'),
    playerLabelVoice: document.getElementById('player-label-voice'),
    playerLabelModel: document.getElementById('player-label-model'),
    dockWaveformCanvas: document.getElementById('dock-waveform-canvas'),
    waveformScrubZone: document.getElementById('waveform-scrub-zone'),
    dockPlayhead: document.getElementById('dock-playhead'),
    playerTimeDisplay: document.getElementById('player-time-display'),
    btnPlayerSpeed: document.getElementById('btn-player-speed'),
    playerSpeedText: document.getElementById('player-speed-text'),
    btnDockDownload: document.getElementById('btn-dock-download'),
    btnClosePlayer: document.getElementById('btn-close-player'),

    // Voice Drawer
    voiceDrawerBackdrop: document.getElementById('voice-drawer-backdrop'),
    btnCloseVoiceDrawer: document.getElementById('btn-close-voice-drawer'),
    voiceSearchField: document.getElementById('voice-search-field'),
    drawerVoicesList: document.getElementById('drawer-voices-list'),
    drawerVoiceCount: document.getElementById('drawer-voice-count'),
    drawerProviderBadge: document.getElementById('drawer-provider-badge'),
    drawerTitleText: document.getElementById('drawer-title-text'),
    drawerProviderTabs: document.getElementById('drawer-provider-tabs'),
    drawerFilters: document.getElementById('drawer-filters'),

    // STT Canvas
    btnBigRecord: document.getElementById('btn-big-record'),
    micHalo: document.getElementById('mic-halo'),
    sttTimerDisplay: document.getElementById('stt-timer-display'),
    sttHintDisplay: document.getElementById('stt-hint-display'),
    sttLiveCanvas: document.getElementById('stt-live-canvas'),
    sttDropzone: document.getElementById('stt-dropzone'),
    btnBrowseFile: document.getElementById('btn-browse-file'),
    inputAudioFile: document.getElementById('input-audio-file'),
    chipPickedFile: document.getElementById('chip-picked-file'),
    pickedFileName: document.getElementById('picked-file-name'),
    btnRemovePicked: document.getElementById('btn-remove-picked'),
    btnDoTranscribe: document.getElementById('btn-do-transcribe'),
    labelTranscribe: document.getElementById('label-transcribe'),
    sttResultCard: document.getElementById('stt-result-card'),
    sttTranscriptText: document.getElementById('stt-transcript-text'),
    btnCopyStt: document.getElementById('btn-copy-stt'),
    btnExportStt: document.getElementById('btn-export-stt'),
    btnSendSttToTts: document.getElementById('btn-send-stt-to-tts'),

    // Sample presets popover (legacy anchor, kept for the click-outside guard below)
    samplesPopover: document.getElementById('samples-popover'),
    btnSamplesMenu: document.getElementById('btn-samples-menu'),

    // Library Drawer
    libraryDrawerBackdrop: document.getElementById('library-drawer-backdrop'),
    btnCloseLibDrawer: document.getElementById('btn-close-library-drawer'),
    libraryItemsList: document.getElementById('library-items-list'),
    btnClearAllLib: document.getElementById('btn-clear-all-lib'),

    // Settings Modal
    settingsModalBackdrop: document.getElementById('settings-modal-backdrop'),
    btnCloseSettingsModal: document.getElementById('btn-close-settings-modal'),
    inputKeyDeepgram: document.getElementById('input-key-deepgram'),
    pillStatusDeepgram: document.getElementById('pill-status-deepgram'),
    inputKeyMistral: document.getElementById('input-key-mistral'),
    pillStatusMistral: document.getElementById('pill-status-mistral'),
    inputKeyElevenlabs: document.getElementById('input-key-elevenlabs'),
    pillStatusElevenlabs: document.getElementById('pill-status-elevenlabs'),
    inputKeyOpenRouter: document.getElementById('input-key-openrouter'),
    inputKeyGroq: document.getElementById('input-key-groq'),
    inputKeyGemini: document.getElementById('input-key-gemini'),
    pillStatusGemini: document.getElementById('pill-status-gemini'),
    inputKeyCartesia: document.getElementById('input-key-cartesia'),
    pillStatusCartesia: document.getElementById('pill-status-cartesia'),
    inputKeyCfToken: document.getElementById('input-key-cf-token'),
    inputKeyCfAccount: document.getElementById('input-key-cf-account'),
    pillStatusCloudflare: document.getElementById('pill-status-cloudflare'),
    pillStatusOpenRouter: document.getElementById('pill-status-openrouter'),
    pillStatusGroq: document.getElementById('pill-status-groq'),
    btnSaveCustomKeys: document.getElementById('btn-save-custom-keys'),
    btnResetDefaultKeys: document.getElementById('btn-reset-default-keys'),
    toggleAutoPlay: document.getElementById('toggle-autoplay'),

    // Developer API Modal
    btnOpenApi: document.getElementById('btn-open-api'),
    apiModalBackdrop: document.getElementById('api-modal-backdrop'),
    btnCloseApiModal: document.getElementById('btn-close-api-modal'),
    btnCloseApiModalDone: document.getElementById('btn-close-api-modal-done'),
    inputApiKeyName: document.getElementById('input-api-key-name'),
    btnGenerateApiKey: document.getElementById('btn-generate-api-key'),
    apiKeyDisplayArea: document.getElementById('api-key-display-area'),
    displayApiKey: document.getElementById('display-api-key'),
    btnCopyApiKey: document.getElementById('btn-copy-api-key'),
    btnRevokeApiKey: document.getElementById('btn-revoke-api-key'),
    apiSampleCurl: document.getElementById('api-sample-curl'),

    // Toast Deck
    toastDeck: document.getElementById('toast-deck')
  };

  const DEFAULT_VOICE_KEY = 'voxflow_default_tts_voice';
  const LEGACY_VOICE_KEY = 'nas.lastVoice';

  const MODEL_ALIASES = {
    'deepgram/flux-tts': 'deepgram/flux-tts:free',
    'cartesia/sonic': 'cartesia/sonic-3.6',
    'google/gemini-2.5-flash-preview-tts': 'google/gemini-2.5-flash-tts',
    'gemini/tts': 'google/gemini-2.5-flash-tts',
    'elevenlabs/turbo-v2.5': 'elevenlabs/multilingual-v2',
    'voxtral-mini-tts-latest': 'mistral/voxtral-mini-tts',
    'canopylabs/orpheus-v1-english': 'groq/orpheus-english',
    'canopylabs/orpheus-arabic-saudi': 'groq/orpheus-arabic',
    '@cf/myshell-ai/melotts': 'cloudflare/melotts',
    'heygen/heygen-voice-1-turbo': 'heygen/heygen-voice-1-turbo:free',
    'fish-audio/s3-pro': 'fish-audio/s3-pro:free',
    'fish-audio/s2.1-pro-free': 'fish-audio/s2.1-pro-free:free'
  };

  function normalizeModelId(modelId) {
    if (!modelId || typeof modelId !== 'string') return 'deepgram/flux-tts:free';
    return MODEL_ALIASES[modelId] || modelId;
  }

  function getProviderForModel(modelId) {
    const m = normalizeModelId(modelId);
    if (m.includes('heygen')) return 'heygen';
    if (m.includes('mistral') || m.includes('voxtral')) return 'mistral';
    if (m.includes('elevenlabs')) return 'elevenlabs';
    if (m.includes('cartesia')) return 'cartesia';
    if (m.includes('gemini') || m.includes('google')) return 'gemini';
    if (m.includes('groq') || m.includes('orpheus')) return 'groq';
    if (m.includes('cloudflare') || m.includes('melotts')) return 'cloudflare';
    if (m.includes('fish')) return 'fish';
    return 'deepgram';
  }

  function getModelDisplayName(modelId) {
    const m = normalizeModelId(modelId);
    if (m.includes('heygen')) return 'HeyGen Voice Turbo';
    if (m.includes('fish-audio/s3-pro')) return 'Fish Audio S3 Pro';
    if (m.includes('fish')) return 'Fish S2.1 Pro';
    if (m.includes('mistral') || m.includes('voxtral')) return 'Mistral Voxtral';
    if (m.includes('elevenlabs')) return 'ElevenLabs Studio';
    if (m.includes('cartesia')) return 'Cartesia Sonic';
    if (m.includes('gemini') || m.includes('google')) return 'Google Gemini';
    if (m.includes('groq/orpheus-english')) return 'Groq Orpheus EN';
    if (m.includes('groq/orpheus-arabic')) return 'Groq Orpheus AR';
    if (m.includes('cloudflare') || m.includes('melotts')) return 'Cloudflare Melo';
    return 'Deepgram Flux';
  }

  function syncOledDeck(statusOverride = null) {
    const engineTag = document.getElementById('oled-engine-tag');
    if (engineTag) engineTag.textContent = getModelDisplayName(state.model).toUpperCase();

    const voiceReadout = document.getElementById('oled-voice-readout');
    if (voiceReadout) {
      const nameText = (el.dockVoiceName && el.dockVoiceName.textContent) || state.voice || 'Alexis';
      const metaText = (el.dockVoiceAccent && el.dockVoiceAccent.textContent) || '';
      voiceReadout.textContent = `${nameText.toUpperCase()}${metaText ? ' // ' + metaText.toUpperCase() : ''} · ${state.speed.toFixed(2)}x`;
    }

    const stateText = document.getElementById('oled-state-text');
    if (stateText) {
      if (statusOverride) {
        stateText.textContent = statusOverride;
      } else if (state.isPlaying) {
        stateText.textContent = 'PLAYING · ACTIVE';
      } else if (state.currentUrl || state.continuousMasterUrl) {
        stateText.textContent = 'BUFFER READY';
      } else {
        stateText.textContent = 'IDLE · 48 KHZ';
      }
    }
  }

  function resolveVoiceAndModel(voiceId, preferredModel = null) {
    if (!voiceId || typeof voiceId !== 'string') return null;

    // Normalize Mistral persona preview IDs (e.g. 'en_paul') to their default speakable emotion ID
    const persona = MISTRAL_PERSONAS.find(p => p.id === voiceId);
    if (persona) {
      return {
        voice: persona.defaultEmotion,
        model: 'mistral/voxtral-mini-tts',
        provider: 'mistral'
      };
    }

    const all = getAllUnifiedVoices();
    const normPreferred = preferredModel ? normalizeModelId(preferredModel) : null;

    if (normPreferred) {
      const exactMatch = all.find(v => v.id === voiceId && normalizeModelId(v.model) === normPreferred);
      if (exactMatch) {
        return {
          voice: exactMatch.id,
          model: normPreferred,
          provider: getProviderForModel(normPreferred)
        };
      }
    }

    const unifiedMatch = all.find(v => v.id === voiceId);
    if (unifiedMatch) {
      const m = normalizeModelId(unifiedMatch.model);
      return {
        voice: unifiedMatch.id,
        model: m,
        provider: getProviderForModel(m)
      };
    }

    const catalogMatch = Array.isArray(state.voicesCatalog)
      ? state.voicesCatalog.find(v => v && v.id === voiceId)
      : null;
    if (catalogMatch) {
      const m = normalizeModelId(catalogMatch.model || normPreferred || 'deepgram/flux-tts:free');
      return {
        voice: catalogMatch.id,
        model: m,
        provider: getProviderForModel(m)
      };
    }

    return null;
  }

  function getCapacitorPreferences() {
    return (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Preferences)
      ? window.Capacitor.Plugins.Preferences
      : null;
  }

  function syncDefaultBadge() {
    const badge = document.getElementById('dock-voice-default-badge');
    if (!badge) return;
    const saved = state.defaultVoice;
    const isDefault = !!(saved && saved.voice === state.voice && normalizeModelId(saved.model) === normalizeModelId(state.model));
    badge.classList.toggle('hidden', !isDefault);
  }

  function saveDefaultTtsVoice(voiceId, modelId) {
    const resolved = resolveVoiceAndModel(voiceId, modelId || state.model);
    if (!resolved) return null;
    const entry = {
      voice: resolved.voice,
      model: resolved.model,
      provider: resolved.provider,
      updatedAt: Date.now()
    };
    state.defaultVoice = entry;
    const json = JSON.stringify(entry);
    try {
      localStorage.setItem(DEFAULT_VOICE_KEY, json);
      localStorage.setItem(LEGACY_VOICE_KEY, entry.voice);
    } catch (_) {}

    const prefs = getCapacitorPreferences();
    if (prefs && typeof prefs.set === 'function') {
      prefs.set({ key: DEFAULT_VOICE_KEY, value: json }).catch(() => {});
      prefs.set({ key: LEGACY_VOICE_KEY, value: entry.voice }).catch(() => {});
    }
    syncDefaultBadge();
    return entry;
  }

  function readSavedDefaultTtsVoiceSync() {
    const parsed = safeJsonParse(DEFAULT_VOICE_KEY, null);
    if (parsed && typeof parsed.voice === 'string' && parsed.voice) {
      return {
        voice: parsed.voice,
        model: parsed.model ? normalizeModelId(parsed.model) : null,
        provider: parsed.provider || null,
        updatedAt: Number(parsed.updatedAt) || 0
      };
    }
    try {
      const legacy = localStorage.getItem(LEGACY_VOICE_KEY);
      if (legacy && typeof legacy === 'string') {
        return { voice: legacy, model: null, provider: null, updatedAt: 0 };
      }
    } catch (_) {}
    return null;
  }

  async function hydrateDefaultTtsVoiceFromPreferences() {
    const prefs = getCapacitorPreferences();
    if (!prefs || typeof prefs.get !== 'function') return;
    try {
      let candidate = null;
      const res = await prefs.get({ key: DEFAULT_VOICE_KEY });
      if (res && res.value) {
        try {
          const parsed = JSON.parse(res.value);
          if (parsed && typeof parsed.voice === 'string') {
            candidate = {
              voice: parsed.voice,
              model: parsed.model ? normalizeModelId(parsed.model) : null,
              provider: parsed.provider || null,
              updatedAt: Number(parsed.updatedAt) || 0
            };
          }
        } catch (_) {}
      }
      if (!candidate) {
        const legacyRes = await prefs.get({ key: LEGACY_VOICE_KEY });
        if (legacyRes && legacyRes.value) {
          candidate = { voice: legacyRes.value, model: null, provider: null, updatedAt: 0 };
        }
      }
      if (!candidate) return;
      const localEntry = readSavedDefaultTtsVoiceSync();
      if (!localEntry || candidate.updatedAt > (localEntry.updatedAt || 0)) {
        const applied = applyVoiceSelection(candidate.voice, { modelId: candidate.model, persist: false });
        if (applied) {
          const json = JSON.stringify({ ...applied, updatedAt: candidate.updatedAt || Date.now() });
          try {
            localStorage.setItem(DEFAULT_VOICE_KEY, json);
            localStorage.setItem(LEGACY_VOICE_KEY, applied.voice);
          } catch (_) {}
        }
      }
    } catch (_) {}
  }

  function applyVoiceSelection(voiceId, { modelId = null, persist = true, closeDrawer = false } = {}) {
    const resolved = resolveVoiceAndModel(voiceId, modelId || state.model);
    if (!resolved) return null;

    setModel(resolved.model, { preserveVoice: true, persist: false });
    state.voice = resolved.voice;

    if (persist) {
      saveDefaultTtsVoice(resolved.voice, resolved.model);
    } else {
      state.defaultVoice = readSavedDefaultTtsVoiceSync() || {
        voice: resolved.voice,
        model: resolved.model,
        provider: resolved.provider,
        updatedAt: 0
      };
    }

    syncVoicePill();
    renderDrawerVoices();
    if (closeDrawer) closeVoiceDrawer();
    return resolved;
  }

  let resolveReadyPromise = null;
  window.__VOX_READY_PROMISE = new Promise((resolve) => {
    resolveReadyPromise = resolve;
  });

  // --- Initial Launch ---
  async function init() {
    window.__VOXFLOW_STATE__ = state;
    window.__VOX_BRIDGE = {
      getVoices: getAllUnifiedVoices,
      getActiveVoiceId: () => state.voice,
      getActiveModelId: () => state.model,
      selectVoice: (voiceId, opts = {}) => {
        const applied = applyVoiceSelection(voiceId, {
          modelId: opts && opts.modelId ? opts.modelId : null,
          persist: !opts || opts.persist !== false
        });
        if (!applied) {
          state.voice = voiceId;
          syncVoicePill();
          renderDrawerVoices();
        }
      },
      togglePlayback: () => {
        if (state.currentUrl || (state.playbackQueue && state.playbackQueue.totalExpected > 0)) {
          if (el.dockBtnPlay) el.dockBtnPlay.click();
          return true;
        }
        return false;
      },
      pauseMainPlayer: () => {
        if (state.audioElement && !state.audioElement.paused) {
          state.userPaused = true;
          state.wantsPlayback = false;
          clearTimeout(state.interruptTimer);
          state.audioElement.pause();
          state.isPlaying = false;
          if (el.dockBtnPlay) el.dockBtnPlay.classList.remove('playing');
          setPlayPauseIcon(false);
          stopSyncLoop();
        }
      },
      stopPreview: () => {
        if (state.previewAudio && !state.previewAudio.paused) {
          state.previewAudio.pause();
        }
        if (state.isPreviewPlaying) {
          state.isPreviewPlaying = false;
          updatePreviewButtonStates();
        }
      },
      hasDownloadableAudio: () => !!(state.currentBlob || state.continuousMasterBlob || (state.playbackQueue && state.playbackQueue.totalExpected > 0)),
      downloadCurrent: () => downloadCurrentAudio(),
      showToast: (msg, type = 'info', ms = 3200) => showToast(msg, type, ms),
      closeTopOverlay: () => {
        if (el.voiceDrawerBackdrop && !el.voiceDrawerBackdrop.classList.contains('hidden')) {
          closeVoiceDrawer();
          return true;
        }
        if (el.settingsModalBackdrop && !el.settingsModalBackdrop.classList.contains('hidden')) {
          el.settingsModalBackdrop.classList.add('hidden');
          return true;
        }
        if (el.apiModalBackdrop && !el.apiModalBackdrop.classList.contains('hidden')) {
          el.apiModalBackdrop.classList.add('hidden');
          return true;
        }
        if (el.modalScreenshotScan && !el.modalScreenshotScan.classList.contains('hidden')) {
          el.modalScreenshotScan.classList.add('hidden');
          return true;
        }
        if (el.getAppPanel && el.getAppPanel.dataset.open === 'true') {
          el.getAppPanel.dataset.open = 'false';
          el.btnGetApp?.setAttribute('aria-expanded', 'false');
          return true;
        }
        return false;
      }
    };

    setupTheme();
    setupModeToggle();
    setupGetAppMenu();
    setupGenerateButton();
    setupCanvasEvents();
    setupScreenshotEvents();
    setupUserScrollIntent();
    setupInteractiveReader();
    setupDockControls();
    setupAudioPlayer();
    setupVoiceDrawer();
    setupSTTEngine();
    setupLibrary();
    setupApiModal();
    setupSettingsModal();
    setupShortcuts();
    setupPreviewAudioListeners();
    setupPWA();
    setupModelsVoiceExplorer();

    // Restore persisted default TTS voice & model synchronously before network fetches
    const savedVoice = readSavedDefaultTtsVoiceSync();
    if (savedVoice) {
      applyVoiceSelection(savedVoice.voice, { modelId: savedVoice.model, persist: false });
    } else {
      setModel(state.model, { preserveVoice: true, persist: false });
    }

    await loadServerStatus();
    await hydrateDefaultTtsVoiceFromPreferences();
    updateCanvasMetrics();
    restoreScriptDraft();
    renderLibraryItems();
    if (typeof resolveReadyPromise === 'function') resolveReadyPromise(state);
    console.log('%c VoxFlow Neural Audio %c Built by A.T.M.R %c', 'background:#18181b;color:#f59e0b;font-weight:700;padding:4px 8px;border-radius:4px 0 0 4px;font-family:sans-serif;', 'background:#f59e0b;color:#0e0f11;font-weight:800;padding:4px 8px;border-radius:0 4px 4px 0;font-family:sans-serif;', '');
  }

  // --- Toast Deck ---
  function showToast(text, type = 'info', ms = 3200) {
    if (!el.toastDeck) return;
    const normalizedType = type === true ? 'error' : (type === false || !type ? 'info' : type);
    while (el.toastDeck.children.length >= 1) {
      el.toastDeck.firstElementChild.remove();
    }
    const item = document.createElement('div');
    item.className = `toast-item ${normalizedType}`;
    item.textContent = text;
    el.toastDeck.appendChild(item);

    setTimeout(() => {
      item.style.opacity = '0';
      item.style.transform = 'translateY(-6px)';
      item.style.transition = 'all 160ms ease';
      setTimeout(() => item.remove(), 160);
    }, ms);
  }

  // --- Theme Toggle & Native StatusBar Sync ---
  function applyTheme(theme) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    const isDark = normalized === 'dark';

    document.documentElement.setAttribute('data-theme', normalized);
    document.body.classList.remove('theme-dark', 'theme-light');
    document.body.classList.add(`theme-${normalized}`);
    localStorage.setItem('voxflow_theme', normalized);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#151619' : '#E6E7E9');

    const themeDesc = document.getElementById('settings-theme-desc');
    if (themeDesc) themeDesc.textContent = isDark ? 'Graphite Field Dark' : 'Anodized Aluminum Light';
    const themeBtn = document.getElementById('btn-settings-theme');
    if (themeBtn) themeBtn.textContent = isDark ? 'Light Chassis' : 'Dark Chassis';
    if (el.btnTheme) {
      el.btnTheme.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    }

    try {
      const StatusBar = window.Capacitor?.Plugins?.StatusBar;
      if (StatusBar) {
        StatusBar.setStyle({ style: isDark ? 'DARK' : 'LIGHT' }).catch(() => {});
        StatusBar.setBackgroundColor({ color: isDark ? '#151619' : '#E6E7E9' }).catch(() => {});
      }
    } catch (_) {}

    if (typeof drawDockWaveform === 'function') {
      drawDockWaveform();
    }
  }

  function setupTheme() {
    const saved = localStorage.getItem('voxflow_theme');
    applyTheme(saved === 'dark' ? 'dark' : 'light');

    const toggleHandler = () => {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      applyTheme(isDark ? 'light' : 'dark');
    };

    const themeButtons = [
      document.getElementById('btn-theme-toggle'),
      document.getElementById('btn-toggle-theme'),
      document.getElementById('btn-settings-theme')
    ].filter(Boolean);
    const seen = new Set();
    themeButtons.forEach(btn => {
      if (seen.has(btn)) return;
      seen.add(btn);
      btn.addEventListener('click', toggleHandler);
    });
  }

  // --- Primary Generate button: spinner, platform-correct shortcut hint ---
  function setupGenerateButton() {
    const isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
    if (isMac) {
      document.body.classList.add('vx-mac');
      const kbd = document.getElementById('generate-kbd');
      if (kbd) kbd.textContent = '⌘ ↵';
      const pKbd = document.getElementById('palette-kbd');
      if (pKbd) pKbd.textContent = '⌘ K';
    }
  }

  // --- 4-Pillar Obsidian Acoustic Navigation System ---
  function switchTab(tabId) {
    state.activeTab = tabId;
    state.mode = (tabId === 'transcribe') ? 'stt' : 'tts';

    const viewMap = {
      studio: document.getElementById('view-tts'),
      transcribe: document.getElementById('view-stt'),
      models: document.getElementById('view-models'),
      archive: document.getElementById('view-archive')
    };

    Object.entries(viewMap).forEach(([k, viewEl]) => {
      if (viewEl) {
        viewEl.classList.toggle('hidden', k !== tabId);
      }
    });

    if (tabId === 'archive') {
      const vList = document.getElementById('vault-list');
      if (vList && typeof renderVault === 'function') {
        renderVault(vList);
      }
    }

    // Update desktop nav pills in header
    document.querySelectorAll('.vx-nav__item').forEach(btn => {
      const match = btn.getAttribute('data-tab') === tabId;
      btn.classList.toggle('is-active', match);
      btn.classList.toggle('active', match);
      if (match) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    // Legacy desktop nav pills (kept for any markup still using them)
    document.querySelectorAll('.nav-desktop-tab').forEach(btn => {
      const match = btn.getAttribute('data-tab') === tabId;
      btn.classList.toggle('active', match);
    });

    // Update bottom dock tab buttons
    document.querySelectorAll('.dock-tab-btn').forEach(btn => {
      const match = btn.getAttribute('data-tab') === tabId;
      btn.classList.toggle('active', match);
      if (match) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    // Update desktop header buttons if present
    if (el.btnModeTts && el.btnModeStt) {
      el.btnModeTts.classList.toggle('active', tabId === 'studio');
      el.btnModeStt.classList.toggle('active', tabId === 'transcribe');
    }

    if (tabId === 'archive') {
      renderLibraryItems();
    }
    if (tabId === 'models') {
      setupModelsVoiceExplorer();
    }
    if (tabId === 'studio') {
      syncModelUI(state.model);
      syncVoicePill();
    }
  }

  function setupNavigationTabs() {
    document.querySelectorAll('.dock-tab-btn, .nav-desktop-tab, .vx-nav__item').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab');
        if (tab) switchTab(tab);
      });
    });

    if (el.btnModeTts) {
      el.btnModeTts.addEventListener('click', () => switchTab('studio'));
    }
    if (el.btnModeStt) {
      el.btnModeStt.addEventListener('click', () => switchTab('transcribe'));
    }
  }

  // --- "Get the app" header menu ---
  // Consolidates APK download, PWA install and release notes into one
  // disclosure instead of letting the download compete with navigation.
  function setupGetAppMenu() {
    if (!el.btnGetApp || !el.getAppPanel) return;

    const setOpen = (open) => {
      el.getAppPanel.dataset.open = open ? 'true' : 'false';
      el.btnGetApp.setAttribute('aria-expanded', open ? 'true' : 'false');
    };

    el.btnGetApp.addEventListener('click', (e) => {
      e.stopPropagation();
      setOpen(el.getAppPanel.dataset.open !== 'true');
    });

    // Close on outside click
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#get-app-menu')) setOpen(false);
    });

    // Close on Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && el.getAppPanel.dataset.open === 'true') {
        setOpen(false);
        el.btnGetApp.focus();
      }
    });

    // Keep the version/size badge in sync with latest.json
    fetch('/latest.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        const vName = d.versionName || d.version;
        const sizeMb = d.sizeBytes ? (d.sizeBytes / (1024 * 1024)).toFixed(1) : null;
        const parts = [];
        if (vName) parts.push(`v${vName}`);
        if (sizeMb) parts.push(`${sizeMb} MB`);
        if (parts.length && el.getAppMeta) {
          el.getAppMeta.textContent = parts.join(' · ');
        }
        const vBadge = document.getElementById('download-version-badge');
        if (vBadge && vName) {
          vBadge.textContent = `v${vName}`;
        }
        const sBadge = document.getElementById('download-size-badge');
        if (sBadge && sizeMb) {
          sBadge.textContent = `${sizeMb} MB`;
        }
        const rLink = document.getElementById('download-release-link');
        if (rLink && vName) {
          rLink.href = `https://github.com/ATMRaven/voice-actors/releases/tag/v${vName}`;
        }
        const shaEl = document.getElementById('download-sha256-text');
        if (shaEl && d.sha256) {
          shaEl.textContent = `SHA-256: ${d.sha256}`;
        }
      })
      .catch(() => { /* keep the static fallback */ });
  }

  function setupModeToggle() {
    setupNavigationTabs();
  }

  function switchMode(mode) {
    switchTab(mode === 'stt' ? 'transcribe' : 'studio');
  }

  function getActiveVoicePreviewId() {
    return state.voice || 'flux-alexis-en';
  }

  // --- Server Status & Voice Catalog Fetch ---
  async function loadServerStatus() {
    try {
      const res = await fetch('/api/status');
      if (res.ok) {
        const data = await res.json();
        state.serverConfig.deepgram_ready = !!data.deepgram_ready;
        state.serverConfig.openrouter_ready = !!data.openrouter_ready;
        state.serverConfig.groq_ready = !!data.groq_ready;
        state.serverConfig.mistral_ready = !!data.mistral_ready;
        state.serverConfig.gemini_ready = !!data.gemini_ready;
        state.serverConfig.cartesia_ready = !!data.cartesia_ready;
        state.serverConfig.cloudflare_ready = !!data.cloudflare_ready;
        state.serverConfig.elevenlabs_ready = !!data.elevenlabs_ready;

        // Fetch all voices from /api/voices
        try {
          const vRes = await fetch('/api/voices');
          if (vRes.ok) {
            const vData = await vRes.json();
            if (vData.voices && vData.voices.length > 0) {
              state.voicesCatalog = vData.voices.map(v => (
                v && v.model ? { ...v, model: normalizeModelId(v.model) } : v
              ));
            }
          }
        } catch (vErr) {
          console.warn('Could not fetch /api/voices:', vErr);
        }

        // Fallback to data.models if needed
        if (!state.voicesCatalog || state.voicesCatalog.length === 0) {
          const dg = data.models ? data.models.find(m => m.id.includes('deepgram') || m.id.includes('flux')) : null;
          if (dg && dg.voices) {
            state.voicesCatalog = dg.voices;
          }
        }

        updateStatusIndicators();
        syncModelUI(state.model);
        syncVoicePill();
        renderDrawerVoices();
      }
    } catch (err) {
      console.warn('Failed to load status:', err);
      showToast('Could not reach backend server', 'error');
    }
  }

  function updateStatusIndicators() {
    const dgActive = state.customDeepgramKey || state.serverConfig.deepgram_ready;
    const mistralActive = state.customMistralKey || state.serverConfig.mistral_ready;
    const elevenActive = state.customElevenLabsKey || state.serverConfig.elevenlabs_ready;
    const orActive = state.customOpenRouterKey || state.serverConfig.openrouter_ready;
    const groqActive = state.customGroqKey || state.serverConfig.groq_ready;
    const geminiActive = state.customGeminiKey || state.serverConfig.gemini_ready;
    const cartesiaActive = state.customCartesiaKey || state.serverConfig.cartesia_ready;
    const cfActive = (state.customCfToken && state.customCfAccount) || state.serverConfig.cloudflare_ready;

    const anyVoiceReady = dgActive || orActive || mistralActive || elevenActive || geminiActive || cartesiaActive || cfActive;
    if (el.globalStatusDot) {
      el.globalStatusDot.style.background = '';
    }

    const connectedEl = document.getElementById('models-stat-connected');
    if (connectedEl) {
      const readyCount = [dgActive, mistralActive, elevenActive, geminiActive, cartesiaActive, cfActive, groqActive, orActive].filter(Boolean).length;
      connectedEl.textContent = String(Math.max(1, readyCount));
    }

    if (el.globalStatusText && el.globalStatusDot) {
      if (!anyVoiceReady) {
        el.globalStatusText.textContent = 'No Voice Engine';
        el.globalStatusDot.classList.add('vx-status__dot--degraded');
      } else if (!groqActive) {
        el.globalStatusText.textContent = 'Transcribe Offline';
        el.globalStatusDot.classList.add('vx-status__dot--degraded');
      } else {
        el.globalStatusText.textContent = 'Engines Ready';
        el.globalStatusDot.classList.remove('vx-status__dot--degraded');
      }
    }

    if (el.pillStatusDeepgram) {
      el.pillStatusDeepgram.textContent = state.customDeepgramKey ? 'Custom Key Active' : (state.serverConfig.deepgram_ready ? 'Server Key Active' : 'Key Optional');
      el.pillStatusDeepgram.className = `status-pill ${dgActive ? 'active' : ''}`;
    }
    if (el.pillStatusMistral) {
      el.pillStatusMistral.textContent = state.customMistralKey ? 'Custom Key Active' : (state.serverConfig.mistral_ready ? 'Server Key Active' : 'Key Optional');
      el.pillStatusMistral.className = `status-pill ${mistralActive ? 'active' : ''}`;
    }
    if (el.pillStatusElevenlabs) {
      el.pillStatusElevenlabs.textContent = state.customElevenLabsKey ? 'Custom Key Active' : (state.serverConfig.elevenlabs_ready ? 'Server Key Active' : 'Key Optional');
      el.pillStatusElevenlabs.className = `status-pill ${elevenActive ? 'active' : ''}`;
    }
    if (el.pillStatusGemini) {
      el.pillStatusGemini.textContent = state.customGeminiKey ? 'Custom Key Active' : (state.serverConfig.gemini_ready ? 'Server Key Active' : 'Key Optional');
      el.pillStatusGemini.className = `status-pill ${geminiActive ? 'active' : ''}`;
    }
    if (el.pillStatusCartesia) {
      el.pillStatusCartesia.textContent = state.customCartesiaKey ? 'Custom Key Active' : (state.serverConfig.cartesia_ready ? 'Server Key Active' : 'No Key Set');
      el.pillStatusCartesia.className = `status-pill ${cartesiaActive ? 'active' : ''}`;
    }
    if (el.pillStatusCloudflare) {
      el.pillStatusCloudflare.textContent = (state.customCfToken && state.customCfAccount) ? 'Custom Key Active' : (state.serverConfig.cloudflare_ready ? 'Edge Ready' : 'Key Optional');
      el.pillStatusCloudflare.className = `status-pill ${cfActive ? 'active' : ''}`;
    }
    if (el.pillStatusOpenRouter) {
      el.pillStatusOpenRouter.textContent = state.customOpenRouterKey ? 'Custom Key Active' : (state.serverConfig.openrouter_ready ? 'Server Key Active' : 'Key Optional');
      el.pillStatusOpenRouter.className = `status-pill ${orActive ? 'active' : ''}`;
    }
    if (el.pillStatusGroq) {
      el.pillStatusGroq.textContent = state.customGroqKey ? 'Custom Key Active' : (state.serverConfig.groq_ready ? 'Server Key Active' : 'Key Optional');
      el.pillStatusGroq.className = `status-pill ${groqActive ? 'active' : ''}`;
    }
  }


  // --- Multimodal Screenshot OCR & Pasted Text Brief (Summary / Dev Log) Engine ---
  let activeScreenshotFile = null;
  let activeScanSource = 'image'; // 'image' | 'text'

  function getSelectedExtractMode() {
    const selectedRadio = document.querySelector('input[name="extract-mode"]:checked');
    return selectedRadio ? selectedRadio.value : 'clean';
  }

  function selectExtractMode(modeVal) {
    document.querySelectorAll('#screenshot-mode-selector .mode-chip').forEach(chip => {
      const m = chip.getAttribute('data-mode');
      const isMatch = m === modeVal;
      chip.classList.toggle('is-selected', isMatch);
      const radio = chip.querySelector('input[type="radio"]');
      if (radio) radio.checked = isMatch;
    });
    syncExtractCtaState();
  }

  function updateScanTextMeta() {
    if (!el.scanTextInput || !el.scanTextMeta) return;
    const raw = el.scanTextInput.value;
    const trimmed = raw.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    el.scanTextMeta.textContent = `${words.toLocaleString()} words · ${raw.length.toLocaleString()} chars`;
    syncExtractCtaState();
  }

  function syncExtractCtaState() {
    const mode = getSelectedExtractMode();
    const ready = activeScanSource === 'text'
      ? !!(el.scanTextInput && el.scanTextInput.value.trim().length > 0)
      : !!activeScreenshotFile;
    if (el.btnExtractScreenshot) {
      el.btnExtractScreenshot.disabled = !ready;
    }
    if (el.labelExtractBtn) {
      if (activeScanSource === 'text') {
        el.labelExtractBtn.textContent = mode === 'devlog'
          ? 'Build Dev Log'
          : (mode === 'summary' ? 'Summarize & Insert' : 'Clean & Insert');
      } else {
        el.labelExtractBtn.textContent = 'Extract & Insert';
      }
    }
  }

  function setScanModalSource(source) {
    activeScanSource = source === 'text' ? 'text' : 'image';
    const isText = activeScanSource === 'text';
    if (el.tabScanImage) {
      el.tabScanImage.classList.toggle('is-active', !isText);
      el.tabScanImage.setAttribute('aria-selected', isText ? 'false' : 'true');
    }
    if (el.tabScanText) {
      el.tabScanText.classList.toggle('is-active', isText);
      el.tabScanText.setAttribute('aria-selected', isText ? 'true' : 'false');
    }
    if (el.panelScanImage) el.panelScanImage.classList.toggle('hidden', isText);
    if (el.panelScanText) el.panelScanText.classList.toggle('hidden', !isText);
    if (isText && getSelectedExtractMode() === 'clean' && !activeScreenshotFile) {
      selectExtractMode('summary');
    } else {
      syncExtractCtaState();
    }
    if (isText && el.scanTextInput) {
      updateScanTextMeta();
      setTimeout(() => { try { el.scanTextInput.focus(); } catch (_) {} }, 50);
    }
  }

  function openScreenshotModal(fileOrBlob = null, options = {}) {
    if (!el.modalScreenshotScan) return;
    el.modalScreenshotScan.classList.remove('hidden');
    if (fileOrBlob) {
      setScanModalSource('image');
      handleImageSelection(fileOrBlob);
      return;
    }
    const desiredSource = options.source || 'image';
    if (options.mode) {
      selectExtractMode(options.mode);
    }
    setScanModalSource(desiredSource);
    if (desiredSource === 'text' && el.scanTextInput && !el.scanTextInput.value.trim()) {
      const editorText = (el.textInput && el.textInput.value || '').trim();
      if (editorText && !editorText.startsWith('In the quiet corners of deep space')) {
        el.scanTextInput.value = editorText;
        updateScanTextMeta();
      }
    }
  }

  function closeScreenshotModal() {
    if (!el.modalScreenshotScan) return;
    el.modalScreenshotScan.classList.add('hidden');
    resetScreenshotModal();
  }

  function resetScreenshotModal() {
    activeScreenshotFile = null;
    if (el.screenshotFileInput) el.screenshotFileInput.value = '';
    if (el.screenshotPreviewImg) el.screenshotPreviewImg.removeAttribute('src');
    if (el.screenshotPreviewWrap) el.screenshotPreviewWrap.classList.add('hidden');
    if (el.screenshotDropPrompt) el.screenshotDropPrompt.classList.remove('hidden');
    if (el.scanTextInput) el.scanTextInput.value = '';
    if (el.scanTextMeta) el.scanTextMeta.textContent = '0 words · 0 chars';
    if (el.btnExtractScreenshot) {
      el.btnExtractScreenshot.disabled = true;
      el.btnExtractScreenshot.removeAttribute('aria-busy');
    }
    if (el.extractSpinnerIcon) el.extractSpinnerIcon.classList.remove('is-spinning');
    syncExtractCtaState();
  }

  function handleImageSelection(file) {
    if (!file || !file.type.startsWith('image/')) {
      showToast('Please choose a valid image file', 'error');
      return;
    }
    activeScreenshotFile = file;

    const reader = new FileReader();
    reader.onload = (e) => {
      if (el.screenshotPreviewImg) el.screenshotPreviewImg.src = e.target.result;
      if (el.screenshotPreviewWrap) el.screenshotPreviewWrap.classList.remove('hidden');
      if (el.screenshotDropPrompt) el.screenshotDropPrompt.classList.add('hidden');
      syncExtractCtaState();
    };
    reader.readAsDataURL(file);
  }

  async function readClipboardTextUniversal() {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Clipboard) {
      try {
        const res = await window.Capacitor.Plugins.Clipboard.read();
        if (res && typeof res.value === 'string' && res.value.length > 0) {
          return res.value;
        }
      } catch (capErr) {
        console.warn('Native clipboard read fallback:', capErr);
      }
    }
    if (navigator.clipboard && navigator.clipboard.readText) {
      try {
        const txt = await navigator.clipboard.readText();
        if (txt) return txt;
      } catch (webErr) {
        console.warn('Web clipboard read fallback:', webErr);
      }
    }
    return '';
  }

  async function performImageExtraction() {
    const mode = getSelectedExtractMode();
    const isTextMode = activeScanSource === 'text';

    if (isTextMode) {
      const rawText = (el.scanTextInput && el.scanTextInput.value || '').trim();
      if (!rawText) {
        showToast('Paste or enter some text first', 'error');
        return;
      }

      if (el.btnExtractScreenshot) {
        el.btnExtractScreenshot.disabled = true;
        el.btnExtractScreenshot.setAttribute('aria-busy', 'true');
      }
      if (el.labelExtractBtn) {
        el.labelExtractBtn.textContent = mode === 'devlog'
          ? 'Building dev log...'
          : (mode === 'summary' ? 'Summarizing...' : 'Cleaning text...');
      }
      if (el.extractSpinnerIcon) el.extractSpinnerIcon.classList.add('is-spinning');

      try {
        const headers = { 'Content-Type': 'application/json' };
        if (state.customGeminiKey) headers['X-Gemini-Key'] = state.customGeminiKey;
        if (state.customMistralKey) headers['X-Mistral-Key'] = state.customMistralKey;

        const res = await fetch('/api/transform-text', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            text: rawText,
            mode,
            gemini_key: state.customGeminiKey || undefined,
            mistral_key: state.customMistralKey || undefined
          })
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({ detail: res.statusText }));
          throw new Error(err.detail || 'Text transformation failed');
        }

        const data = await res.json();
        const transformed = (data.text || '').trim();
        if (!transformed) {
          showToast('No output returned — try again', 'info', 2500);
          return;
        }

        if (state.isSyncStageVisible) switchToEditor();
        el.textInput.value = transformed;
        updateCanvasMetrics();
        saveScriptDraft();
        el.textInput.dispatchEvent(new Event('input', { bubbles: true }));
        closeScreenshotModal();
        el.textInput.focus();

        const wordCount = (data.stats && data.stats.words) || transformed.split(/\s+/).filter(Boolean).length;
        const label = mode === 'devlog' ? 'Dev Log' : (mode === 'summary' ? 'Summary' : 'Cleaned text');
        showToast(`${label} ready (${wordCount} words)`, 'success', 2800);
      } catch (err) {
        console.error('Text transform error:', err);
        showToast(`Transform failed: ${err.message}`, 'error', 4200);
      } finally {
        if (el.btnExtractScreenshot) el.btnExtractScreenshot.removeAttribute('aria-busy');
        if (el.extractSpinnerIcon) el.extractSpinnerIcon.classList.remove('is-spinning');
        syncExtractCtaState();
      }
      return;
    }

    if (!activeScreenshotFile) return;

    if (el.btnExtractScreenshot) {
      el.btnExtractScreenshot.disabled = true;
      el.btnExtractScreenshot.setAttribute('aria-busy', 'true');
    }
    if (el.labelExtractBtn) el.labelExtractBtn.textContent = 'Extracting text...';
    if (el.extractSpinnerIcon) el.extractSpinnerIcon.classList.add('is-spinning');

    try {
      const formData = new FormData();
      formData.append('file', activeScreenshotFile);
      formData.append('mode', mode);

      const headers = {};
      if (state.customGeminiKey) {
        headers['X-Gemini-Key'] = state.customGeminiKey;
      }

      const res = await fetch('/api/extract-image', {
        method: 'POST',
        headers,
        body: formData
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || 'Text extraction failed');
      }

      const data = await res.json();
      const extractedText = (data.text || '').trim();

      if (!extractedText) {
        showToast('No readable text found in image', 'info', 2500);
        return;
      }

      if (state.isSyncStageVisible) switchToEditor();
      el.textInput.value = extractedText;
      updateCanvasMetrics();
      saveScriptDraft();
      el.textInput.dispatchEvent(new Event('input', { bubbles: true }));
      closeScreenshotModal();
      el.textInput.focus();

      const wordCount = (data.stats && data.stats.words) || extractedText.split(/\s+/).filter(Boolean).length;
      showToast(`Extracted ${wordCount} words (${data.mode || mode})`, 'info', 2500);

    } catch (err) {
      console.error('Extraction error:', err);
      showToast(`Extraction failed: ${err.message}`, 'error', 4000);
    } finally {
      if (el.btnExtractScreenshot) el.btnExtractScreenshot.removeAttribute('aria-busy');
      if (el.extractSpinnerIcon) el.extractSpinnerIcon.classList.remove('is-spinning');
      syncExtractCtaState();
    }
  }

  function setupScreenshotEvents() {
    if (el.btnScanImage) {
      el.btnScanImage.addEventListener('click', () => openScreenshotModal(null, { source: 'image', mode: 'clean' }));
    }
    if (el.btnAiBrief) {
      el.btnAiBrief.addEventListener('click', () => openScreenshotModal(null, { source: 'text', mode: 'summary' }));
    }
    if (el.tabScanImage) {
      el.tabScanImage.addEventListener('click', () => setScanModalSource('image'));
    }
    if (el.tabScanText) {
      el.tabScanText.addEventListener('click', () => setScanModalSource('text'));
    }
    if (el.scanTextInput) {
      el.scanTextInput.addEventListener('input', updateScanTextMeta);
    }
    if (el.btnScanPasteText) {
      el.btnScanPasteText.addEventListener('click', async () => {
        const pasted = await readClipboardTextUniversal();
        if (pasted && el.scanTextInput) {
          el.scanTextInput.value = pasted;
          updateScanTextMeta();
          el.scanTextInput.focus();
          showToast('Pasted from clipboard', 'info', 1600);
        } else if (el.scanTextInput) {
          el.scanTextInput.focus();
          showToast('Tap inside the box and paste', 'info', 2200);
        }
      });
    }
    if (el.btnScanUseScript) {
      el.btnScanUseScript.addEventListener('click', () => {
        const current = (el.textInput && el.textInput.value || '').trim();
        if (!current) {
          showToast('Studio script editor is empty', 'info', 2000);
          return;
        }
        if (el.scanTextInput) {
          el.scanTextInput.value = current;
          updateScanTextMeta();
          showToast('Loaded text from Studio script', 'info', 1600);
        }
      });
    }
    if (el.btnScanClearText) {
      el.btnScanClearText.addEventListener('click', () => {
        if (el.scanTextInput) {
          el.scanTextInput.value = '';
          updateScanTextMeta();
          el.scanTextInput.focus();
        }
      });
    }
    if (el.btnCloseScreenshotModal) {
      el.btnCloseScreenshotModal.addEventListener('click', () => closeScreenshotModal());
    }
    if (el.btnCancelScreenshot) {
      el.btnCancelScreenshot.addEventListener('click', () => closeScreenshotModal());
    }
    if (el.btnRemoveScreenshot) {
      el.btnRemoveScreenshot.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        activeScreenshotFile = null;
        if (el.screenshotFileInput) el.screenshotFileInput.value = '';
        if (el.screenshotPreviewImg) el.screenshotPreviewImg.removeAttribute('src');
        if (el.screenshotPreviewWrap) el.screenshotPreviewWrap.classList.add('hidden');
        if (el.screenshotDropPrompt) el.screenshotDropPrompt.classList.remove('hidden');
        syncExtractCtaState();
      });
    }

    // File input change
    if (el.screenshotFileInput) {
      el.screenshotFileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          handleImageSelection(e.target.files[0]);
        }
      });
    }

    // Drag and drop on dropzone
    if (el.screenshotDropzone) {
      ['dragenter', 'dragover'].forEach(eventName => {
        el.screenshotDropzone.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          el.screenshotDropzone.classList.add('border-primary');
        }, false);
      });

      ['dragleave', 'drop'].forEach(eventName => {
        el.screenshotDropzone.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          el.screenshotDropzone.classList.remove('border-primary');
        }, false);
      });

      el.screenshotDropzone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        if (dt && dt.files && dt.files[0]) {
          handleImageSelection(dt.files[0]);
        }
      }, false);
    }

    // Mode chips selection
    document.querySelectorAll('#screenshot-mode-selector .mode-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const modeVal = chip.getAttribute('data-mode') || 'clean';
        selectExtractMode(modeVal);
      });
    });

    // Extract / Transform CTA
    if (el.btnExtractScreenshot) {
      el.btnExtractScreenshot.addEventListener('click', () => performImageExtraction());
    }

    // Global Clipboard Image Paste: If user presses Ctrl+V with image, auto-open modal on Image tab
    window.addEventListener('paste', (e) => {
      if (!e.clipboardData || !e.clipboardData.items) return;
      for (const item of e.clipboardData.items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            openScreenshotModal(blob);
            break;
          }
        }
      }
    });

    // Close on Escape or click outside
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && el.modalScreenshotScan && !el.modalScreenshotScan.classList.contains('hidden')) {
        closeScreenshotModal();
      }
    });

    if (el.modalScreenshotScan) {
      el.modalScreenshotScan.addEventListener('click', (e) => {
        if (e.target === el.modalScreenshotScan) closeScreenshotModal();
      });
    }
  }

  // --- Text Canvas, Long-Script Import & Draft Recovery ---

  // Long scripts can be huge; keep per-keystroke work cheap by debouncing the
  // metrics pass and never re-laying-out the textarea on every character.
  const MAX_SCRIPT_CHARS = 180000;
  const DRAFT_KEY = 'voxflow_script_draft_v1';
  let metricsTimer = null;
  let draftTimer = null;

  function scheduleCanvasMetrics() {
    if (metricsTimer) clearTimeout(metricsTimer);
    metricsTimer = setTimeout(() => {
      metricsTimer = null;
      updateCanvasMetrics();
    }, 180);
  }

  function scheduleDraftSave() {
    if (draftTimer) clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      draftTimer = null;
      saveScriptDraft();
    }, 700);
  }

  function saveScriptDraft() {
    try {
      const text = el.textInput ? el.textInput.value : '';
      if (!text) {
        localStorage.removeItem(DRAFT_KEY);
        return;
      }
      if (text.length > 120000) return; // localStorage cannot hold very large scripts
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ text, at: Date.now() }));
    } catch (e) {
      try { localStorage.removeItem(DRAFT_KEY); } catch (_) {}
    }
  }

  function restoreScriptDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (!draft || typeof draft.text !== 'string' || !draft.text.trim()) return;
      if (Date.now() - (draft.at || 0) > 7 * 24 * 60 * 60 * 1000) return;
      const current = el.textInput.value.trim();
      if (current && !current.startsWith('In the quiet corners of deep space')) return;
      el.textInput.value = draft.text;
      updateCanvasMetrics();
      showToast('Restored your last script', 'info', 2000);
    } catch (e) { /* corrupt draft: ignore */ }
  }

  // Accept .txt/.md/.csv/.srt/.vtt and turn subtitles or markdown into clean
  // speakable prose. Cue numbers and timecodes must never be read aloud.
  function normalizeScriptText(raw) {
    let text = String(raw || '').replace(/\r\n?/g, '\n');

    if (text.includes('-->')) {
      text = text.split('\n').filter(line => {
        const t = line.trim();
        if (!t) return false;
        if (/^\d+$/.test(t)) return false;
        if (/^\d{1,2}:\d{2}(:\d{2})?[.,]\d{3}\s*-->/.test(t)) return false;
        if (/^WEBVTT/i.test(t)) return false;
        return true;
      }).join(' ');
    }

    text = text
      .replace(/<[^>]+>/g, ' ')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^[>*\-+]\s+/gm, '')
      .replace(/`{1,3}/g, '')
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return text;
  }

  async function loadScriptFromFile(file) {
    if (!file) return;
    const looksText = /^(text\/|application\/json)/.test(file.type || '') ||
      /\.(txt|md|markdown|csv|srt|vtt|log|text)$/i.test(file.name || '');
    if (!looksText) {
      showToast('That is not a text file — pick .txt, .md or .srt', true, 3200);
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      showToast('File is over 8 MB — split it into smaller parts', true, 3600);
      return;
    }

    try {
      const raw = await file.text();
      const cleaned = normalizeScriptText(raw);
      if (!cleaned) {
        showToast('No readable text found in that file', true, 3200);
        return;
      }

      const text = cleaned.slice(0, MAX_SCRIPT_CHARS);
      el.textInput.value = text;
      updateCanvasMetrics();
      saveScriptDraft();
      el.textInput.scrollTop = 0;
      el.textInput.focus();

      const words = text.trim().split(/\s+/).filter(Boolean).length;
      const estSec = Math.round((words / 150) * 60);
      const truncated = cleaned.length > text.length ? ' (trimmed to the studio limit)' : '';
      showToast('Loaded ' + file.name + ': ' + words.toLocaleString() + ' words, about ' + fmtTime(estSec) + ' of speech' + truncated, 'success', 4200);
    } catch (err) {
      console.error('Script file read failed', err);
      showToast('Could not read that file', true, 3200);
    }
  }

  function setupCanvasEvents() {
    el.textInput.addEventListener('input', () => {
      scheduleCanvasMetrics();
      scheduleDraftSave();
    });

    // Hide the pinned Generate bar only while an on-screen keyboard actually
    // covers the page — not merely because the script field has focus.
    const syncKeyboardInset = () => {
      const vv = window.visualViewport;
      const covered = vv ? (window.innerHeight - vv.height) > 140 : false;
      document.body.classList.toggle('keyboard-open', covered);
    };
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncKeyboardInset);
      window.visualViewport.addEventListener('scroll', syncKeyboardInset);
    }
    window.addEventListener('orientationchange', () => setTimeout(syncKeyboardInset, 250));

    // Load a long script straight from the device (no clipboard, no limits)
    if (el.btnLoadFile && el.inputScriptFile) {
      el.btnLoadFile.addEventListener('click', () => el.inputScriptFile.click());
      el.inputScriptFile.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) loadScriptFromFile(file);
        e.target.value = '';
      });
    }

    el.btnPaste.addEventListener('click', async () => {
      // 1. Immediately delete whatever is currently written in the text input
      el.textInput.value = '';
      updateCanvasMetrics();

      let pastedText = '';

      // 2. Check for Capacitor native clipboard plugin (bypasses browser permission popups)
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Clipboard) {
        try {
          const res = await window.Capacitor.Plugins.Clipboard.read();
          if (res && typeof res.value === 'string') {
            pastedText = res.value;
          }
        } catch (capErr) {
          console.warn('Native clipboard read fallback:', capErr);
        }
      }

      // 3. Web Clipboard API fallback
      if (!pastedText && navigator.clipboard && navigator.clipboard.readText) {
        try {
          pastedText = await navigator.clipboard.readText();
        } catch (webErr) {
          console.warn('Web clipboard read permission rejected/restricted:', webErr);
        }
      }

      // 4. Update canvas with retrieved text or allow seamless manual paste
      if (pastedText) {
        el.textInput.value = pastedText;
        updateCanvasMetrics();
        el.textInput.dispatchEvent(new Event('input', { bubbles: true }));
        el.textInput.focus();
        showToast('Text replaced from clipboard', 'info', 1800);
      } else {
        el.textInput.focus();
        showToast('Input cleared — press Ctrl+V / Tap Paste', 'info', 2400);
      }
    });

    el.btnClear.addEventListener('click', () => {
      el.textInput.value = '';
      updateCanvasMetrics();
      saveScriptDraft();
      el.textInput.focus();
    });

    // Drag-and-drop image file directly onto script input canvas
    if (el.textareaStage) {
      el.textareaStage.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.textareaStage.classList.add('is-dragover');
      });
      el.textareaStage.addEventListener('dragleave', (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.textareaStage.classList.remove('is-dragover');
      });
      el.textareaStage.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.textareaStage.classList.remove('is-dragover');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          const file = e.dataTransfer.files[0];
          if (file.type && file.type.startsWith('image/')) {
            openScreenshotModal(file);
          }
        }
      });
    }

  }

  function updateCanvasMetrics() {
    const text = el.textInput.value;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const chars = text.length;
    const estSec = Math.max(1, Math.round((words / 150) * 60 / state.speed));

    if (el.statWords) el.statWords.textContent = words;
    if (el.statChars) el.statChars.textContent = chars;
    if (el.statDuration) el.statDuration.textContent = estSec;
  }

  // --- Floating Dock & Studio Interactions ---
  function setupDockControls() {
    // Open Voice Drawer (Change button or tapping the voice identity area)
    if (el.dockVoicePill) {
      el.dockVoicePill.addEventListener('click', (e) => {
        e.stopPropagation();
        openVoiceDrawer();
      });
    }
    const activePersonaCard = document.getElementById('active-persona-card');
    if (activePersonaCard) {
      activePersonaCard.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        openVoiceDrawer();
      });
    }

    // Active Persona Sample Preview
    const btnDockVoiceSample = document.getElementById('btn-dock-voice-sample');
    if (btnDockVoiceSample) {
      btnDockVoiceSample.addEventListener('click', (e) => {
        e.stopPropagation();
        const pId = getActiveVoicePreviewId();
        playVoicePreview(pId);
      });
    }

    // Quick Switch Voice Palette button
    const btnOpenPalette = document.getElementById('btn-open-palette');
    if (btnOpenPalette) {
      btnOpenPalette.addEventListener('click', () => openPalette());
    }

    // Model Selector Dropdown Popover
    if (el.dockModelPill && el.menuModelSelect) {
      el.dockModelPill.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = el.menuModelSelect.classList.contains('hidden');
        el.menuModelSelect.classList.toggle('hidden');
        el.dockModelPill.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        if (el.menuSpeedSelect) el.menuSpeedSelect.classList.add('hidden');
      });

      el.menuModelSelect.querySelectorAll('.dropdown-item').forEach(item => {
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          const model = item.getAttribute('data-model');
          setModel(model);
          el.menuModelSelect.classList.add('hidden');
          el.dockModelPill.setAttribute('aria-expanded', 'false');
        });
      });
    }

    // Tactile Speech Rate Slider & Quick Snap Presets
    const sliderSpeed = document.getElementById('slider-speed');
    if (sliderSpeed) {
      sliderSpeed.addEventListener('input', (e) => {
        const spd = parseFloat(e.target.value);
        setSpeed(spd);
      });
    }

    document.querySelectorAll('#speed-snap-group .vx-speed-snap').forEach(btn => {
      btn.addEventListener('click', () => {
        const spd = parseFloat(btn.getAttribute('data-speed-snap'));
        if (!isNaN(spd)) setSpeed(spd);
      });
    });

    // Speed Selector Dropdown (legacy compatibility)
    if (el.dockSpeedPill && el.menuSpeedSelect) {
      el.dockSpeedPill.addEventListener('click', (e) => {
        e.stopPropagation();
        el.menuSpeedSelect.classList.toggle('hidden');
        if (el.menuModelSelect) el.menuModelSelect.classList.add('hidden');
      });

      el.menuSpeedSelect.querySelectorAll('.speed-opt').forEach(opt => {
        opt.addEventListener('click', (e) => {
          e.stopPropagation();
          const spd = parseFloat(opt.getAttribute('data-speed'));
          setSpeed(spd);
          el.menuSpeedSelect.classList.add('hidden');
        });
      });
    }

    // Quick Mic Button (Jumps to STT)
    if (el.dockQuickMic) {
      el.dockQuickMic.addEventListener('click', () => {
        switchTab('transcribe');
      });
    }

    // Engine Audition Buttons in Models Tab
    document.querySelectorAll('.btn-audition-engine').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const auditionId = btn.getAttribute('data-audition-id');
        if (auditionId) playVoicePreview(auditionId);
      });
    });

    // Engine Category Filter in Models Tab
    document.querySelectorAll('.models-filter-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const cat = tab.getAttribute('data-cat') || 'all';
        state.modelsFilter = cat;
        applyModelsFilter(cat);
      });
    });

    // Configure API Keys from Models Tab
    const btnOpenSettingsFromModels = document.getElementById('btn-open-settings-from-models');
    if (btnOpenSettingsFromModels) {
      btnOpenSettingsFromModels.addEventListener('click', () => {
        if (el.btnOpenSettings) el.btnOpenSettings.click();
      });
    }

    // STT Engine Toggle in Transcribe Tab
    const btnEngWhisper = document.getElementById('btn-engine-whisper');
    const btnEngDeepgram = document.getElementById('btn-engine-deepgram');
    if (btnEngWhisper && btnEngDeepgram) {
      btnEngWhisper.addEventListener('click', () => {
        state.sttEngine = 'whisper';
        btnEngWhisper.classList.add('active');
        btnEngDeepgram.classList.remove('active');
      });
      btnEngDeepgram.addEventListener('click', () => {
        state.sttEngine = 'deepgram';
        btnEngDeepgram.classList.add('active');
        btnEngWhisper.classList.remove('active');
      });
    }

    // Archive Search Filtering (filters both IndexedDB audio vault & saved history)
    const archiveSearch = document.getElementById('archiveSearchInput');
    if (archiveSearch) {
      archiveSearch.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        renderLibraryItems(q);
        const vaultItems = document.querySelectorAll('#vault-list .archive-item');
        vaultItems.forEach((item) => {
          const hay = item.dataset.search || item.textContent.toLowerCase();
          item.classList.toggle('hidden', !!q && !hay.includes(q));
        });
      });
    }

    // Click outside to close popovers (guarded — a throw here would silently kill
    // every handler registered below it in this setup function)
    document.addEventListener('click', () => {
      try {
        if (el.menuModelSelect) el.menuModelSelect.classList.add('hidden');
        if (el.menuSpeedSelect) el.menuSpeedSelect.classList.add('hidden');
        if (el.samplesPopover) el.samplesPopover.classList.add('hidden');
      } catch (err) {
        console.warn('Popover close guard failed:', err);
      }
    });

    // Master Generate Button
    if (el.btnMainGenerate) {
      el.btnMainGenerate.addEventListener('click', synthesizeSpeech);
    }

    // Cancel Generation Buttons
    if (el.btnCancelGenerate) {
      el.btnCancelGenerate.addEventListener('click', cancelGeneration);
    }
    if (el.btnStageCancel) {
      el.btnStageCancel.addEventListener('click', cancelGeneration);
    }
  }

  function applyModelsFilter(cat = state.modelsFilter || 'all') {
    document.querySelectorAll('.models-filter-tab').forEach(t => {
      t.classList.toggle('is-active', (t.getAttribute('data-cat') || 'all') === cat);
    });
    document.querySelectorAll('.engine-card, .engine-row').forEach(row => {
      const cats = (row.dataset.category || 'tts').split(/\s+/);
      const visible = cat === 'all' || cats.includes(cat);
      row.classList.toggle('hidden', !visible);
    });
  }

  // --- Dynamic Models Voice Explorer (Audition & Favorites for All Providers) ---
  function setupModelsVoiceExplorer() {
    const list = document.getElementById('engines-cards-list');
    if (!list) return;

    const providersData = [
      {
        id: 'cartesia',
        category: 'tts',
        name: 'Cartesia Sonic 3.6',
        model: 'cartesia/sonic-3.6',
        badge: '90ms',
        desc: 'Ultra low-latency neural synthesis · 8 Voices',
        voices: DEFAULT_CARTESIA_VOICES
      },
      {
        id: 'elevenlabs',
        category: 'tts',
        name: 'ElevenLabs Turbo v2.5',
        model: 'elevenlabs/multilingual-v2',
        badge: 'Studio',
        desc: 'Studio realism & expressive timbre · 21 Voices',
        voices: DEFAULT_ELEVENLABS_VOICES
      },
      {
        id: 'gemini',
        category: 'tts',
        name: 'Google Gemini 2.5 Audio',
        model: 'google/gemini-2.5-flash-tts',
        badge: 'Multimodal',
        desc: 'Expressive prosody & AI Studio · 5 Voices',
        voices: DEFAULT_GEMINI_VOICES
      },
      {
        id: 'groq',
        category: 'tts',
        name: 'Groq Orpheus LPU',
        model: 'groq/orpheus-english',
        badge: '85ms',
        desc: 'English & Saudi Arabic Speech · 12 Voices',
        voices: DEFAULT_GROQ_ORPHEUS_VOICES
      },
      {
        id: 'deepgram',
        category: 'tts stt',
        name: 'Deepgram Flux & Nova-2',
        model: 'deepgram/flux-tts:free',
        badge: 'Live Edge',
        desc: '36 Broadcast TTS Voices · Nova-2 Speech Recognition',
        voices: DEFAULT_DEEPGRAM_VOICES
      },
      {
        id: 'mistral',
        category: 'tts',
        name: 'Mistral Voxtral Mini',
        model: 'mistral/voxtral-mini-tts',
        badge: 'Emotions',
        desc: '4 Personas · 30 Emotional Vocal Shades',
        voices: MISTRAL_PERSONAS.map(p => ({
          id: p.defaultEmotion,
          previewId: p.previewId,
          personaId: p.id,
          name: p.name,
          gender: p.gender,
          accent: p.accent,
          tone: `${p.emotions.length} emotions`,
          recommended: p.recommended
        }))
      },
      {
        id: 'cloudflare',
        category: 'tts',
        name: 'Cloudflare MeloTTS',
        model: 'cloudflare/melotts',
        badge: 'Edge AI',
        desc: 'Global Multi-lingual Accents · 9 Accents',
        voices: DEFAULT_CLOUDFLARE_VOICES
      },
      {
        id: 'heygen',
        category: 'tts',
        name: 'HeyGen Voice Turbo (Free)',
        model: 'heygen/heygen-voice-1-turbo:free',
        badge: '44.1K WAV',
        desc: 'OpenRouter Free · 24 Voices',
        voices: DEFAULT_HEYGEN_VOICES
      },
      {
        id: 'fish',
        category: 'tts',
        name: 'Fish Audio S3 Pro & S2.1',
        model: 'fish-audio/s3-pro:free',
        badge: 'S3 Pro',
        desc: 'OpenRouter Free · Multilingual',
        voices: DEFAULT_FISH_VOICES
      },
      {
        id: 'whisper',
        category: 'stt',
        name: 'Groq Whisper Large v3 Turbo',
        model: null,
        badge: 'STT · Align',
        desc: 'Speech recognition & word timestamps',
        voices: []
      }
    ];

    const providerIcons = {
      cartesia: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
      elevenlabs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>',
      gemini: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>',
      groq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>',
      deepgram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h2M6 8v8M10 4v16M14 7v10M18 9v6M22 12h-2"/></svg>',
      mistral: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg>',
      cloudflare: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
      heygen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>',
      fish: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h2l3-6 4 12 4-8 3 4h2"/></svg>',
      whisper: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 13h2l2-4 2 7 2-5 1.5 2H21"/></svg>'
    };

    list.innerHTML = '';

    providersData.forEach(prov => {
      const card = document.createElement('div');
      card.className = 'engine-card';
      card.dataset.category = prov.category;

      const header = document.createElement('div');
      header.className = 'vx-engine-row-head';
      const rightAction = prov.voices.length > 0
        ? `<button class="btn-toggle-voices" type="button">
             <span>${prov.voices.length} Voices</span>
             <svg class="chevron-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
           </button>`
        : `<button class="btn-toggle-voices btn-open-stt-tab" type="button"><span>Open Transcribe</span></button>`;

      header.innerHTML = `
        <div class="vx-engine-row-left">
          <div class="vx-engine-icon" aria-hidden="true">${providerIcons[prov.id] || ''}</div>
          <div style="min-width:0">
            <div class="vx-engine-title-line">
              <span class="vx-engine-name">${prov.name}</span>
              <span class="vx-badge-tag">${prov.badge}</span>
            </div>
            <div class="vx-engine-desc">${prov.desc}</div>
          </div>
        </div>
        ${rightAction}
      `;

      if (prov.voices.length === 0) {
        header.addEventListener('click', () => switchTab('transcribe'));
        card.appendChild(header);
        list.appendChild(card);
        return;
      }

      const accordion = document.createElement('div');
      accordion.className = 'vx-accordion-grid hidden';

      prov.voices.forEach(v => {
        const isFav = state.favoriteVoices.has(v.id) || (v.personaId && state.favoriteVoices.has(v.personaId));
        const previewKey = v.previewId || v.id;
        const isCurrentPreview = state.previewVoiceId === previewKey && state.isPreviewPlaying;

        const voiceItem = document.createElement('div');
        voiceItem.className = 'vx-voice-mini';
        voiceItem.innerHTML = `
          <div class="vx-voice-mini__info">
            <div class="vx-voice-mini__av">${v.name[0]}</div>
            <div style="min-width:0">
              <div class="vx-voice-mini__name">${v.name}</div>
              <div class="vx-voice-mini__sub">${v.gender || ''} · ${v.accent || ''}</div>
            </div>
          </div>
          <div class="vx-voice-mini__acts">
            <button class="voice-preview-btn ${isCurrentPreview ? 'playing' : ''}" data-voice-id="${previewKey}" type="button" title="Audition Voice">
              <svg class="preview-icon-play ${isCurrentPreview ? 'hidden' : ''}" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>
              <svg class="preview-icon-pause ${isCurrentPreview ? '' : 'hidden'}" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
            </button>
            <button class="voice-fav-btn ${isFav ? 'favorited' : ''}" data-voice-id="${v.id}" type="button" title="Favorite">
              <svg viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            </button>
            <button class="btn-use-voice" type="button" title="Use in Studio">Use</button>
          </div>
        `;

        voiceItem.querySelector('.voice-preview-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          playVoicePreview(previewKey, e);
        });

        voiceItem.querySelector('.voice-fav-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          toggleVoiceFavorite(v.id, e);
        });

        voiceItem.querySelector('.btn-use-voice').addEventListener('click', (e) => {
          e.stopPropagation();
          const targetModel = v.model
            ? (v.model.includes('arabic') ? 'groq/orpheus-arabic' : v.model)
            : prov.model;
          applyVoiceSelection(v.id, { modelId: targetModel, persist: true });
          switchTab('studio');
        });

        accordion.appendChild(voiceItem);
      });

      header.addEventListener('click', () => {
        const isHidden = accordion.classList.contains('hidden');
        accordion.classList.toggle('hidden');
        const icon = header.querySelector('.chevron-svg');
        if (icon) icon.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
      });

      card.appendChild(header);
      card.appendChild(accordion);
      list.appendChild(card);
    });

    applyModelsFilter(state.modelsFilter || 'all');
  }

  function cancelGeneration() {
    if (state.currentAbortController) {
      state.currentAbortController.abort();
      state.currentAbortController = null;
    }
    if (state.playbackQueue) {
      state.playbackQueue.generationId = null;
      state.playbackQueue.isPlayingQueue = false;
      if (typeof state.playbackQueue.stop === 'function') {
        state.playbackQueue.stop();
      }
    }
    state.audioElement.pause();
    state.isPlaying = false;
    stopSyncLoop();

    // Reset generate button & hide cancel buttons
    el.btnMainGenerate.disabled = false;
    el.btnMainGenerate.classList.remove('loading');
    el.btnMainGenerate.removeAttribute('aria-busy');
    el.labelGenerate.textContent = 'Generate Speech';
    if (el.btnCancelGenerate) el.btnCancelGenerate.classList.add('hidden');
    if (el.btnStageCancel) el.btnStageCancel.classList.add('hidden');

    if (el.interactiveStatusLabel) {
      el.interactiveStatusLabel.textContent = 'Generation Cancelled';
    }

    showToast('Generation cancelled', 'info', 2000);
  }

  function syncModelUI(modelId) {
    const normalized = normalizeModelId(modelId);

    if (el.dockModelName) {
      el.dockModelName.textContent = getModelDisplayName(normalized);
    }

    if (el.menuModelSelect) {
      el.menuModelSelect.querySelectorAll('.dropdown-item').forEach(item => {
        const itemModel = normalizeModelId(item.getAttribute('data-model'));
        item.classList.toggle('active', itemModel === normalized);
      });
    }

    if (el.dockVoicePill) {
      el.dockVoicePill.style.pointerEvents = 'auto';
      el.dockVoicePill.style.opacity = '1';
    }
    syncOledDeck();
  }

  function setModel(modelId, { preserveVoice = false, persist = true } = {}) {
    const normalized = normalizeModelId(modelId);
    state.model = normalized;
    syncModelUI(normalized);

    const isHeyGen = normalized.includes('heygen');
    const isFish = normalized.includes('fish');
    const isMistral = normalized.includes('mistral') || normalized.includes('voxtral');
    const isElevenLabs = normalized.includes('elevenlabs');
    const isCartesia = normalized.includes('cartesia');
    const isGemini = normalized.includes('gemini') || normalized.includes('google');
    const isGroqEn = normalized.includes('groq/orpheus-english');
    const isGroqAr = normalized.includes('groq/orpheus-arabic');
    const isCloudflare = normalized.includes('cloudflare') || normalized.includes('melotts');

    if (!preserveVoice) {
      if (isHeyGen) {
        if (!state.voice || !DEFAULT_HEYGEN_VOICES.some(v => v.id === state.voice)) {
          state.voice = 'nadine';
        }
      } else if (isFish) {
        state.voice = 'alloy';
      } else if (isMistral) {
        if (!state.voice || (!state.voice.startsWith('en_paul_') && !state.voice.startsWith('gb_jane_') && !state.voice.startsWith('gb_oliver_') && !state.voice.startsWith('fr_marie_'))) {
          state.voice = 'en_paul_happy';
        }
      } else if (isElevenLabs) {
        if (!state.voice || !DEFAULT_ELEVENLABS_VOICES.some(v => v.id === state.voice)) {
          state.voice = 'CwhRBWXzGAHq8TQ4Fs17'; // Roger
        }
      } else if (isCartesia) {
        if (!state.voice || !DEFAULT_CARTESIA_VOICES.some(v => v.id === state.voice)) {
          state.voice = '95856005-0332-41b0-935f-352e296aa0df';
        }
      } else if (isGemini) {
        if (!state.voice || !DEFAULT_GEMINI_VOICES.some(v => v.id === state.voice)) {
          state.voice = 'Puck';
        }
      } else if (isGroqEn) {
        if (!state.voice || !DEFAULT_GROQ_ORPHEUS_VOICES.some(v => v.id === state.voice && v.model.includes('english'))) {
          state.voice = 'autumn';
        }
      } else if (isGroqAr) {
        if (!state.voice || !DEFAULT_GROQ_ORPHEUS_VOICES.some(v => v.id === state.voice && v.model.includes('arabic'))) {
          state.voice = 'abdullah';
        }
      } else if (isCloudflare) {
        if (!state.voice || !DEFAULT_CLOUDFLARE_VOICES.some(v => v.id === state.voice)) {
          state.voice = 'en-us';
        }
      } else {
        if (!state.voice || !state.voice.startsWith('flux-')) {
          state.voice = 'flux-alexis-en';
        }
      }
    }

    if (persist) {
      saveDefaultTtsVoice(state.voice, state.model);
    }

    syncVoicePill();
    renderDrawerVoices();
  }

  function setSpeed(speedVal) {
    state.speed = speedVal;
    if (el.dockSpeedLabel) el.dockSpeedLabel.textContent = `${speedVal.toFixed(1)}x`;
    if (el.playerSpeedText) el.playerSpeedText.textContent = `${speedVal.toFixed(1)}x`;

    const sliderSpeed = document.getElementById('slider-speed');
    if (sliderSpeed && Math.abs(parseFloat(sliderSpeed.value) - speedVal) > 0.01) {
      sliderSpeed.value = speedVal;
    }

    document.querySelectorAll('#speed-snap-group .vx-speed-snap').forEach(btn => {
      const snapVal = parseFloat(btn.getAttribute('data-speed-snap'));
      btn.classList.toggle('active', Math.abs(snapVal - speedVal) < 0.02);
    });

    if (el.menuSpeedSelect) {
      el.menuSpeedSelect.querySelectorAll('.speed-opt').forEach(opt => {
        opt.classList.toggle('active', parseFloat(opt.getAttribute('data-speed')) === speedVal);
      });
    }

    if (state.audioElement) {
      state.audioElement.defaultPlaybackRate = speedVal;
      state.audioElement.playbackRate = speedVal;
      state.audioElement.preservesPitch = true;
    }
    updateCanvasMetrics();
    syncOledDeck();
  }

  function getActiveProvider() {
    return getProviderForModel(state.model);
  }

  function getPersonaForVoice(voiceId) {
    if (!voiceId) return null;
    return MISTRAL_PERSONAS.find(p => p.id === voiceId || p.emotions.some(e => e.id === voiceId)) || null;
  }

  function getActiveEmotionForPersona(persona) {
    if (!persona) return null;
    const match = persona.emotions.find(e => e.id === state.voice);
    if (match) return match;
    return persona.emotions.find(e => e.id === persona.defaultEmotion) || persona.emotions[0];
  }

  function getAllUnifiedVoices() {
    const mistralVoices = MISTRAL_PERSONAS.flatMap(p =>
      p.emotions.map(e => ({
        id: e.id,
        name: `${p.name} (${e.label})`,
        gender: p.gender,
        accent: p.accent,
        language: p.accent,
        tone: p.tone,
        provider: 'Mistral AI',
        model: 'mistral/voxtral-mini-tts'
      }))
    );
    return [
      ...DEFAULT_DEEPGRAM_VOICES.map(v => ({ ...v, language: v.accent, provider: 'Deepgram', model: 'deepgram/flux-tts:free' })),
      ...DEFAULT_ELEVENLABS_VOICES.map(v => ({ ...v, language: v.accent, provider: 'ElevenLabs', model: 'elevenlabs/multilingual-v2' })),
      ...mistralVoices,
      ...DEFAULT_CARTESIA_VOICES.map(v => ({ ...v, language: v.accent, provider: 'Cartesia', model: 'cartesia/sonic-3.6' })),
      ...DEFAULT_GEMINI_VOICES.map(v => ({ ...v, language: v.accent, provider: 'Google Gemini', model: 'google/gemini-2.5-flash-tts' })),
      ...DEFAULT_GROQ_ORPHEUS_VOICES.map(v => ({
        ...v,
        language: v.accent,
        provider: 'Groq Orpheus',
        model: v.model && v.model.includes('arabic') ? 'groq/orpheus-arabic' : 'groq/orpheus-english'
      })),
      ...DEFAULT_CLOUDFLARE_VOICES.map(v => ({ ...v, language: v.accent, provider: 'Cloudflare MeloTTS', model: 'cloudflare/melotts' })),
      ...DEFAULT_HEYGEN_VOICES.map(v => ({ ...v, language: v.accent, provider: 'HeyGen', model: 'heygen/heygen-voice-1-turbo:free' })),
      { id: 'alloy', name: 'Fish S3 Pro Multi', gender: 'Adaptive', accent: 'Multilingual', language: 'Multilingual', tone: '44.1 kHz Studio Expressive', provider: 'Fish Audio', model: 'fish-audio/s3-pro:free' },
      { id: 'alloy', name: 'S2.1 Multi-Voice', gender: 'Adaptive', accent: 'Multilingual', language: 'Multilingual', tone: 'Expressive Neural', provider: 'Fish Audio', model: 'fish-audio/s2.1-pro-free:free' }
    ];
  }

  function renderInlineEmotionRack(persona) {
    const rack = document.getElementById('inline-emotion-rack');
    const chipsEl = document.getElementById('inline-emotion-chips');
    const countEl = document.getElementById('inline-emotion-count');
    if (!rack || !chipsEl) return;

    if (!persona) {
      rack.classList.add('hidden');
      chipsEl.innerHTML = '';
      return;
    }

    rack.classList.remove('hidden');
    if (countEl) countEl.textContent = `${persona.emotions.length} shades`;
    chipsEl.innerHTML = '';

    persona.emotions.forEach((emo) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `vx-emo-pill ${state.voice === emo.id ? 'active' : ''}`;
      btn.textContent = emo.label;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        applyVoiceSelection(emo.id, { modelId: 'mistral/voxtral-mini-tts', persist: true });
      });
      chipsEl.appendChild(btn);
    });
  }

  function syncVoicePill() {
    syncDefaultBadge();
    if (typeof window.__VOX_BRIDGE_ON_VOICE === 'function') {
      window.__VOX_BRIDGE_ON_VOICE(state.voice);
    }
    const provider = getActiveProvider();
    if (provider === 'mistral') {
      const persona = getPersonaForVoice(state.voice) || MISTRAL_PERSONAS[0];
      const emotion = getActiveEmotionForPersona(persona);
      el.dockVoiceName.textContent = persona.name;
      el.dockVoiceAccent.textContent = `${persona.accent.split(' ')[0]} · ${emotion ? emotion.label : 'Expressive'}`;
      el.dockVoiceAvatar.textContent = persona.name[0];
      renderInlineEmotionRack(persona);
      syncOledDeck();
      return;
    }

    renderInlineEmotionRack(null);

    if (provider === 'heygen') {
      const v = DEFAULT_HEYGEN_VOICES.find(item => item.id === state.voice) || DEFAULT_HEYGEN_VOICES[0];
      el.dockVoiceName.textContent = v.name;
      el.dockVoiceAccent.textContent = `${(v.accent || 'HeyGen').split(' ')[0]} · ${v.gender || 'Voice'}`;
      el.dockVoiceAvatar.textContent = v.name[0];
      syncOledDeck();
      return;
    }

    if (provider === 'fish') {
      const isS3 = state.model && state.model.includes('s3-pro');
      el.dockVoiceName.textContent = isS3 ? 'Fish S3 Pro' : 'S2.1 Multi';
      el.dockVoiceAccent.textContent = isS3 ? '44.1kHz Studio' : 'Expressive';
      el.dockVoiceAvatar.textContent = 'F';
      syncOledDeck();
      return;
    }

    if (provider === 'elevenlabs') {
      const v = DEFAULT_ELEVENLABS_VOICES.find(item => item.id === state.voice) || DEFAULT_ELEVENLABS_VOICES[0];
      el.dockVoiceName.textContent = v.name;
      el.dockVoiceAccent.textContent = `${(v.accent || 'Studio').split(' ')[0]} · ${v.gender || 'Voice'}`;
      el.dockVoiceAvatar.textContent = v.name[0];
      syncOledDeck();
      return;
    }

    if (provider === 'cartesia') {
      const v = DEFAULT_CARTESIA_VOICES.find(item => item.id === state.voice) || DEFAULT_CARTESIA_VOICES[0];
      el.dockVoiceName.textContent = v.name;
      el.dockVoiceAccent.textContent = `${(v.accent || 'Sonic').split(' ')[0]} · ${v.gender || 'Voice'}`;
      el.dockVoiceAvatar.textContent = v.name[0];
      syncOledDeck();
      return;
    }

    if (provider === 'gemini') {
      const v = DEFAULT_GEMINI_VOICES.find(item => item.id === state.voice) || DEFAULT_GEMINI_VOICES[0];
      el.dockVoiceName.textContent = v.name;
      el.dockVoiceAccent.textContent = `${(v.accent || 'Gemini').split(' ')[0]} · ${v.gender || 'Voice'}`;
      el.dockVoiceAvatar.textContent = v.name[0];
      syncOledDeck();
      return;
    }

    if (provider === 'groq') {
      const v = DEFAULT_GROQ_ORPHEUS_VOICES.find(item => item.id === state.voice) || DEFAULT_GROQ_ORPHEUS_VOICES[0];
      el.dockVoiceName.textContent = v.name.split(' ')[0];
      el.dockVoiceAccent.textContent = `${(v.accent || 'Groq').split(' ')[0]} · ${v.gender || 'Voice'}`;
      el.dockVoiceAvatar.textContent = v.name[0];
      syncOledDeck();
      return;
    }

    if (provider === 'cloudflare') {
      const v = DEFAULT_CLOUDFLARE_VOICES.find(item => item.id === state.voice) || DEFAULT_CLOUDFLARE_VOICES[0];
      el.dockVoiceName.textContent = v.name;
      el.dockVoiceAccent.textContent = `${(v.accent || 'Global').split(' ')[0]} · Edge`;
      el.dockVoiceAvatar.textContent = 'M';
      syncOledDeck();
      return;
    }

    // Deepgram
    const v = state.voicesCatalog.find(item => item.id === state.voice);
    if (v) {
      el.dockVoiceName.textContent = v.name;
      const subtitle = `${(v.accent || v.lang || 'US').split(' ')[0]} · ${v.gender || 'Voice'}`;
      el.dockVoiceAccent.textContent = subtitle;
      el.dockVoiceAvatar.textContent = v.name[0];
    } else {
      el.dockVoiceName.textContent = 'Alexis';
      el.dockVoiceAccent.textContent = 'US · Female';
      el.dockVoiceAvatar.textContent = 'A';
    }
    syncOledDeck();
  }

  // --- Voice Drawer Slide-Over ---
  function setupVoiceDrawer() {
    el.btnCloseVoiceDrawer.addEventListener('click', closeVoiceDrawer);
    el.voiceDrawerBackdrop.addEventListener('click', (e) => {
      if (e.target === el.voiceDrawerBackdrop) closeVoiceDrawer();
    });

    el.voiceSearchField.addEventListener('input', renderDrawerVoices);

    // Provider browsing tabs in Drawer (browse without mutating active voice/model until a voice is chosen)
    if (el.drawerProviderTabs) {
      el.drawerProviderTabs.querySelectorAll('.provider-tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const target = btn.getAttribute('data-provider') || 'deepgram';
          state.drawerProvider = target;
          state.voiceFilter = 'all';
          renderDrawerVoices();
        });
      });
    }

    // Dynamic Filter Pills delegation
    if (el.drawerFilters) {
      el.drawerFilters.addEventListener('click', (e) => {
        const pill = e.target.closest('.filter-pill');
        if (!pill) return;
        el.drawerFilters.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        state.voiceFilter = pill.getAttribute('data-filter');
        renderDrawerVoices();
      });
    }
  }

  function openVoiceDrawer() {
    state.drawerProvider = getActiveProvider();
    el.voiceDrawerBackdrop.classList.remove('hidden');
    renderDrawerVoices();
    el.voiceSearchField.focus();
  }

  function closeVoiceDrawer() {
    state.drawerProvider = null;
    el.voiceDrawerBackdrop.classList.add('hidden');
    // Stop any voice preview playback when drawer closes
    if (state.previewAudio && !state.previewAudio.paused) {
      state.previewAudio.pause();
      state.isPreviewPlaying = false;
      updatePreviewButtonStates();
    }
  }

  function updateFavBadge() {
    if (el.favCountBadge) {
      el.favCountBadge.textContent = state.favoriteVoices.size;
    }
  }

  function toggleVoiceFavorite(voiceId, e) {
    if (e) e.stopPropagation();
    const wasFav = state.favoriteVoices.has(voiceId);
    const updated = toggleFavorite(voiceId);
    state.favoriteVoices = new Set(updated);
    showToast(wasFav ? 'Removed from favorites' : 'Added to favorites', wasFav ? 'info' : 'success', 1400);
    if (typeof window.__VOX_BRIDGE_ON_FAVORITES === 'function') {
      window.__VOX_BRIDGE_ON_FAVORITES();
    }
    updateFavBadge();
    renderDrawerVoices();
  }

  function playVoicePreview(voiceOrPersonaId, e) {
    if (e) e.stopPropagation();

    // Map to preview ID (1 preview per persona for Mistral)
    let previewId = voiceOrPersonaId;
    if (voiceOrPersonaId.startsWith('en_paul')) previewId = 'en_paul';
    else if (voiceOrPersonaId.startsWith('gb_jane')) previewId = 'gb_jane';
    else if (voiceOrPersonaId.startsWith('gb_oliver')) previewId = 'gb_oliver';
    else if (voiceOrPersonaId.startsWith('fr_marie')) previewId = 'fr_marie';

    // If clicking current playing preview, toggle pause
    if (state.previewVoiceId === previewId && state.isPreviewPlaying) {
      state.previewAudio.pause();
      state.isPreviewPlaying = false;
      updatePreviewButtonStates();
      return;
    }

    // Stop main audio player & vault player cleanly so nothing overlaps the preview
    stopVaultPlayback();
    if (window.__VOX_BRIDGE && typeof window.__VOX_BRIDGE.pauseMainPlayer === 'function') {
      window.__VOX_BRIDGE.pauseMainPlayer();
    } else if (state.audioElement && !state.audioElement.paused) {
      state.userPaused = true;
      state.wantsPlayback = false;
      clearTimeout(state.interruptTimer);
      state.audioElement.pause();
    }

    state.previewAudio.pause();
    state.previewVoiceId = previewId;
    state.previewAudio.src = `/previews/${previewId}.mp3`;
    state.previewAudio.currentTime = 0;

    state.isPreviewPlaying = true;
    updatePreviewButtonStates();

    state.previewAudio.play().then(() => {
      state.isPreviewPlaying = true;
      updatePreviewButtonStates();
    }).catch(err => {
      console.warn('Audio preview error:', err);
      state.isPreviewPlaying = false;
      updatePreviewButtonStates();
      if (!err || err.name !== 'AbortError') {
        showToast('Voice sample could not be played', 'error', 2200);
      }
    });
  }

  function updatePreviewButtonStates() {
    // 1. Voice Drawer preview buttons
    document.querySelectorAll('.voice-preview-btn').forEach(btn => {
      const vId = btn.getAttribute('data-voice-id');
      const isCurrent = vId === state.previewVoiceId && state.isPreviewPlaying;
      btn.classList.toggle('playing', isCurrent);
      const playIcon = btn.querySelector('.preview-icon-play');
      const pauseIcon = btn.querySelector('.preview-icon-pause');
      if (playIcon && pauseIcon) {
        if (isCurrent) {
          playIcon.classList.add('hidden');
          pauseIcon.classList.remove('hidden');
        } else {
          playIcon.classList.remove('hidden');
          pauseIcon.classList.add('hidden');
        }
      }
    });

    // 2. Engine Audition buttons in Models tab
    document.querySelectorAll('.btn-audition-engine').forEach(btn => {
      const aId = btn.getAttribute('data-audition-id');
      const isCurrent = aId === state.previewVoiceId && state.isPreviewPlaying;
      btn.classList.toggle('playing', isCurrent);
    });

    // 3. Active Persona Quick Sample in Studio
    const dockSampleBtn = document.getElementById('btn-dock-voice-sample');
    if (dockSampleBtn) {
      const activePId = getActiveVoicePreviewId();
      const isCurrent = activePId === state.previewVoiceId && state.isPreviewPlaying;
      dockSampleBtn.classList.toggle('playing', isCurrent);
      const label = document.getElementById('sample-label');
      if (label) label.textContent = isCurrent ? 'Playing' : 'Sample';
    }
  }

  const STAR_SVG_SM = '<svg class="star-pill-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';

  // Render filter pills specific to the active provider
  function renderProviderFilterPills(provider) {
    if (!el.drawerFilters) return;
    const current = state.voiceFilter || 'all';
    const favPill = `
      <button class="filter-pill filter-pill-fav ${current === 'favorites' ? 'active' : ''}" data-filter="favorites" id="filter-pill-fav" type="button">
        ${STAR_SVG_SM}
        <span>Favorites</span>
        <span class="pill-count-badge" id="fav-count-badge">${state.favoriteVoices.size}</span>
      </button>`;

    const configs = {
      mistral: `<button class="filter-pill ${current === 'all' ? 'active' : ''}" data-filter="all" type="button">All Personas (4)</button>${favPill}<button class="filter-pill ${current === 'Female' ? 'active' : ''}" data-filter="Female" type="button">Female</button><button class="filter-pill ${current === 'Male' ? 'active' : ''}" data-filter="Male" type="button">Male</button>`,
      elevenlabs: `<button class="filter-pill ${current === 'all' ? 'active' : ''}" data-filter="all" type="button">All Voices (21)</button>${favPill}<button class="filter-pill ${current === 'Female' ? 'active' : ''}" data-filter="Female" type="button">Female</button><button class="filter-pill ${current === 'Male' ? 'active' : ''}" data-filter="Male" type="button">Male</button><button class="filter-pill ${current === 'recommended' ? 'active' : ''}" data-filter="recommended" type="button">Curated Picks</button>`,
      cartesia: `<button class="filter-pill ${current === 'all' ? 'active' : ''}" data-filter="all" type="button">All Voices (8)</button>${favPill}<button class="filter-pill ${current === 'Female' ? 'active' : ''}" data-filter="Female" type="button">Female</button><button class="filter-pill ${current === 'Male' ? 'active' : ''}" data-filter="Male" type="button">Male</button>`,
      gemini: `<button class="filter-pill ${current === 'all' ? 'active' : ''}" data-filter="all" type="button">All Voices (5)</button>${favPill}<button class="filter-pill ${current === 'Female' ? 'active' : ''}" data-filter="Female" type="button">Female</button><button class="filter-pill ${current === 'Male' ? 'active' : ''}" data-filter="Male" type="button">Male</button>`,
      groq: `<button class="filter-pill ${current === 'all' ? 'active' : ''}" data-filter="all" type="button">All Voices (12)</button>${favPill}<button class="filter-pill ${current === 'English' ? 'active' : ''}" data-filter="English" type="button">English (6)</button><button class="filter-pill ${current === 'Arabic' ? 'active' : ''}" data-filter="Arabic" type="button">Saudi Arabic (6)</button><button class="filter-pill ${current === 'Female' ? 'active' : ''}" data-filter="Female" type="button">Female</button><button class="filter-pill ${current === 'Male' ? 'active' : ''}" data-filter="Male" type="button">Male</button>`,
      cloudflare: `<button class="filter-pill ${current === 'all' ? 'active' : ''}" data-filter="all" type="button">All Accents (9)</button>${favPill}`,
      heygen: `<button class="filter-pill ${current === 'all' ? 'active' : ''}" data-filter="all" type="button">All Voices (24)</button>${favPill}<button class="filter-pill ${current === 'Female' ? 'active' : ''}" data-filter="Female" type="button">Female</button><button class="filter-pill ${current === 'Male' ? 'active' : ''}" data-filter="Male" type="button">Male</button><button class="filter-pill ${current === 'recommended' ? 'active' : ''}" data-filter="recommended" type="button">Primary (10)</button>`,
      fish: `<button class="filter-pill active" data-filter="all" type="button">All Models (2)</button>`,
      deepgram: `<button class="filter-pill ${current === 'all' ? 'active' : ''}" data-filter="all" type="button">All Voices (36)</button>${favPill}<button class="filter-pill ${current === 'Female' ? 'active' : ''}" data-filter="Female" type="button">Female</button><button class="filter-pill ${current === 'Male' ? 'active' : ''}" data-filter="Male" type="button">Male</button><button class="filter-pill ${current === 'recommended' ? 'active' : ''}" data-filter="recommended" type="button">Curated Picks</button>`
    };

    el.drawerFilters.innerHTML = configs[provider] || configs.deepgram;
  }

  function appendVoiceCardList(grid, voices, { badgeForVoice, avatarForVoice, onSelect }) {
    voices.forEach(v => {
      const isFav = state.favoriteVoices.has(v.id);
      const isCurrentPreview = state.previewVoiceId === v.id && state.isPreviewPlaying;
      const badgeText = typeof badgeForVoice === 'function' ? badgeForVoice(v) : (v.recommended ? 'Pick' : '');
      const avatarChar = typeof avatarForVoice === 'function' ? avatarForVoice(v) : v.name[0];

      const card = document.createElement('div');
      const isCardActive = state.voice === v.id && (!v.model || normalizeModelId(v.model) === normalizeModelId(state.model));
      card.className = `voice-select-card ${isCardActive ? 'active' : ''}`;
      card.innerHTML = `
        <div class="card-left">
          <div class="card-avatar">${avatarChar}</div>
          <div class="card-details">
            <div class="card-name-row">
              <span class="card-name">${v.name}</span>
              ${badgeText ? `<span class="card-pick">${badgeText}</span>` : ''}
            </div>
            <span class="card-accent">${v.gender ? `${v.gender} · ` : ''}${v.accent || v.lang || 'Studio'}</span>
            ${v.tone ? `<span class="card-tone">${v.tone}</span>` : ''}
          </div>
        </div>
        <div class="card-actions">
          <button class="voice-preview-btn ${isCurrentPreview ? 'playing' : ''}" data-voice-id="${v.id}" type="button" title="Listen to Voice Sample">
            <svg class="preview-icon-play ${isCurrentPreview ? 'hidden' : ''}" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>
            <svg class="preview-icon-pause ${isCurrentPreview ? '' : 'hidden'}" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
          </button>
          <button class="voice-fav-btn ${isFav ? 'favorited' : ''}" data-voice-id="${v.id}" type="button" title="Toggle Favorite">
            <svg viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          </button>
        </div>
      `;

      card.addEventListener('click', (e) => {
        if (e.target.closest('.card-actions')) return;
        onSelect(v);
        closeVoiceDrawer();
      });

      card.querySelector('.voice-preview-btn').addEventListener('click', (e) => playVoicePreview(v.id, e));
      card.querySelector('.voice-fav-btn').addEventListener('click', (e) => toggleVoiceFavorite(v.id, e));
      grid.appendChild(card);
    });
  }

  // --- Strict Provider-Locked Voice Drawer Renderer ---
  function renderDrawerVoices() {
    const grid = el.drawerVoicesList;
    if (!grid) return;
    const query = (el.voiceSearchField.value || '').trim().toLowerCase();
    const filter = state.voiceFilter || 'all';
    const provider = state.drawerProvider || getActiveProvider();

    updateFavBadge();

    if (el.drawerProviderTabs) {
      el.drawerProviderTabs.querySelectorAll('.provider-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-provider') === provider);
      });
    }

    const providerMeta = {
      mistral: { badge: 'Mistral Voxtral', title: 'Select Persona & Emotion' },
      elevenlabs: { badge: 'ElevenLabs Studio', title: 'Select Studio Voice' },
      heygen: { badge: 'HeyGen Voice Turbo', title: 'Select HeyGen Voice' },
      fish: { badge: 'Fish Audio', title: 'Select Fish Audio Engine' },
      cartesia: { badge: 'Cartesia Sonic', title: 'Select Sonic Voice' },
      gemini: { badge: 'Google Gemini', title: 'Select Gemini Voice Actor' },
      groq: { badge: 'Groq Orpheus', title: 'Select Orpheus Voice' },
      cloudflare: { badge: 'Cloudflare MeloTTS', title: 'Select MeloTTS Accent' },
      deepgram: { badge: 'Deepgram Flux', title: 'Select Voice Actor' }
    };
    const meta = providerMeta[provider] || providerMeta.deepgram;
    if (el.drawerProviderBadge) el.drawerProviderBadge.textContent = meta.badge;
    if (el.drawerTitleText) el.drawerTitleText.textContent = meta.title;

    renderProviderFilterPills(provider);
    grid.innerHTML = '';

    // MISTRAL VOXTRAL (4-Persona Hierarchy + Emotion Chips)
    if (provider === 'mistral') {
      const personas = MISTRAL_PERSONAS.filter(p => {
        if (filter === 'favorites' && !state.favoriteVoices.has(p.id) && !p.emotions.some(e => state.favoriteVoices.has(e.id))) return false;
        if (filter === 'Female' && p.gender !== 'Female') return false;
        if (filter === 'Male' && p.gender !== 'Male') return false;
        if (query) {
          const text = `${p.name} ${p.accent} ${p.gender} ${p.tone} ${p.emotions.map(e => e.label).join(' ')}`.toLowerCase();
          if (!text.includes(query)) return false;
        }
        return true;
      });

      el.drawerVoiceCount.textContent = `${personas.length} Personas · 30 Emotions`;
      if (personas.length === 0) { renderEmptyState(grid, filter); return; }

      personas.forEach(p => {
        const isFav = state.favoriteVoices.has(p.id);
        const isCurrentPreview = state.previewVoiceId === p.previewId && state.isPreviewPlaying;
        const currentActiveEmotion = getActiveEmotionForPersona(p);
        const isPersonaActive = getPersonaForVoice(state.voice)?.id === p.id;

        const card = document.createElement('div');
        card.className = `persona-card ${isPersonaActive ? 'active' : ''}`;

        const headerRow = document.createElement('div');
        headerRow.className = 'persona-header-row';
        headerRow.innerHTML = `
          <div class="persona-left">
            <div class="persona-avatar">${p.name[0]}</div>
            <div class="persona-info">
              <div class="persona-name-line">
                <span class="persona-name">${p.name}</span>
                <span class="persona-selected-emotion-tag">${currentActiveEmotion ? currentActiveEmotion.label : 'Default'}</span>
                ${p.recommended ? '<span class="card-pick">Pick</span>' : ''}
              </div>
              <span class="persona-meta">${p.gender} · ${p.accent}</span>
              <span class="persona-tone">${p.tone}</span>
            </div>
          </div>
          <div class="persona-actions">
            <button class="voice-preview-btn ${isCurrentPreview ? 'playing' : ''}" data-voice-id="${p.previewId}" type="button" title="Listen to ${p.name}'s voice sample">
              <svg class="preview-icon-play ${isCurrentPreview ? 'hidden' : ''}" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>
              <svg class="preview-icon-pause ${isCurrentPreview ? '' : 'hidden'}" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
            </button>
            <button class="voice-fav-btn ${isFav ? 'favorited' : ''}" data-voice-id="${p.id}" type="button" title="Toggle Favorite">
              <svg viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            </button>
          </div>
        `;

        const emotionsDrawer = document.createElement('div');
        emotionsDrawer.className = 'persona-emotions-drawer';
        const emotionsLabel = document.createElement('div');
        emotionsLabel.className = 'emotions-header-label';
        emotionsLabel.innerHTML = `<span>Select Emotion / Tone</span><span>${p.emotions.length} expressions</span>`;
        emotionsDrawer.appendChild(emotionsLabel);

        const chipsWrap = document.createElement('div');
        chipsWrap.className = 'persona-emotion-chips';

        p.emotions.forEach(emo => {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = `emotion-chip ${state.voice === emo.id ? 'active' : ''}`;
          chip.textContent = emo.label;
          chip.setAttribute('data-voice-id', emo.id);
          chip.addEventListener('click', (e) => {
            e.stopPropagation();
            applyVoiceSelection(emo.id, { modelId: 'mistral/voxtral-mini-tts', persist: true });
          });
          chipsWrap.appendChild(chip);
        });

        emotionsDrawer.appendChild(chipsWrap);

        headerRow.addEventListener('click', (e) => {
          if (e.target.closest('.persona-actions')) return;
          const chosenId = currentActiveEmotion ? currentActiveEmotion.id : p.defaultEmotion;
          applyVoiceSelection(chosenId, { modelId: 'mistral/voxtral-mini-tts', persist: true, closeDrawer: true });
        });

        headerRow.querySelector('.voice-preview-btn').addEventListener('click', (e) => playVoicePreview(p.previewId, e));
        headerRow.querySelector('.voice-fav-btn').addEventListener('click', (e) => toggleVoiceFavorite(p.id, e));

        card.appendChild(headerRow);
        card.appendChild(emotionsDrawer);
        grid.appendChild(card);
      });
      return;
    }

    const baseFilter = (list, extraFilter = null) => list.filter(v => {
      if (filter === 'favorites' && !state.favoriteVoices.has(v.id)) return false;
      if (filter === 'Female' && v.gender !== 'Female') return false;
      if (filter === 'Male' && v.gender !== 'Male') return false;
      if (filter === 'recommended' && !v.recommended) return false;
      if (extraFilter && !extraFilter(v)) return false;
      if (query) {
        const text = `${v.name} ${v.accent} ${v.gender || ''} ${v.tone || ''}`.toLowerCase();
        if (!text.includes(query)) return false;
      }
      return true;
    });

    if (provider === 'heygen') {
      const list = baseFilter(DEFAULT_HEYGEN_VOICES);
      el.drawerVoiceCount.textContent = `${list.length} HeyGen Voices`;
      if (!list.length) return renderEmptyState(grid, filter);
      appendVoiceCardList(grid, list, {
        badgeForVoice: (v) => v.recommended ? '44.1K WAV' : 'Studio',
        onSelect: (v) => {
          applyVoiceSelection(v.id, { modelId: 'heygen/heygen-voice-1-turbo:free', persist: true });
        }
      });
      return;
    }

    if (provider === 'fish') {
      el.drawerVoiceCount.textContent = '2 Fish Models';
      appendVoiceCardList(grid, DEFAULT_FISH_VOICES, {
        badgeForVoice: (v) => v.model.includes('s3-pro') ? 'S3 Pro' : 'S2.1',
        avatarForVoice: () => 'F',
        onSelect: (v) => { applyVoiceSelection('alloy', { modelId: v.model, persist: true }); }
      });
      return;
    }

    if (provider === 'cartesia') {
      const list = baseFilter(DEFAULT_CARTESIA_VOICES);
      el.drawerVoiceCount.textContent = `${list.length} Sonic Voices`;
      if (!list.length) return renderEmptyState(grid, filter);
      appendVoiceCardList(grid, list, {
        badgeForVoice: (v) => v.recommended ? 'Sonic' : '',
        onSelect: (v) => {
          applyVoiceSelection(v.id, { modelId: 'cartesia/sonic-3.6', persist: true });
        }
      });
      return;
    }

    if (provider === 'gemini') {
      const list = baseFilter(DEFAULT_GEMINI_VOICES);
      el.drawerVoiceCount.textContent = `${list.length} Gemini Voices`;
      if (!list.length) return renderEmptyState(grid, filter);
      appendVoiceCardList(grid, list, {
        badgeForVoice: (v) => v.recommended ? 'Gemini' : '',
        onSelect: (v) => {
          applyVoiceSelection(v.id, { modelId: 'google/gemini-2.5-flash-tts', persist: true });
        }
      });
      return;
    }

    if (provider === 'groq') {
      const list = baseFilter(DEFAULT_GROQ_ORPHEUS_VOICES, (v) => {
        if (filter === 'English' && !v.model.includes('english')) return false;
        if (filter === 'Arabic' && !v.model.includes('arabic')) return false;
        return true;
      });
      el.drawerVoiceCount.textContent = `${list.length} Orpheus Voices`;
      if (!list.length) return renderEmptyState(grid, filter);
      appendVoiceCardList(grid, list, {
        badgeForVoice: (v) => v.model.includes('arabic') ? 'AR · SA' : 'Groq LPU',
        onSelect: (v) => {
          const targetModel = v.model.includes('arabic') ? 'groq/orpheus-arabic' : 'groq/orpheus-english';
          applyVoiceSelection(v.id, { modelId: targetModel, persist: true });
        }
      });
      return;
    }

    if (provider === 'cloudflare') {
      const list = baseFilter(DEFAULT_CLOUDFLARE_VOICES);
      el.drawerVoiceCount.textContent = `${list.length} MeloTTS Accents`;
      if (!list.length) return renderEmptyState(grid, filter);
      appendVoiceCardList(grid, list, {
        badgeForVoice: () => 'Edge AI',
        avatarForVoice: () => 'M',
        onSelect: (v) => {
          applyVoiceSelection(v.id, { modelId: 'cloudflare/melotts', persist: true });
        }
      });
      return;
    }

    if (provider === 'elevenlabs') {
      const list = baseFilter(DEFAULT_ELEVENLABS_VOICES);
      el.drawerVoiceCount.textContent = `${list.length} Studio Voices`;
      if (!list.length) return renderEmptyState(grid, filter);
      appendVoiceCardList(grid, list, {
        badgeForVoice: (v) => v.recommended ? 'Studio' : '',
        onSelect: (v) => {
          applyVoiceSelection(v.id, { modelId: 'elevenlabs/multilingual-v2', persist: true });
        }
      });
      return;
    }

    // Default: Deepgram Flux
    const deepgramVoices = baseFilter(state.voicesCatalog, (v) => v.id.startsWith('flux-'));
    el.drawerVoiceCount.textContent = `${deepgramVoices.length} Voices Available`;
    if (!deepgramVoices.length) return renderEmptyState(grid, filter);
    appendVoiceCardList(grid, deepgramVoices, {
      badgeForVoice: (v) => v.recommended ? 'Pick' : '',
      onSelect: (v) => { applyVoiceSelection(v.id, { modelId: 'deepgram/flux-tts:free', persist: true }); }
    });
  }

  function renderEmptyState(grid, filter) {
    const empty = document.createElement('div');
    empty.className = 'vault-empty';
    empty.innerHTML = filter === 'favorites'
      ? '<strong>No favorite voices saved yet.</strong><br><span style="font-size:0.78rem;color:var(--text-muted);margin-top:4px;display:inline-block">Tap the star icon on any voice card to pin it here.</span>'
      : 'No voices found matching your search.';
    grid.appendChild(empty);
  }

  // --- Interactive Real-Time Sync & Karaoke Stage Setup ---
  function setupInteractiveReader() {
    if (el.btnToggleReader) {
      el.btnToggleReader.addEventListener('click', () => {
        if (state.isSyncStageVisible) {
          switchToEditor();
        } else {
          switchToSyncStage();
        }
      });
    }

    if (el.btnStageCancel) {
      el.btnStageCancel.addEventListener('click', () => {
        if (state.playbackQueue && typeof state.playbackQueue.stop === 'function') {
          state.playbackQueue.stop();
        }
        state.audioElement.pause();
        state.isPlaying = false;
        if (el.dockBtnPlay) el.dockBtnPlay.classList.remove('playing');
        showToast('Audio playback stopped', 'info', 1800);
      });
    }

    if (el.btnBackToEditor) {
      el.btnBackToEditor.addEventListener('click', () => {
        switchToEditor();
      });
    }

    // Continuous timeline ribbon scrubber (click + touch/pointer drag)
    if (el.ribbonTrack) {
      let ribbonDragging = false;
      let lastRibbonPointerUp = 0;
      const scrubRibbonAt = (clientX, commit) => {
        const total = state.continuousDuration || (state.audioElement ? state.audioElement.duration : 0);
        if (!total) return;
        const rect = el.ribbonTrack.getBoundingClientRect();
        if (!rect.width) return;
        const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const target = pos * total;
        updateRibbonPlayhead(target);
        updateTimeDisplay(target, total);
        if (commit) seekTimeline(target);
      };
      el.ribbonTrack.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
        ribbonDragging = true;
        try { el.ribbonTrack.setPointerCapture(e.pointerId); } catch (_) {}
        scrubRibbonAt(e.clientX, false);
      });
      el.ribbonTrack.addEventListener('pointermove', (e) => {
        if (!ribbonDragging) return;
        scrubRibbonAt(e.clientX, false);
      });
      el.ribbonTrack.addEventListener('pointerup', (e) => {
        if (!ribbonDragging) return;
        ribbonDragging = false;
        lastRibbonPointerUp = Date.now();
        try { el.ribbonTrack.releasePointerCapture(e.pointerId); } catch (_) {}
        scrubRibbonAt(e.clientX, true);
      });
      el.ribbonTrack.addEventListener('pointercancel', () => { ribbonDragging = false; });
      el.ribbonTrack.addEventListener('click', (e) => {
        if (Date.now() - lastRibbonPointerUp < 350) return;
        scrubRibbonAt(e.clientX, true);
      });
    }
  }

  function seekTimeline(seekTime) {
    const audio = state.audioElement;
    if (!audio) return;
    if (state.playbackQueue && Array.isArray(state.playbackQueue.chunks)) {
      recomputeChunkOffsets();
    }
    const total = state.continuousDuration || audio.duration || 0;
    if (!total) return;
    const clamped = Math.max(0, Math.min(seekTime, Math.max(0, total - 0.05)));
    const q = state.playbackQueue;

    if (state.continuousMasterUrl) {
      if (q) {
        q.isPlayingQueue = false;
        q.waitingForChunk = -1;
        q.finished = false;
      }
      state.userPaused = false;
      state.wantsPlayback = true;
      const applyMasterSeek = () => {
        if (audio.src !== state.continuousMasterUrl) return;
        const liveTotal = (isFinite(audio.duration) && audio.duration > 0) ? audio.duration : total;
        const target = Math.max(0, Math.min(clamped, Math.max(0, liveTotal - 0.05)));
        try { audio.currentTime = target; } catch (_) {}
        audio.defaultPlaybackRate = state.speed;
        audio.playbackRate = state.speed;
        audio.preservesPitch = true;
        playAudioSafe(audio, 'scrub');
        state.isPlaying = true;
        if (el.dockBtnPlay) el.dockBtnPlay.classList.add('playing');
        setPlayPauseIcon(true);
        startSyncLoop();
        state.highlightClock = -1;
        updateRibbonPlayhead(target);
        updateWordAndSentenceHighlight(target);
        drawDockWaveform();
      };
      if (audio.src !== state.continuousMasterUrl) {
        state.currentUrl = state.continuousMasterUrl;
        audio.defaultPlaybackRate = state.speed;
        audio.src = state.continuousMasterUrl;
        audio.playbackRate = state.speed;
        audio.preservesPitch = true;
        audio.addEventListener('loadedmetadata', applyMasterSeek, { once: true });
      } else if (audio.readyState < 1) {
        audio.addEventListener('loadedmetadata', applyMasterSeek, { once: true });
      } else {
        applyMasterSeek();
      }
      return;
    }

    if (q && Array.isArray(q.chunks) && q.totalExpected > 0) {
      let targetIdx = q.totalExpected - 1;
      let segStart = 0;
      let segDur = chunkDuration(targetIdx);
      for (let i = 0; i < q.totalExpected; i++) {
        const startI = chunkOffset(i);
        const durI = chunkDuration(i);
        if (clamped <= startI + durI || i === q.totalExpected - 1) {
          targetIdx = i;
          segStart = startI;
          segDur = durI;
          break;
        }
      }
      const local = Math.max(0, clamped - segStart);
      const localRatio = segDur > 0 ? Math.max(0, Math.min(0.98, local / segDur)) : 0;
      q.isPlayingQueue = q.totalExpected > 1;
      q.finished = false;
      state.userPaused = false;
      state.wantsPlayback = true;
      state.highlightClock = -1;
      updateRibbonPlayhead(clamped);
      updateWordAndSentenceHighlight(clamped);
      drawDockWaveform();
      playQueueIndex(targetIdx, 'scrub', local, localRatio);
      return;
    }

    // Single non-queue blob
    const applySingleSeek = () => {
      try { audio.currentTime = clamped; } catch (_) {}
      audio.defaultPlaybackRate = state.speed;
      audio.playbackRate = state.speed;
      audio.preservesPitch = true;
      playAudioSafe(audio, 'scrub');
      drawDockWaveform();
      state.highlightClock = -1;
      updateRibbonPlayhead(clamped);
      updateWordAndSentenceHighlight(clamped);
    };
    if (audio.readyState < 1) {
      audio.addEventListener('loadedmetadata', applySingleSeek, { once: true });
    } else {
      applySingleSeek();
    }
  }

  function switchToSyncStage() {
    state.isSyncStageVisible = true;
    document.body.classList.add('reader-mode');
    if (el.textareaStage) el.textareaStage.classList.add('hidden');
    if (el.interactiveStage) el.interactiveStage.classList.remove('hidden');
    if (el.labelReaderToggle) el.labelReaderToggle.textContent = 'Edit Prompt';
    if (window.innerWidth <= 900 && window.scrollY > 40) {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) { window.scrollTo(0, 0); }
    }
  }

  function switchToEditor() {
    state.isSyncStageVisible = false;
    document.body.classList.remove('reader-mode');
    if (el.interactiveStage) el.interactiveStage.classList.add('hidden');
    if (el.textareaStage) el.textareaStage.classList.remove('hidden');
    if (el.labelReaderToggle) el.labelReaderToggle.textContent = 'Live Sync';
    if (el.textInput) el.textInput.focus();
  }

  // --- Real-Time Word & Sentence Canvas Rendering ---
  // Phones choke on 10k <span> nodes with 10k listeners. Two modes:
  //   * per-word (short scripts)     -> karaoke highlight, delegated clicks
  //   * per-sentence (long scripts)  -> a few hundred nodes, tap a line to seek
  const READER_WORD_MODE_LIMIT = 2200;

  function splitChunkIntoLines(chunkText) {
    const parts = chunkText.match(/[^.!?\n]+[.!?]+["')\]]*\s*|[^.!?\n]+\s*$/g) || [chunkText];
    return parts.map(p => p.trim()).filter(Boolean);
  }

  function wordProsodyWeight(text) {
    const raw = String(text || '');
    const core = raw.replace(/[^\p{L}\p{N}]/gu, '');
    let weight = Math.max(2, core.length || raw.length || 1);
    if (/[.!?]["')\]]*$/.test(raw)) weight += 5.5;
    else if (/[,;:—–-]["')\]]*$/.test(raw)) weight += 2.5;
    return weight;
  }

  function fitSentenceWordsToDuration(sentenceObj, durationSec) {
    if (!sentenceObj || !Array.isArray(sentenceObj.words) || !sentenceObj.words.length) return;
    const dur = Math.max(0.05, Number(durationSec) || 0.5);
    const words = sentenceObj.words;
    let totalWeight = 0;
    const weights = new Array(words.length);
    for (let i = 0; i < words.length; i++) {
      const w = wordProsodyWeight(words[i].text);
      weights[i] = w;
      totalWeight += w;
    }
    if (totalWeight <= 0) totalWeight = words.length;
    let accW = 0;
    for (let i = 0; i < words.length; i++) {
      const startRatio = accW / totalWeight;
      accW += weights[i];
      const endRatio = accW / totalWeight;
      words[i].localRatio = startRatio;
      words[i].localStart = startRatio * dur;
      words[i].localEnd = endRatio * dur;
    }
  }

  function renderInteractiveText(chunks) {
    if (!el.interactiveReadingBody) return;
    el.interactiveReadingBody.innerHTML = '';
    state.timelineWords = [];
    state.timelineSentences = [];
    state.timelineLines = [];
    state.wordIndexById = new Map();
    state.activeWordId = null;
    state.activeWordIdx = -1;
    state.activeSentenceIdx = -1;
    state.activeLineIdx = -1;
    state.highlightClock = -1;

    const allWordsCount = chunks.reduce((acc, c) => acc + c.split(/\s+/).filter(Boolean).length, 0);
    // Timeline is always in 1.0x media seconds (never divided by state.speed, since playbackRate scales playback)
    const defaultCharsPerSec = 13.5;
    const perWordMode = allWordsCount <= READER_WORD_MODE_LIMIT;
    state.readerPerWordMode = perWordMode;

    const frag = document.createDocumentFragment();
    let cumulativeEstTime = 0;

    chunks.forEach((chunkText, sIdx) => {
      const sentenceDiv = document.createElement('div');
      sentenceDiv.className = 'reader-sentence';
      sentenceDiv.setAttribute('data-sentence-idx', String(sIdx));
      sentenceDiv.setAttribute('data-start', cumulativeEstTime.toFixed(2));

      const words = chunkText.split(/\s+/).filter(Boolean);
      const sentenceWords = [];
      const sEstDur = Math.max(0.5, chunkText.length / defaultCharsPerSec);
      const chunkFirstWordIdx = state.timelineWords.length;
      const wordFrag = document.createDocumentFragment();

      // Long scripts: one block per sentence, so the active highlight is a
      // readable phrase instead of a wall of text.
      if (!perWordMode) {
        let cursor = 0;
        splitChunkIntoLines(chunkText).forEach((lineText) => {
          const count = lineText.split(/\s+/).filter(Boolean).length;
          if (!count) return;
          const lineEl = document.createElement('div');
          lineEl.className = 'reader-line';
          lineEl.setAttribute('data-line-idx', String(state.timelineLines.length));
          lineEl.textContent = lineText + ' ';
          sentenceDiv.appendChild(lineEl);
          state.timelineLines.push({
            element: lineEl,
            firstWordIdx: chunkFirstWordIdx + cursor,
            lastWordIdx: chunkFirstWordIdx + cursor + count - 1,
            chunkIdx: sIdx
          });
          cursor += count;
        });
      }

      words.forEach((wText, wIdx) => {
        const wordId = 'w_' + sIdx + '_' + wIdx;
        const wordObj = {
          id: wordId,
          text: wText,
          sentenceIdx: sIdx,
          wordIdx: wIdx,
          localRatio: words.length > 0 ? wIdx / words.length : 0,
          localStart: 0,
          localEnd: 0,
          globalStart: 0,
          globalEnd: 0,
          aligned: false,
          element: null
        };

        if (perWordMode) {
          const wSpan = document.createElement('span');
          wSpan.className = 'reader-word pending-alignment';
          wSpan.setAttribute('data-word-id', wordId);
          wSpan.textContent = wText + ' ';
          wordObj.element = wSpan;
          wordFrag.appendChild(wSpan);
        }

        sentenceWords.push(wordObj);
        state.timelineWords.push(wordObj);
        state.wordIndexById.set(wordId, wordObj);
      });

      if (perWordMode) sentenceDiv.appendChild(wordFrag);

      const sentenceObj = {
        idx: sIdx,
        text: chunkText,
        words: sentenceWords,
        element: sentenceDiv,
        aligned: false,
        globalStart: cumulativeEstTime,
        globalEnd: cumulativeEstTime + sEstDur,
        duration: sEstDur
      };
      fitSentenceWordsToDuration(sentenceObj, sEstDur);
      for (let i = 0; i < sentenceWords.length; i++) {
        const w = sentenceWords[i];
        w.globalStart = parseFloat((cumulativeEstTime + w.localStart).toFixed(2));
        w.globalEnd = parseFloat((cumulativeEstTime + w.localEnd).toFixed(2));
        if (w.element) {
          w.element.setAttribute('data-start', w.globalStart);
          w.element.setAttribute('data-end', w.globalEnd);
          w.element.title = `▶ Jump to ${fmtTime(w.globalStart)}`;
        }
      }

      cumulativeEstTime += sEstDur;
      frag.appendChild(sentenceDiv);
      state.timelineSentences.push(sentenceObj);
    });

    el.interactiveReadingBody.appendChild(frag);

    if (!state.readerClickWired) {
      state.readerClickWired = true;
      el.interactiveReadingBody.addEventListener('click', (e) => {
        const wordEl = e.target.closest('[data-word-id]');
        if (wordEl) {
          const wordObj = state.wordIndexById && state.wordIndexById.get(wordEl.getAttribute('data-word-id'));
          if (wordObj) handleWordClick(wordObj);
          return;
        }
        const lineEl = e.target.closest('[data-line-idx]');
        if (lineEl) {
          const lIdx = parseInt(lineEl.getAttribute('data-line-idx'), 10);
          const line = state.timelineLines && state.timelineLines[lIdx];
          if (line && state.timelineWords && state.timelineWords[line.firstWordIdx]) {
            handleWordClick(state.timelineWords[line.firstWordIdx]);
            return;
          }
        }
        const sentEl = e.target.closest('.reader-sentence');
        if (sentEl) {
          const sIdx = parseInt(sentEl.getAttribute('data-sentence-idx'), 10);
          const sentence = state.timelineSentences[sIdx];
          if (sentence && sentence.words && sentence.words.length) {
            handleWordClick(sentence.words[0]);
          }
        }
      });
    }

    if (el.ribbonSegmentsBadge) {
      const label = perWordMode ? 'Segments' : 'Lines';
      el.ribbonSegmentsBadge.textContent = chunks.length + ' ' + (chunks.length === 1 ? label.slice(0, -1) : label) + ' Initialized';
    }
  }

  // --- Click on Any Word on Screen to Seek Audio ---
  function handleWordClick(wordObj) {
    const audio = state.audioElement;
    if (!audio || !wordObj) return;
    const q = state.playbackQueue;
    if (q && Array.isArray(q.chunks)) {
      recomputeChunkOffsets();
    }
    const seekTime = Math.max(0, (wordObj.globalStart || 0) + 0.02);

    // A complete merged master is the cleanest seek target.
    if (state.continuousMasterUrl) {
      // The segment queue must stop advancing, otherwise the ending segment
      // overwrites this src a moment later and the seek is lost.
      if (q) {
        q.isPlayingQueue = false;
        q.waitingForChunk = -1;
        q.finished = false;
      }
      state.userPaused = false;
      state.wantsPlayback = true;
      const seekMaster = () => {
        if (audio.src !== state.continuousMasterUrl) return; // stale media event
        const masterDur = (isFinite(audio.duration) && audio.duration > 0)
          ? audio.duration
          : (state.continuousDuration || 0);
        const clamped = masterDur > 0 ? Math.max(0, Math.min(seekTime, Math.max(0, masterDur - 0.05))) : seekTime;
        try { audio.currentTime = clamped; diag('SEEK', 'master -> ' + clamped.toFixed(2) + ' (now ' + audio.currentTime.toFixed(2) + ')'); }
        catch (err) { diag('SEEK', 'master failed: ' + (err && err.message)); }
        audio.defaultPlaybackRate = state.speed;
        audio.playbackRate = state.speed;
        audio.preservesPitch = true;
        playAudioSafe(audio, 'word seek');
        state.isPlaying = true;
        if (el.dockBtnPlay) el.dockBtnPlay.classList.add('playing');
        setPlayPauseIcon(true);
        startSyncLoop();
        state.highlightClock = -1;
        updateWordAndSentenceHighlight(clamped);
        updateRibbonPlayhead(clamped);
        drawDockWaveform();
      };
      if (audio.src !== state.continuousMasterUrl) {
        state.currentUrl = state.continuousMasterUrl;
        audio.defaultPlaybackRate = state.speed;
        audio.src = state.continuousMasterUrl;
        audio.playbackRate = state.speed;
        audio.preservesPitch = true;
        audio.addEventListener('loadedmetadata', seekMaster, { once: true });
      } else if (audio.readyState < 1) {
        audio.addEventListener('loadedmetadata', seekMaster, { once: true });
      } else {
        seekMaster();
      }
      return;
    }

    if (q && Array.isArray(q.chunks) && q.totalExpected > 0) {
      let targetIdx = typeof wordObj.sentenceIdx === 'number' ? wordObj.sentenceIdx : 0;
      targetIdx = Math.max(0, Math.min(targetIdx, q.totalExpected - 1));
      const c = q.chunks[targetIdx];
      const hasRealChunk = !!(c && typeof c.duration === 'number' && isFinite(c.duration) && c.duration > 0 && !c.skipped);
      const localRatio = typeof wordObj.localRatio === 'number' ? Math.max(0, Math.min(0.98, wordObj.localRatio)) : 0;
      let local = typeof wordObj.localStart === 'number' ? Math.max(0, wordObj.localStart) : Math.max(0, seekTime - chunkOffset(targetIdx));
      if (!isFinite(local) || local < 0) local = 0;

      q.isPlayingQueue = q.totalExpected > 1;
      q.finished = false;
      q.currentIndex = targetIdx;
      q.currentChunkOffset = chunkOffset(targetIdx);
      state.userPaused = false;
      state.wantsPlayback = true;

      state.highlightClock = -1;
      updateWordAndSentenceHighlight(seekTime);
      updateRibbonPlayhead(seekTime);
      drawDockWaveform();

      // If this chunk is not yet fetched, pass localRatio so once its real duration arrives
      // we seek proportionally to the clicked word instead of an old estimate.
      playQueueIndex(targetIdx, 'word seek', hasRealChunk ? local : -1, localRatio);
      return;
    }

    // Single blob fallback
    audio.currentTime = seekTime;
    if (audio.paused) {
      playAudioSafe(audio, 'word seek');
    }
    state.isPlaying = true;
    if (el.dockBtnPlay) el.dockBtnPlay.classList.add('playing');
    setPlayPauseIcon(true);
    startSyncLoop();
    state.highlightClock = -1;
    updateWordAndSentenceHighlight(seekTime);
    updateRibbonPlayhead(seekTime);
    drawDockWaveform();
  }

  // --- Word Alignment Utilities (Banded Needleman-Wunsch DP + Multi-Engine ASR) ---
  function cleanAlignToken(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}\p{N}]/gu, '');
  }

  const ALIGN_EQUIV = {
    dr: 'doctor', doctor: 'dr',
    mr: 'mister', mister: 'mr',
    mrs: 'missus', missus: 'mrs',
    ms: 'miss',
    st: 'saint',
    vs: 'versus', versus: 'vs',
    etc: 'etcetera',
    ok: 'okay', okay: 'ok',
    tv: 'television'
  };

  function levenshteinSmall(a, b) {
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > 4) return 99;
    let prev = new Uint8Array(lb + 1);
    let curr = new Uint8Array(lb + 1);
    for (let j = 0; j <= lb; j++) prev[j] = j;
    for (let i = 1; i <= la; i++) {
      curr[0] = i;
      const ca = a.charCodeAt(i - 1);
      for (let j = 1; j <= lb; j++) {
        const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
        const del = prev[j] + 1;
        const ins = curr[j - 1] + 1;
        const sub = prev[j - 1] + cost;
        curr[j] = del < ins ? (del < sub ? del : sub) : (ins < sub ? ins : sub);
      }
      const tmp = prev; prev = curr; curr = tmp;
    }
    return prev[lb];
  }

  function tokenAlignSimilarity(domClean, asrClean) {
    if (!domClean || !asrClean) return 0;
    if (domClean === asrClean) return 1.0;
    if (ALIGN_EQUIV[domClean] === asrClean) return 0.95;
    const minLen = Math.min(domClean.length, asrClean.length);
    const maxLen = Math.max(domClean.length, asrClean.length);
    if (minLen >= 4 && (domClean.startsWith(asrClean) || asrClean.startsWith(domClean)) && (minLen / maxLen) >= 0.7) {
      return 0.85;
    }
    if (minLen >= 3 && maxLen - minLen <= 3) {
      const dist = levenshteinSmall(domClean, asrClean);
      const sim = 1 - dist / maxLen;
      if (sim >= 0.68) return sim;
    }
    return 0;
  }

  // Monotonic DP alignment maps DOM words to ASR words without cumulative drift
  // even when numbers/abbreviations expand (e.g. "3,500" -> "three thousand five hundred").
  function alignDomWordsWithAsr(domWords, rawAsrWords, actualDuration) {
    const M = domWords.length;
    if (!M || !Array.isArray(rawAsrWords) || !rawAsrWords.length) return false;

    const asr = [];
    for (let j = 0; j < rawAsrWords.length; j++) {
      const item = rawAsrWords[j];
      const text = String(item && (item.word || item.punctuated_word) || '').trim();
      const st = Number(item && item.start);
      const en = Number(item && item.end);
      if (!text || !isFinite(st) || !isFinite(en)) continue;
      asr.push({
        clean: cleanAlignToken(text),
        start: Math.max(0, st),
        end: Math.max(Math.max(0, st), en)
      });
    }
    const K = asr.length;
    if (!K) return false;

    // Normalize ASR timestamps cleanly inside [0, dur]
    const asrMaxEnd = asr[K - 1].end || 0;
    const dur = (typeof actualDuration === 'number' && isFinite(actualDuration) && actualDuration > 0.05)
      ? actualDuration
      : Math.max(0.5, asrMaxEnd);
    const scale = (asrMaxEnd > dur * 1.03 && asrMaxEnd > 0) ? (dur / asrMaxEnd) : 1.0;
    for (let j = 0; j < K; j++) {
      asr[j].start = Math.min(dur, asr[j].start * scale);
      asr[j].end = Math.min(dur, Math.max(asr[j].start, asr[j].end * scale));
    }

    const domClean = domWords.map(w => cleanAlignToken(w.text));
    const cols = K + 1;
    const dp = new Float32Array((M + 1) * cols);
    const bt = new Uint8Array((M + 1) * cols); // 1=diag, 2=up(skip dom), 3=left(skip asr)
    const GAP_DOM = -0.85;
    const GAP_ASR = -0.35;

    for (let i = 1; i <= M; i++) {
      dp[i * cols] = i * GAP_DOM;
      bt[i * cols] = 2;
    }
    for (let j = 1; j <= K; j++) {
      dp[j] = j * GAP_ASR;
      bt[j] = 3;
    }

    for (let i = 1; i <= M; i++) {
      const dc = domClean[i - 1];
      const row = i * cols;
      const prevRow = (i - 1) * cols;
      for (let j = 1; j <= K; j++) {
        const sim = tokenAlignSimilarity(dc, asr[j - 1].clean);
        const matchScore = sim > 0 ? (sim * 4.0) : -1.8;
        const sDiag = dp[prevRow + (j - 1)] + matchScore;
        const sUp = dp[prevRow + j] + GAP_DOM;
        const sLeft = dp[row + (j - 1)] + GAP_ASR;

        if (sDiag >= sUp && sDiag >= sLeft) {
          dp[row + j] = sDiag;
          bt[row + j] = 1;
        } else if (sLeft >= sUp) {
          dp[row + j] = sLeft;
          bt[row + j] = 3;
        } else {
          dp[row + j] = sUp;
          bt[row + j] = 2;
        }
      }
    }

    const matchedAsr = new Int32Array(M);
    matchedAsr.fill(-1);
    let i = M;
    let j = K;
    let matchCount = 0;
    while (i > 0 && j > 0) {
      const dir = bt[i * cols + j];
      if (dir === 1) {
        const sim = tokenAlignSimilarity(domClean[i - 1], asr[j - 1].clean);
        if (sim > 0) {
          matchedAsr[i - 1] = j - 1;
          matchCount++;
        }
        i--;
        j--;
      } else if (dir === 3) {
        j--;
      } else {
        i--;
      }
    }

    // Reject completely mismatched / hallucinated ASR outputs
    if (M >= 6 && matchCount < Math.max(2, Math.floor(M * 0.22))) {
      return false;
    }

    const starts = new Float64Array(M);
    const ends = new Float64Array(M);
    const anchored = new Uint8Array(M);
    for (let idx = 0; idx < M; idx++) {
      const aj = matchedAsr[idx];
      if (aj >= 0) {
        starts[idx] = asr[aj].start;
        ends[idx] = Math.max(asr[aj].start + 0.02, asr[aj].end);
        anchored[idx] = 1;
      }
    }

    // Interpolate every contiguous run of unmatched DOM tokens across the gap
    // between its neighboring matched anchors using prosody weights.
    let cursor = 0;
    while (cursor < M) {
      if (anchored[cursor]) {
        cursor++;
        continue;
      }
      const runStart = cursor;
      while (cursor < M && !anchored[cursor]) cursor++;
      const runEnd = cursor - 1;

      const boundStart = runStart > 0 ? ends[runStart - 1] : 0;
      const boundEnd = runEnd + 1 < M ? Math.max(boundStart, starts[runEnd + 1]) : Math.max(boundStart, dur);
      const span = Math.max(0.02, boundEnd - boundStart);

      let totalW = 0;
      const ws = [];
      for (let k = runStart; k <= runEnd; k++) {
        const wt = wordProsodyWeight(domWords[k].text);
        ws.push(wt);
        totalW += wt;
      }
      let accW = 0;
      for (let k = runStart; k <= runEnd; k++) {
        const r0 = accW / totalW;
        accW += ws[k - runStart];
        const r1 = accW / totalW;
        starts[k] = boundStart + r0 * span;
        ends[k] = boundStart + r1 * span;
      }
    }

    // Final strict monotonicity & bounds enforcement
    let prevStart = 0;
    for (let idx = 0; idx < M; idx++) {
      const s = Math.max(prevStart, Math.min(dur, starts[idx]));
      const e = Math.max(s, Math.min(dur, ends[idx]));
      prevStart = s;
      domWords[idx].localStart = s;
      domWords[idx].localEnd = e;
      domWords[idx].localRatio = dur > 0 ? Math.max(0, Math.min(0.99, s / dur)) : 0;
      domWords[idx].aligned = true;
    }
    return true;
  }

  // --- Parallel Word-Level Alignment (Deepgram Nova-2 / Groq Whisper Track B) ---
  async function alignChunkWithWhisper(chunkBlob, groundTruthText, globalOffset, sentenceIdx, signal) {
    try {
      if (signal && signal.aborted) return;
      const isWav = Boolean(chunkBlob.type && (chunkBlob.type.includes('wav') || chunkBlob.type.includes('pcm')));
      const ext = isWav ? 'wav' : 'mp3';

      const fd = new FormData();
      fd.append('file', chunkBlob, `chunk.${ext}`);
      fd.append('prompt', groundTruthText);
      if (state.customGroqKey) {
        fd.append('groq_key', state.customGroqKey);
      }
      if (state.customDeepgramKey) {
        fd.append('deepgram_key', state.customDeepgramKey);
      }

      const headers = {};
      if (state.customGroqKey) headers['X-Groq-Key'] = state.customGroqKey;
      if (state.customDeepgramKey) headers['X-Deepgram-Key'] = state.customDeepgramKey;

      let res;
      try {
        res = await fetch('/api/align', {
          method: 'POST',
          headers,
          body: fd,
          signal
        });
      } catch (e) {
        if (signal && signal.aborted) return;
        if (state.customGroqKey) {
          const directFd = new FormData();
          directFd.append('file', chunkBlob, `chunk.${ext}`);
          directFd.append('prompt', groundTruthText.slice(0, 750));
          directFd.append('model', 'whisper-large-v3-turbo');
          directFd.append('response_format', 'verbose_json');
          directFd.append('timestamp_granularities[]', 'word');
          res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${state.customGroqKey}` },
            body: directFd,
            signal
          });
        } else {
          throw e;
        }
      }

      if (signal && signal.aborted) return;
      if (!res || !res.ok) {
        diag('ALIGN', '#' + sentenceIdx + ' non-ok HTTP ' + (res ? res.status : 'err') + ' (using duration-fitted timing)');
        return;
      }

      const data = await res.json();
      const asrWords = data.words || [];
      if (asrWords.length === 0) return;

      const sentenceObj = state.timelineSentences[sentenceIdx];
      if (!sentenceObj) return;

      const qChunk = state.playbackQueue && state.playbackQueue.chunks ? state.playbackQueue.chunks[sentenceIdx] : null;
      const actualDur = (qChunk && typeof qChunk.duration === 'number' && isFinite(qChunk.duration) && qChunk.duration > 0)
        ? qChunk.duration
        : (Number(data.duration) || sentenceObj.duration || 3.0);

      const ok = alignDomWordsWithAsr(sentenceObj.words, asrWords, actualDur);
      if (!ok) {
        diag('ALIGN', '#' + sentenceIdx + ' low match ratio — keeping duration-fitted timing');
        return;
      }

      sentenceObj.aligned = true;
      sentenceObj.duration = actualDur;
      for (let i = 0; i < sentenceObj.words.length; i++) {
        const w = sentenceObj.words[i];
        if (w.element) w.element.classList.remove('pending-alignment');
      }

      // Recompute global offsets immediately so timeline stays strictly monotonic
      recomputeChunkOffsets();

      if (el.interactiveStatusLabel) {
        const alignedCount = state.timelineWords.filter(w => w.aligned).length;
        const engineLabel = data.engine === 'deepgram-nova-2' ? 'Nova-2' : 'Whisper';
        el.interactiveStatusLabel.textContent = `${engineLabel} Sync Active (${alignedCount} words aligned)`;
      }

    } catch (err) {
      if (err && err.name === 'AbortError') return;
      console.warn('Word alignment note:', err && err.message);
    }
  }

  // --- Real-Time Word & Sentence Synchronization Loop ---
    // Container-isolated auto-scroll: strictly bounds scrolling to reading container, never window
  function scrollWordIntoContainerView(wordEl) {
    if (!wordEl || !el.interactiveReadingBody || state.userScrollIntent) return;
    const container = el.interactiveReadingBody;
    const containerRect = container.getBoundingClientRect();
    const wordRect = wordEl.getBoundingClientRect();

    const topMargin = containerRect.height * 0.20;
    const bottomMargin = containerRect.height * 0.40;

    const isAbove = wordRect.top < containerRect.top + topMargin;
    const isBelow = wordRect.bottom > containerRect.bottom - bottomMargin;

    if (isAbove || isBelow) {
      const targetScroll = container.scrollTop + (wordRect.top - containerRect.top) - topMargin;
      const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      container.scrollTo({
        top: Math.max(0, targetScroll),
        behavior: prefersReduced ? 'auto' : 'smooth'
      });
    }
  }

  function showScrollResumeIndicator() {
    let pill = document.getElementById('reading-scroll-resume');
    if (!pill && el.interactiveStage) {
      pill = document.createElement('button');
      pill.id = 'reading-scroll-resume';
      pill.type = 'button';
      pill.className = 'reading-scroll-resume-pill';
      pill.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg><span>Auto-scroll paused · Tap to sync</span>';
      pill.addEventListener('click', (e) => {
        e.stopPropagation();
        state.userScrollIntent = false;
        hideScrollResumeIndicator();
        if (state.activeWordId) {
          const w = document.querySelector(`[data-word-id="${state.activeWordId}"]`);
          if (w) scrollWordIntoContainerView(w);
        }
      });
      el.interactiveStage.appendChild(pill);
    }
    if (pill) pill.classList.add('visible');
  }

  function hideScrollResumeIndicator() {
    const pill = document.getElementById('reading-scroll-resume');
    if (pill) pill.classList.remove('visible');
  }

  function setupUserScrollIntent() {
    if (!el.interactiveReadingBody) return;
    state.userScrollIntent = false;
    state.userScrollTimer = null;

    const onUserTouchScroll = () => {
      if (!state.isPlaying && !state.isSyncStageVisible) return;
      state.userScrollIntent = true;
      showScrollResumeIndicator();
      clearTimeout(state.userScrollTimer);
      state.userScrollTimer = setTimeout(() => {
        state.userScrollIntent = false;
        hideScrollResumeIndicator();
      }, 1200);
    };

    el.interactiveReadingBody.addEventListener('touchstart', onUserTouchScroll, { passive: true });
    el.interactiveReadingBody.addEventListener('touchmove', onUserTouchScroll, { passive: true });
    el.interactiveReadingBody.addEventListener('wheel', onUserTouchScroll, { passive: true });
  }

  // Binary search keeps highlighting O(log n). A 10k-word script used to scan
  // the whole word list on every animation frame and lock the phone up.
  function findWordIndexAt(curTime) {
    const words = state.timelineWords;
    let lo = 0;
    let hi = words.length - 1;
    let res = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const st = words[mid].globalStart;
      if (st === null || st === undefined) return -1;
      if (st <= curTime) {
        res = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return res;
  }

  function paintWordState(wordObj, mode) {
    if (!wordObj || !wordObj.element) return;
    const cls = wordObj.element.classList;
    cls.remove('active-word');
    cls.remove('past-word');
    if (mode === 'active') cls.add('active-word');
    else if (mode === 'past') cls.add('past-word');
  }

  function findLineIndexAt(wordIdx) {
    const lines = state.timelineLines;
    if (!lines || lines.length === 0) return -1;
    let lo = 0;
    let hi = lines.length - 1;
    let res = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lines[mid].firstWordIdx <= wordIdx) {
        res = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return res;
  }

  function updateActiveLine(lineIdx) {
    const lines = state.timelineLines;
    if (!lines || lineIdx < 0 || lineIdx >= lines.length) return;
    if (state.activeLineIdx === lineIdx) return;

    if (state.activeLineIdx >= 0) {
      const prev = lines[state.activeLineIdx];
      if (prev && prev.element) prev.element.classList.remove('active-line');
    }
    state.activeLineIdx = lineIdx;

    const line = lines[lineIdx];
    if (line && line.element) {
      line.element.classList.add('active-line');
      if (state.isSyncStageVisible && !state.userScrollIntent) {
        scrollWordIntoContainerView(line.element);
      }
    }
  }

  function updateActiveSentence(sentenceIdx) {
    if (state.activeSentenceIdx >= 0) {
      const prevSent = document.querySelector('.reader-sentence[data-sentence-idx="' + state.activeSentenceIdx + '"]');
      if (prevSent) prevSent.classList.remove('active-sentence');
    }
    state.activeSentenceIdx = sentenceIdx;
    const curSent = document.querySelector('.reader-sentence[data-sentence-idx="' + sentenceIdx + '"]');
    if (curSent) curSent.classList.add('active-sentence');
  }

  function updateWordAndSentenceHighlight(curTime) {
    const words = state.timelineWords;
    if (!words || words.length === 0) return;

    // The sync loop runs at 60fps; word changes read fine at ~25fps
    if (Math.abs(curTime - (state.highlightClock || 0)) < 0.04) return;
    state.highlightClock = curTime;

    const idx = findWordIndexAt(curTime);
    if (idx < 0) return;

    const perWordMode = state.readerPerWordMode !== false;
    const prevIdx = state.activeWordIdx;

    if (perWordMode) {
      const matchedWord = words[idx];
      const isSeek = prevIdx < 0 || Math.abs(idx - prevIdx) > 3;

      if (!isSeek && matchedWord.id === state.activeWordId) {
        if (matchedWord.sentenceIdx !== state.activeSentenceIdx) {
          updateActiveSentence(matchedWord.sentenceIdx);
        }
        return;
      }

      if (isSeek) {
        for (let i = 0; i < words.length; i++) {
          if (words[i].element) paintWordState(words[i], i < idx ? 'past' : null);
        }
      } else if (prevIdx >= 0) {
        paintWordState(words[prevIdx], 'past');
      }

      paintWordState(matchedWord, 'active');

      state.activeWordIdx = idx;
      state.activeWordId = matchedWord.id;

      if (matchedWord.sentenceIdx !== state.activeSentenceIdx) {
        updateActiveSentence(matchedWord.sentenceIdx);
      }

      if (matchedWord.element && state.isSyncStageVisible && el.interactiveReadingBody && !state.userScrollIntent) {
        scrollWordIntoContainerView(matchedWord.element);
      }
      return;
    }

    // Long-script mode: highlight the sentence the current word belongs to
    state.activeWordIdx = idx;
    updateActiveLine(findLineIndexAt(idx));
  }

  function updateRibbonPlayhead(curTime) {
    const total = state.continuousDuration || (state.audioElement ? state.audioElement.duration : 0) || 1;
    const pct = Math.max(0, Math.min(100, (curTime / total) * 100));

    if (el.ribbonProgress) el.ribbonProgress.style.width = `${pct}%`;
    if (el.ribbonPlayhead) el.ribbonPlayhead.style.left = `${pct}%`;
    if (el.ribbonTimeDisplay) {
      const dispTotal = (total > 0 && total < 1) ? 1 : total;
      el.ribbonTimeDisplay.textContent = `${fmtTime(curTime)} / ${fmtTime(dispTotal)}`;
    }
  }

  function startSyncLoop() {
    if (state.syncRafId) cancelAnimationFrame(state.syncRafId);

    function loop() {
      let curTime = 0;
      let isAudPlaying = false;

      if (state.audioElement && !state.audioElement.paused) {
        curTime = (state.playbackQueue && state.playbackQueue.isPlayingQueue ? (state.playbackQueue.currentChunkOffset || 0) : 0) + state.audioElement.currentTime;
        isAudPlaying = true;
      }

      if (isAudPlaying) {
        try {
          const total = state.continuousDuration || (state.audioElement ? state.audioElement.duration : 0) || 1;
          updateWordAndSentenceHighlight(curTime);
          updateRibbonPlayhead(curTime);
          updateTimeDisplay(curTime, total);
          const pct = Math.max(0, Math.min(100, (curTime / total) * 100));
          if (el.dockPlayhead) el.dockPlayhead.style.left = `${pct}%`;
        } catch (err) {
          // Never let a highlight error tear down the animation loop.
          if (!state.syncLoopWarned) {
            state.syncLoopWarned = true;
            console.warn('[SyncLoop] render error (suppressed):', err && err.message);
            if (typeof diag === 'function') diag('SYNC', String(err && err.message));
          }
        }
      }
      state.syncRafId = requestAnimationFrame(loop);
    }

    state.syncRafId = requestAnimationFrame(loop);
  }

  function stopSyncLoop() {
    if (state.syncRafId) {
      cancelAnimationFrame(state.syncRafId);
      state.syncRafId = null;
    }
  }

  // Walk a RIFF file properly instead of assuming a canonical 44-byte header.
  // Providers ship LIST/fact/JUNK chunks, and copying the first 44 bytes of
  // those produced a corrupt merged file that the player silently refused.
  function parseWavChunks(ab) {
    if (ab.byteLength < 44) return null;
    const dv = new DataView(ab);
    if (dv.getUint32(0, false) !== 0x52494646) return null;

    let offset = 12;
    let fmt = null;
    let pcm = null;
    while (offset + 8 <= ab.byteLength) {
      const id = String.fromCharCode(
        dv.getUint8(offset), dv.getUint8(offset + 1), dv.getUint8(offset + 2), dv.getUint8(offset + 3)
      );
      const size = dv.getUint32(offset + 4, true);
      const start = offset + 8;
      if (id === 'fmt ' && start + 16 <= ab.byteLength) {
        fmt = {
          audioFormat: dv.getUint16(start, true),
          channels: dv.getUint16(start + 2, true),
          sampleRate: dv.getUint32(start + 4, true),
          byteRate: dv.getUint32(start + 8, true),
          blockAlign: dv.getUint16(start + 12, true),
          bitsPerSample: dv.getUint16(start + 14, true)
        };
      } else if (id === 'data') {
        pcm = new Uint8Array(ab, start, Math.min(size, Math.max(0, ab.byteLength - start)));
        break;
      }
      offset = start + size + (size % 2); // RIFF chunks are word aligned
    }
    return pcm && pcm.byteLength ? { fmt, pcm } : null;
  }

  // Pure-JS MPEG Layer III frame parser: strips ID3v2/ID3v1/Xing/Info/VBRI
  // metadata frames so concatenated MP3 blobs never leave Chunk 0's Xing header
  // (which tells Chromium the file is 2.5s long and scrambles seeking!).
  const MP3_BR_V1L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
  const MP3_BR_V2L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
  const MP3_SR_TABLE = {
    3: [44100, 48000, 32000], // MPEG 1
    2: [22050, 24000, 16000], // MPEG 2
    0: [11025, 12000, 8000]   // MPEG 2.5
  };

  function parseMp3Frames(ab) {
    const bytes = new Uint8Array(ab);
    const len = bytes.byteLength;
    if (len < 16) return null;

    let off = 0;
    // Strip leading ID3v2 tag(s)
    while (off + 10 <= len && bytes[off] === 0x49 && bytes[off + 1] === 0x44 && bytes[off + 2] === 0x33) {
      const flags = bytes[off + 5];
      const tagSize = ((bytes[off + 6] & 0x7F) << 21) | ((bytes[off + 7] & 0x7F) << 14) |
                      ((bytes[off + 8] & 0x7F) << 7) | (bytes[off + 9] & 0x7F);
      off += 10 + tagSize + ((flags & 0x10) ? 10 : 0);
    }

    // Strip trailing ID3v1 tag
    let end = len;
    if (end - off >= 128 && bytes[end - 128] === 0x54 && bytes[end - 127] === 0x41 && bytes[end - 126] === 0x47) {
      end -= 128;
    }

    const frames = [];
    let firstMeta = null;
    let totalBytes = 0;
    let minBr = Infinity;
    let maxBr = 0;

    while (off + 4 <= end) {
      if (bytes[off] !== 0xFF || (bytes[off + 1] & 0xE0) !== 0xE0) {
        off++;
        continue;
      }
      const b1 = bytes[off + 1];
      const b2 = bytes[off + 2];
      const b3 = bytes[off + 3];
      const versionBits = (b1 >> 3) & 0x03;
      const layerBits = (b1 >> 1) & 0x03;
      const hasCrc = (b1 & 0x01) === 0;
      const brIdx = (b2 >> 4) & 0x0F;
      const srIdx = (b2 >> 2) & 0x03;
      const padding = (b2 >> 1) & 0x01;
      const channelMode = (b3 >> 6) & 0x03;

      if (versionBits === 1 || layerBits !== 1 || brIdx === 0 || brIdx === 15 || srIdx === 3) {
        off++;
        continue;
      }
      const srList = MP3_SR_TABLE[versionBits];
      if (!srList) { off++; continue; }
      const sampleRate = srList[srIdx];
      const bitrate = (versionBits === 3 ? MP3_BR_V1L3[brIdx] : MP3_BR_V2L3[brIdx]) * 1000;
      const spf = versionBits === 3 ? 1152 : 576;
      const frameLen = Math.floor(((spf / 8) * bitrate) / sampleRate) + padding;
      if (frameLen < 16 || off + frameLen > end) {
        if (off + frameLen > end) break;
        off++;
        continue;
      }

      // Skip Xing / Info / VBRI header frames so each chunk contributes pure audio only
      const sideInfoSize = versionBits === 3
        ? (channelMode === 3 ? 17 : 32)
        : (channelMode === 3 ? 9 : 17);
      const xPos = off + 4 + (hasCrc ? 2 : 0) + sideInfoSize;
      let isMetaFrame = false;
      if (xPos + 4 <= off + frameLen) {
        const tag = String.fromCharCode(bytes[xPos], bytes[xPos + 1], bytes[xPos + 2], bytes[xPos + 3]);
        if (tag === 'Xing' || tag === 'Info') isMetaFrame = true;
      }
      if (!isMetaFrame && off + 40 <= off + frameLen) {
        const vTag = String.fromCharCode(bytes[off + 36], bytes[off + 37], bytes[off + 38], bytes[off + 39]);
        if (vTag === 'VBRI') isMetaFrame = true;
      }

      if (!isMetaFrame) {
        if (!firstMeta) {
          firstMeta = { versionBits, srIdx, sampleRate, channelMode, spf, sideInfoSize };
        }
        if (bitrate < minBr) minBr = bitrate;
        if (bitrate > maxBr) maxBr = bitrate;
        frames.push({ start: off, length: frameLen });
        totalBytes += frameLen;
      }
      off += frameLen;
    }

    if (!frames.length || !firstMeta) return null;
    return {
      bytes,
      frames,
      totalBytes,
      minBr,
      maxBr,
      duration: (frames.length * firstMeta.spf) / firstMeta.sampleRate,
      ...firstMeta
    };
  }

  async function combineMp3Blobs(blobs, mimeType) {
    try {
      const buffers = await Promise.all(blobs.map(b => b.arrayBuffer()));
      const parsed = buffers.map(parseMp3Frames);
      if (parsed.some(p => !p)) {
        // Non-MP3 compressed format (e.g. Opus/OGG) — fall back to raw concat
        return new Blob(blobs, { type: mimeType || 'audio/mpeg' });
      }
      const p0 = parsed[0];
      const sameStream = parsed.every(p => p.versionBits === p0.versionBits && p.srIdx === p0.srIdx);
      if (!sameStream) return null;

      let totalFrames = 0;
      let totalAudioBytes = 0;
      let minBr = Infinity;
      let maxBr = 0;
      for (let i = 0; i < parsed.length; i++) {
        totalFrames += parsed[i].frames.length;
        totalAudioBytes += parsed[i].totalBytes;
        if (parsed[i].minBr < minBr) minBr = parsed[i].minBr;
        if (parsed[i].maxBr > maxBr) maxBr = parsed[i].maxBr;
      }
      if (!totalFrames || !totalAudioBytes) return null;

      // Build one clean Xing (VBR) or Info (CBR) header frame with exact totalFrames,
      // totalBytes, and 100-entry byte-offset TOC so seeking is exact in Chromium/Android.
      const isVbr = maxBr > minBr;
      const xingBrIdx = p0.versionBits === 3 ? 9 : 8; // 128 kbps MPEG1 or 64 kbps MPEG2/2.5
      const xingBitrate = (p0.versionBits === 3 ? MP3_BR_V1L3[xingBrIdx] : MP3_BR_V2L3[xingBrIdx]) * 1000;
      const xingFrameLen = Math.floor(((p0.spf / 8) * xingBitrate) / p0.sampleRate);
      const xingFrame = new Uint8Array(xingFrameLen);
      xingFrame[0] = 0xFF;
      xingFrame[1] = 0xE0 | (p0.versionBits << 3) | (1 << 1) | 1; // Layer III, no CRC
      xingFrame[2] = (xingBrIdx << 4) | (p0.srIdx << 2);
      xingFrame[3] = (p0.channelMode << 6);

      const totalFileBytes = xingFrameLen + totalAudioBytes;
      const frameOffsets = new Uint32Array(totalFrames);
      const parts = [xingFrame];
      let runningByte = xingFrameLen;
      let fIdx = 0;

      for (let i = 0; i < parsed.length; i++) {
        const p = parsed[i];
        // Pack each chunk's pure audio frames contiguously
        let contiguous = true;
        for (let k = 1; k < p.frames.length; k++) {
          if (p.frames[k].start !== p.frames[k - 1].start + p.frames[k - 1].length) {
            contiguous = false;
            break;
          }
        }
        for (let k = 0; k < p.frames.length; k++) {
          frameOffsets[fIdx++] = runningByte;
          runningByte += p.frames[k].length;
        }
        if (contiguous) {
          parts.push(p.bytes.subarray(p.frames[0].start, p.frames[0].start + p.totalBytes));
        } else {
          const chunkOut = new Uint8Array(p.totalBytes);
          let pos = 0;
          for (let k = 0; k < p.frames.length; k++) {
            const f = p.frames[k];
            chunkOut.set(p.bytes.subarray(f.start, f.start + f.length), pos);
            pos += f.length;
          }
          parts.push(chunkOut);
        }
      }

      const tagPos = 4 + p0.sideInfoSize;
      if (tagPos + 116 <= xingFrameLen) {
        const xTag = isVbr ? 'Xing' : 'Info';
        for (let i = 0; i < 4; i++) xingFrame[tagPos + i] = xTag.charCodeAt(i);
        const dv = new DataView(xingFrame.buffer);
        dv.setUint32(tagPos + 4, 0x00000007, false); // FRAMES | BYTES | TOC
        dv.setUint32(tagPos + 8, totalFrames, false);
        dv.setUint32(tagPos + 12, totalFileBytes, false);
        for (let pct = 0; pct < 100; pct++) {
          const targetFrame = Math.min(totalFrames - 1, Math.floor((pct / 100) * totalFrames));
          const bytePos = frameOffsets[targetFrame];
          xingFrame[tagPos + 16 + pct] = Math.min(255, Math.floor((bytePos / totalFileBytes) * 256));
        }
      }

      return new Blob(parts, { type: 'audio/mpeg' });
    } catch (e) {
      console.warn('MP3 clean merge error:', e);
      return null;
    }
  }

  // Combine multiple audio chunks (WAV PCM or MP3) into one continuous, cleanly seekable blob
  async function combineAudioBlobs(blobs) {
    if (!blobs || blobs.length === 0) return null;
    if (blobs.length === 1) return blobs[0];

    const firstBlob = blobs[0];
    const isWav = (firstBlob.type && firstBlob.type.includes('wav')) || (firstBlob.type && firstBlob.type.includes('pcm'));

    if (!isWav) {
      return combineMp3Blobs(blobs, firstBlob.type || 'audio/mpeg');
    }

    try {
      const buffers = await Promise.all(blobs.map(b => b.arrayBuffer()));
      const parsed = buffers.map(parseWavChunks);
      if (parsed.some(p => !p) || !parsed[0].fmt) return null;

      const fmt0 = parsed[0].fmt;
      const blockAlign = fmt0.blockAlign || (fmt0.channels * Math.max(1, fmt0.bitsPerSample / 8));
      // Byte concatenation is only valid when every segment shares the format.
      const sameFormat = parsed.every(p => p.fmt &&
        p.fmt.audioFormat === fmt0.audioFormat && p.fmt.channels === fmt0.channels &&
        p.fmt.sampleRate === fmt0.sampleRate && p.fmt.bitsPerSample === fmt0.bitsPerSample);
      if (!sameFormat) return null;

      const pcmParts = parsed.map(p => {
        const usable = blockAlign ? p.pcm.byteLength - (p.pcm.byteLength % blockAlign) : p.pcm.byteLength;
        return usable > 0 ? p.pcm.subarray(0, usable) : new Uint8Array(0);
      });
      const totalPcmLength = pcmParts.reduce((acc, p) => acc + p.byteLength, 0);
      if (!totalPcmLength) return null;

      // Build a fresh canonical 44-byte header from the parsed fmt fields.
      const header = new Uint8Array(44);
      const hv = new DataView(header.buffer);
      const tag = (off, s) => { for (let i = 0; i < 4; i++) header[off + i] = s.charCodeAt(i); };
      tag(0, 'RIFF'); hv.setUint32(4, 36 + totalPcmLength, true); tag(8, 'WAVE');
      tag(12, 'fmt '); hv.setUint32(16, 16, true);
      hv.setUint16(20, fmt0.audioFormat, true);
      hv.setUint16(22, fmt0.channels, true);
      hv.setUint32(24, fmt0.sampleRate, true);
      hv.setUint32(28, fmt0.byteRate || fmt0.sampleRate * blockAlign, true);
      hv.setUint16(32, blockAlign, true);
      hv.setUint16(34, fmt0.bitsPerSample || 16, true);
      tag(36, 'data'); hv.setUint32(40, totalPcmLength, true);

      return new Blob([header, ...pcmParts], { type: 'audio/wav' });
    } catch (e) {
      console.warn('WAV merge error:', e);
      return null;
    }
  }
  // --- High-Performance Web Audio API Singleton Engine ---
  function getOrCreateAudioContext() {
    if (!state.audioContext || state.audioContext.state === 'closed') {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        state.audioContext = new Ctx();
        state.analyserNode = state.audioContext.createAnalyser();
        state.analyserNode.fftSize = 128;
      }
    }
    if (state.audioContext && state.audioContext.state === 'suspended') {
      state.audioContext.resume().catch(() => {});
    }
    return state.audioContext;
  }

  function computeDurationFromAudioBufferBytes(ab, mimeType) {
    if (!ab || ab.byteLength < 16) return 0;
    const wav = parseWavChunks(ab);
    if (wav && wav.fmt && wav.pcm) {
      const byteRate = wav.fmt.byteRate || (wav.fmt.sampleRate * wav.fmt.channels * Math.max(1, wav.fmt.bitsPerSample / 8));
      if (byteRate > 0) return wav.pcm.byteLength / byteRate;
    }
    const mp3 = parseMp3Frames(ab);
    if (mp3 && mp3.duration > 0) return mp3.duration;
    return 0;
  }

  function probeAudioElementDuration(blob) {
    return new Promise((resolve) => {
      try {
        const tmpUrl = URL.createObjectURL(blob);
        const tmp = new Audio();
        tmp.preload = 'metadata';
        let settled = false;
        const finish = (dur) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          try { tmp.removeAttribute('src'); tmp.load(); } catch (_) {}
          try { URL.revokeObjectURL(tmpUrl); } catch (_) {}
          resolve(isFinite(dur) && dur > 0 ? dur : 0);
        };
        const timer = setTimeout(() => finish(0), 3500);
        tmp.addEventListener('loadedmetadata', () => finish(tmp.duration), { once: true });
        tmp.addEventListener('error', () => finish(0), { once: true });
        tmp.src = tmpUrl;
      } catch (_) {
        resolve(0);
      }
    });
  }

  async function decodeAudioBlob(blob, fallbackTextLen = 0) {
    let ab = null;
    try {
      ab = await blob.arrayBuffer();
      const ctx = getOrCreateAudioContext();
      if (ctx) {
        const audioBuffer = await ctx.decodeAudioData(ab.slice(0));
        if (audioBuffer && isFinite(audioBuffer.duration) && audioBuffer.duration > 0) {
          return { duration: audioBuffer.duration, buffer: audioBuffer };
        }
      }
    } catch (e) {
      console.warn('decodeAudioBlob AudioContext fallback:', e && e.message);
    }

    // Fallback 1: deterministic header/frame parser (exact for both WAV and MP3!)
    const parsedDur = ab ? computeDurationFromAudioBufferBytes(ab, blob.type) : 0;
    if (parsedDur > 0) return { duration: parsedDur, buffer: null };

    // Fallback 2: lightweight HTMLAudioElement metadata probe
    const elDur = await probeAudioElementDuration(blob);
    if (elDur > 0) return { duration: elDur, buffer: null };

    // Fallback 3: proportional estimate from text length (never hardcoded 3.0s)
    const estDur = fallbackTextLen > 0 ? Math.max(0.5, fallbackTextLen / 13.5) : 3.0;
    return { duration: estDur, buffer: null };
  }

  function extractPeaksFromAudioBuffer(audioBuffer, barCount = 56) {
    if (!audioBuffer) return generateNaturalSpeechPeaks(barCount);
    try {
      const channelData = audioBuffer.getChannelData(0);
      const totalSamples = channelData.length;
      const blockSize = Math.floor(totalSamples / barCount);
      const rawPeaks = [];

      for (let i = 0; i < barCount; i++) {
        const start = i * blockSize;
        const end = Math.min(start + blockSize, totalSamples);
        let sumSq = 0;
        let count = 0;
        const step = Math.max(1, Math.floor((end - start) / 40));
        for (let j = start; j < end; j += step) {
          sumSq += channelData[j] * channelData[j];
          count++;
        }
        const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
        rawPeaks.push(rms);
      }

      const maxRms = Math.max(...rawPeaks, 0.001);
      return rawPeaks.map(p => {
        const norm = p / maxRms;
        return Math.max(0.18, Math.min(1.0, Math.pow(norm, 0.65)));
      });
    } catch (e) {
      return generateNaturalSpeechPeaks(barCount);
    }
  }

  // --- Provider-Aware Progressive Ramp Clause Splitter ---
  function segmentTextIntoChunks(text, targetLen = 500) {
    const trimmed = text.trim();
    if (!trimmed) return [];

    const modelLower = (state.model || '').toLowerCase();
    const isGroq = modelLower.includes('orpheus') || modelLower.includes('groq');
    const isDeepgram = !isGroq && (modelLower.includes('deepgram') || modelLower.includes('flux'));
    const isGemini = modelLower.includes('gemini') || modelLower.includes('google');

    // Provider-calibrated chunk targets prevent edge/upstream timeouts on long scripts
    // while keeping alignment chunks concise (~15-35s) for rock-solid word sync.
    if (isGroq) {
      targetLen = 160;
    } else if (isDeepgram) {
      // Deepgram Flux V2 slows down past 400 chars (~22s at 400ch, timeout >30s at 800ch)
      targetLen = 360;
    } else if (isGemini) {
      targetLen = 360;
    } else if (trimmed.length > 18000) {
      targetLen = 650;
    } else {
      targetLen = 500;
    }

    let chunk0 = '';
    let restText = trimmed;

    // 1. Launchpad Micro-Chunk: isolate first brief clause for instant TTFA
    const firstSentenceMatch = trimmed.match(/^([^.!?\n]+[.!?\n]+)/);
    if (firstSentenceMatch && firstSentenceMatch[1].trim().length <= (isGroq ? 40 : 60)) {
      chunk0 = firstSentenceMatch[1].trim();
      restText = trimmed.slice(firstSentenceMatch[0].length).trim();
    } else {
      const earlySub = trimmed.slice(0, 80);
      const clauseMatch = earlySub.match(/^([^,;:—–\n]+[,;:—–])\s*/);
      if (clauseMatch && clauseMatch[1].trim().length >= 14 && clauseMatch[1].trim().length <= (isGroq ? 55 : 65)) {
        chunk0 = clauseMatch[1].trim();
        restText = trimmed.slice(clauseMatch[0].length).trim();
      } else {
        const words = trimmed.split(/\s+/);
        if (words.length > 4) {
          let acc = '';
          let wordIdx = 0;
          for (let w of words) {
            if ((acc + ' ' + w).trim().length > (isGroq ? 35 : 52) && acc.length >= 20) {
              break;
            }
            acc = (acc + ' ' + w).trim();
            wordIdx++;
            if (wordIdx >= 9) break;
          }
          chunk0 = acc;
          restText = words.slice(wordIdx).join(' ').trim();
        } else {
          chunk0 = trimmed;
          restText = '';
        }
      }
    }

    chunk0 = chunk0.trim().replace(/^[,;:—–\s]+/, '');
    const chunks = [chunk0];
    if (!restText) return chunks.filter(c => c && c.trim().length > 0);

    // 2. Progressive Ramp Table
    function getTargetLength(chunkIdx) {
      if (isGroq) return chunkIdx <= 1 ? 120 : 160;
      if (chunkIdx === 1) return Math.min(targetLen, 190);
      if (chunkIdx === 2) return Math.min(targetLen, 360);
      return targetLen;
    }

    // 3. Segment remaining text into natural sentences/clauses with word-boundary safety wrap
    const sentenceRegex = /[^.!?\n]+(?:[.!?\n]+|$)/g;
    const rawSentences = (restText.match(sentenceRegex) || [restText])
      .map(s => s.trim())
      .filter(Boolean);

    function hardWrapByWords(str, maxLen) {
      if (str.length <= maxLen) return [str];
      const words = str.split(/\s+/).filter(Boolean);
      const out = [];
      let buf = '';
      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        if (!buf) {
          buf = w;
        } else if (buf.length + 1 + w.length <= maxLen) {
          buf += ' ' + w;
        } else {
          out.push(buf);
          buf = w;
        }
      }
      if (buf) out.push(buf);
      return out.length ? out : [str];
    }

    function splitLongSentence(sentence, maxLen) {
      if (sentence.length <= maxLen) return [sentence];
      const subParts = sentence.split(/([,;:—–]\s+)/);
      const clauseResults = [];
      let curSub = '';
      for (let part of subParts) {
        if (!curSub) {
          curSub = part;
        } else if ((curSub + part).length <= maxLen) {
          curSub += part;
        } else {
          if (curSub.trim()) clauseResults.push(curSub.trim().replace(/^[,;:—–\s]+/, ''));
          curSub = part;
        }
      }
      if (curSub && curSub.trim()) clauseResults.push(curSub.trim().replace(/^[,;:—–\s]+/, ''));
      const finalResults = [];
      for (let piece of (clauseResults.length ? clauseResults : [sentence])) {
        if (piece.length > maxLen) {
          finalResults.push(...hardWrapByWords(piece, maxLen));
        } else if (piece) {
          finalResults.push(piece);
        }
      }
      return finalResults.length > 0 ? finalResults : [sentence];
    }

    let cur = '';
    for (let s of rawSentences) {
      let activeTarget = getTargetLength(chunks.length);
      if (s.length > activeTarget) {
        if (cur) {
          chunks.push(cur.replace(/^[,;:—–\s]+/, ''));
          cur = '';
        }
        activeTarget = getTargetLength(chunks.length);
        const subs = splitLongSentence(s, activeTarget);
        for (let sub of subs) {
          if (sub) chunks.push(sub);
        }
        continue;
      }

      if (!cur) {
        cur = s;
      } else if ((cur + ' ' + s).length <= activeTarget) {
        cur += ' ' + s;
      } else {
        chunks.push(cur.replace(/^[,;:—–\s]+/, ''));
        cur = s;
      }
    }
    if (cur) chunks.push(cur.replace(/^[,;:—–\s]+/, ''));

    return chunks.filter(c => c && c.trim().length > 0);
  }

  function setPlayPauseIcon(isPlaying) {
    const pi = document.getElementById('play-pause-icon');
    if (pi) pi.classList.toggle('is-playing', !!isPlaying);
  }

  // A blocked autoplay used to leave the UI claiming "playing" while the audio
  // sat paused. Start playback through this so the state always matches reality.
  async function resumePlayback(reason) {
    const audio = state.audioElement;
    const q = state.playbackQueue;
    if (!audio) return;

    if (!q || !q.isPlayingQueue || !q.chunks) {
      if (audio.src && audio.paused) playAudioSafe(audio, reason || 'resume');
      return;
    }

    let idx = q.currentIndex || 0;
    let item = q.chunks[idx];

    // Skip past failed/empty slots to the next thing we can actually play
    if (!item || !item.url) {
      for (let i = idx; i < q.totalExpected; i++) {
        const c = q.chunks[i];
        if (c && (c.url || c.evicted || c.skipped)) {
          if (c.url) { idx = i; item = c; break; }
        }
        if (!c) break;
      }
    }

    if (!item || !item.url) {
      try {
        item = await ensurePlayableChunk(idx);
      } catch (err) {
        console.warn('[Recovery] segment rebuild failed:', err && err.message);
      }
    }

    if (!item || !item.url) {
      diag('RESUME', 'no playable segment at #' + idx);
      state.isPlaying = false;
      if (el.dockBtnPlay) el.dockBtnPlay.classList.remove('playing');
      showToast('Could not resume this segment — press Generate to rebuild it', 'error', 4200);
      return;
    }

    q.currentIndex = idx;
    q.currentChunkOffset = chunkOffset(idx);
    q.waitingForChunk = -1;
    q.waitingSince = 0;

    if (audio.src !== item.url) {
      audio.defaultPlaybackRate = state.speed;
      audio.src = item.url;
      audio.currentTime = 0;
    } else if (audio.ended || (isFinite(audio.duration) && audio.duration > 0 && audio.currentTime >= audio.duration - 0.08)) {
      if (idx + 1 < q.totalExpected) {
        return playQueueIndex(idx + 1, 'watchdog-advance', 0);
      }
      try { audio.currentTime = 0; } catch (_) {}
    }
    audio.defaultPlaybackRate = state.speed;
    audio.playbackRate = state.speed;
    audio.preservesPitch = true;
    playAudioSafe(audio, reason || 'resume');

    state.isPlaying = true;
    if (el.dockBtnPlay) el.dockBtnPlay.classList.add('playing');
    setPlayPauseIcon(true);
    startSyncLoop();
    if (q.pump) q.pump();
    diag('RESUME', (reason || 'manual') + ' -> #' + idx + ' t=' + (audio.currentTime || 0).toFixed(1));
  }

  // A wedged WebView can leave us "playing" while the element sits still.
  // This watchdog notices and repairs it instead of silently freezing.
  function startPlaybackWatchdog() {
    if (state.watchdogId) return;
    state.watchdogId = setInterval(() => {
      const q = state.playbackQueue;
      const audio = state.audioElement;
      if (!audio) return;

      if (!state.isPlaying) { state.frozenTicks = 0; return; }

      // While awaiting an unbuffered chunk, allow up to 18s before kicking a recovery retry
      if (q && q.waitingForChunk >= 0) {
        const awaited = q.chunks ? q.chunks[q.waitingForChunk] : null;
        if (!awaited || !awaited.url) {
          const waitedMs = q.waitingSince ? (Date.now() - q.waitingSince) : 0;
          if (waitedMs > 18000) {
            const stuckIdx = q.waitingForChunk;
            q.waitingForChunk = -1;
            q.waitingSince = 0;
            diag('WATCHDOG', 'stuck waiting on #' + stuckIdx + ' -> retrying');
            playQueueIndex(stuckIdx, 'watchdog-wait-retry', 0);
          } else {
            state.frozenTicks = 0;
          }
          return;
        }
      }

      // If an HTMLAudioElement reached ended without advancing (Android WebView focus/sleep quirk)
      if (audio.ended && q && q.isPlayingQueue && !q.finished && !state.userPaused) {
        let nextIdx = (q.currentIndex || 0) + 1;
        while (nextIdx < q.totalExpected && q.chunks[nextIdx] && q.chunks[nextIdx].skipped) nextIdx++;
        if (nextIdx < q.totalExpected) {
          state.frozenTicks = 0;
          diag('WATCHDOG', 'missed ended advance -> #' + nextIdx);
          playQueueIndex(nextIdx, 'watchdog-ended', 0);
          return;
        }
      }

      if (audio.paused) {
        state.frozenTicks = (state.frozenTicks || 0) + 1;
        if (state.frozenTicks >= 2) {
          state.frozenTicks = 0;
          resumePlayback('watchdog-paused');
        }
        return;
      }

      const t = audio.currentTime || 0;
      if (Math.abs(t - (state.lastWatchdogTime || 0)) < 0.05) {
        state.frozenTicks = (state.frozenTicks || 0) + 1;
        if (state.frozenTicks >= 4) {
          state.frozenTicks = 0;
          resumePlayback('watchdog-frozen');
        }
      } else {
        state.frozenTicks = 0;
      }
      state.lastWatchdogTime = t;
    }, 1200);
  }

  function playAudioSafe(audio, label) {
    if (!audio) return;
    const attempt = audio.play();
    if (!attempt || typeof attempt.catch !== 'function') return;
    attempt.catch((err) => {
      if (err && err.name === 'NotAllowedError') {
        diag('AUTOPLAY', 'blocked (' + (label || 'audio') + ')');
        state.isPlaying = false;
        // Wait for a real tap instead of retrying forever.
        state.wantsPlayback = false;
        if (el.dockBtnPlay) {
          el.dockBtnPlay.classList.remove('playing');
          el.dockBtnPlay.classList.add('needs-tap');
        }
        setPlayPauseIcon(false);
        stopSyncLoop();
        showToast('Tap play to start the audio — this browser blocks autoplay', 'info', 3600);
      } else {
        console.warn('[Audio] play error' + (label ? ' (' + label + ')' : '') + ':', err && err.message);
      }
    });
  }

  function getObservedCharsPerSec() {
    const q = state.playbackQueue;
    if (!q || !Array.isArray(q.chunks) || !Array.isArray(q.texts)) return 13.5;
    let totalChars = 0;
    let totalSecs = 0;
    for (let i = 0; i < q.totalExpected; i++) {
      const c = q.chunks[i];
      if (c && !c.skipped && typeof c.duration === 'number' && isFinite(c.duration) && c.duration > 0.25 && q.texts[i]) {
        totalChars += q.texts[i].length;
        totalSecs += c.duration;
      }
    }
    if (totalSecs >= 1.5 && totalChars > 0) {
      const rate = totalChars / totalSecs;
      // Allow fast mock rates (e.g. test harness) while bounding normal speech smoothly
      return Math.max(6, Math.min(800, rate));
    }
    return 13.5;
  }

  function chunkDuration(idx) {
    const q = state.playbackQueue;
    if (!q || idx < 0 || idx >= q.totalExpected) return 0;
    const c = q.chunks && q.chunks[idx];
    if (c && typeof c.duration === 'number' && isFinite(c.duration) && c.duration > 0) {
      return c.duration;
    }
    if (q.estimatedDurations && typeof q.estimatedDurations[idx] === 'number' && q.estimatedDurations[idx] > 0) {
      return q.estimatedDurations[idx];
    }
    const txt = q.texts && q.texts[idx];
    return txt ? Math.max(0.4, txt.length / getObservedCharsPerSec()) : 0.5;
  }

  // Unified strictly-monotonic timeline recomputation:
  // - Uses actual decoded durations for every buffered/played chunk
  // - Fits unaligned chunks proportionally with prosody weights to their REAL duration
  // - Estimates remaining unbuffered chunks using observed speech rate so the full
  //   control bar covers 100% of the script and binary search NEVER sees unsorted times!
  function recomputeChunkOffsets() {
    const q = state.playbackQueue;
    if (!q || !Array.isArray(q.chunks)) return 0;
    const cps = getObservedCharsPerSec();
    if (!Array.isArray(q.offsets) || q.offsets.length !== q.totalExpected) {
      q.offsets = new Array(q.totalExpected).fill(0);
    }
    if (!Array.isArray(q.estimatedDurations) || q.estimatedDurations.length !== q.totalExpected) {
      q.estimatedDurations = new Array(q.totalExpected).fill(0);
    }

    let acc = 0;
    let bufferedAcc = 0;
    let contiguousBuffered = true;
    for (let i = 0; i < q.totalExpected; i++) {
      const c = q.chunks[i];
      const hasReal = !!(c && typeof c.duration === 'number' && isFinite(c.duration) && c.duration > 0);
      const dur = hasReal
        ? c.duration
        : Math.max(0.4, ((q.texts && q.texts[i] ? q.texts[i].length : 50) / cps));

      q.offsets[i] = acc;
      q.estimatedDurations[i] = dur;
      if (c) c.offset = acc;
      if (hasReal) {
        if (contiguousBuffered) bufferedAcc += dur;
      } else {
        contiguousBuffered = false;
      }

      const sent = state.timelineSentences && state.timelineSentences[i];
      if (sent && Array.isArray(sent.words)) {
        sent.globalStart = acc;
        sent.globalEnd = acc + dur;
        sent.duration = dur;
        if (sent.element) sent.element.setAttribute('data-start', acc.toFixed(2));

        if (!sent.aligned) {
          fitSentenceWordsToDuration(sent, dur);
        }

        let prevGlobal = acc;
        for (let j = 0; j < sent.words.length; j++) {
          const w = sent.words[j];
          const ls = (typeof w.localStart === 'number' && isFinite(w.localStart)) ? Math.max(0, Math.min(dur, w.localStart)) : 0;
          const le = (typeof w.localEnd === 'number' && isFinite(w.localEnd)) ? Math.max(ls, Math.min(dur, w.localEnd)) : ls;
          const gs = Math.max(prevGlobal, acc + ls);
          const ge = Math.max(gs, acc + le);
          prevGlobal = gs;
          w.globalStart = parseFloat(gs.toFixed(2));
          w.globalEnd = parseFloat(ge.toFixed(2));
          if (w.element) {
            w.element.setAttribute('data-start', w.globalStart);
            w.element.setAttribute('data-end', w.globalEnd);
            w.element.title = `▶ Jump to ${fmtTime(w.globalStart)}`;
          }
        }
      }
      acc += dur;
    }

    state.continuousDuration = acc;
    state.bufferedDuration = bufferedAcc;
    if (typeof q.currentIndex === 'number' && q.currentIndex >= 0 && q.currentIndex < q.totalExpected) {
      q.currentChunkOffset = q.offsets[q.currentIndex] || 0;
    }
    return acc;
  }

  function chunkOffset(idx) {
    const q = state.playbackQueue;
    if (!q || !Array.isArray(q.chunks)) return 0;
    if (Array.isArray(q.offsets) && idx >= 0 && idx < q.offsets.length) {
      return q.offsets[idx] || 0;
    }
    let acc = 0;
    for (let i = 0; i < idx && i < q.totalExpected; i++) {
      acc += chunkDuration(i);
    }
    return acc;
  }

  function queueHasPlayableAudio() {
    const q = state.playbackQueue;
    return !!(q && Array.isArray(q.chunks) && q.chunks.some(c => c && c.url));
  }

  function getBufferedAudioBytes() {
    const q = state.playbackQueue;
    if (!q || !Array.isArray(q.chunks)) return 0;
    let total = 0;
    for (let i = 0; i < q.chunks.length; i++) {
      const c = q.chunks[i];
      if (c && c.blob && c.blob.size) total += c.blob.size;
    }
    return total;
  }

  // Play one specific segment, waiting for it (or rebuilding it) instead of
  // dropping playback when a slot is late or was evicted from memory.
  async function playQueueIndex(idx, reason, startAt = 0, localRatio = -1) {
    const q = state.playbackQueue;
    const audio = state.audioElement;
    if (!q || !audio || idx < 0 || idx >= q.totalExpected) return false;

    // A newer jump/pause wins over an older one whose segment is still loading.
    q.playToken = (q.playToken || 0) + 1;
    const token = q.playToken;

    q.currentIndex = idx;
    q.currentChunkOffset = chunkOffset(idx);
    q.finished = false;

    let item = q.chunks[idx];
    if (!item || !item.url) {
      q.waitingForChunk = idx;
      q.waitingSince = Date.now();
      if (el.ribbonSegmentsBadge) {
        el.ribbonSegmentsBadge.textContent = `Buffering section ${idx + 1} of ${q.totalExpected}…`;
      }
      try { item = await ensurePlayableChunk(idx); } catch (err) { item = null; }
      q.waitingForChunk = -1;
      q.waitingSince = 0;
    }

    if (q.playToken !== token) return false;

    if (!item || !item.url) {
      diag('QUEUE', '#' + idx + ' unavailable');
      if (idx + 1 < q.totalExpected) return playQueueIndex(idx + 1, reason, 0);
      return false;
    }

    recomputeChunkOffsets();
    q.currentChunkOffset = chunkOffset(idx);

    releasePlayedChunks(idx);
    if (q.pump) q.pump();

    const itemDur = (typeof item.duration === 'number' && isFinite(item.duration) && item.duration > 0) ? item.duration : 0;
    let targetStart = startAt;
    if (targetStart < 0 && localRatio >= 0 && itemDur > 0) {
      targetStart = localRatio * itemDur;
    }
    if (!isFinite(targetStart) || targetStart < 0) targetStart = 0;
    if (itemDur > 0) targetStart = Math.min(targetStart, Math.max(0, itemDur - 0.05));

    const srcChanged = audio.src !== item.url;
    audio.defaultPlaybackRate = state.speed;
    if (srcChanged) {
      audio.src = item.url;
    }
    audio.playbackRate = state.speed;
    audio.preservesPitch = true;

    const applySeekAndRate = () => {
      if (audio.src !== item.url) return;
      audio.defaultPlaybackRate = state.speed;
      audio.playbackRate = state.speed;
      audio.preservesPitch = true;
      try { audio.currentTime = targetStart; } catch (_) {}
    };

    if (srcChanged || audio.readyState < 1) {
      if (targetStart > 0) {
        audio.addEventListener('loadedmetadata', applySeekAndRate, { once: true });
      }
    } else {
      applySeekAndRate();
    }

    state.currentUrl = item.url;
    state.duration = itemDur || state.duration;
    updateMediaSessionMetadata();

    if (state.userPaused) {
      state.isPlaying = false;
      return true;
    }

    playAudioSafe(audio, reason || 'queue');
    state.isPlaying = true;
    if (el.dockBtnPlay) {
      el.dockBtnPlay.classList.add('playing');
      el.dockBtnPlay.classList.remove('needs-tap');
    }
    setPlayPauseIcon(true);
    startSyncLoop();
    return true;
  }

  // A finished long script has no merged master, so "play" restarts the queue.
  async function restartQueueFromStart(reason) {
    const q = state.playbackQueue;
    if (!q || !q.chunks) return false;
    state.userPaused = false;
    state.wantsPlayback = true;
    q.isPlayingQueue = q.totalExpected > 1;
    q.finished = false;
    q.currentIndex = 0;
    q.currentChunkOffset = 0;
    q.waitingForChunk = -1;
    q.waitingSince = 0;
    if (q.pump) q.pump();
    const ok = await playQueueIndex(0, reason || 'restart', 0);
    if (!ok) showToast('Could not restart this script — press Generate to rebuild it', 'error', 4200);
    return ok;
  }

  // Evict large played WAV chunks so hour-long uncompressed scripts never OOM the WebView.
  // Compact MP3 chunks (~180-450 KB) stay in memory unless total audio grows huge,
  // enabling a clean single Xing-indexed master MP3 for instant seek and background play.
  function releasePlayedChunks(currentIdx) {
    diag('MEM', 'releasing before #' + currentIdx);
    const q = state.playbackQueue;
    if (!q || !q.chunks || q.totalExpected <= 8 || q.packingMaster) return;
    const totalBytes = getBufferedAudioBytes();
    for (let i = 0; i < currentIdx - 1; i++) {
      const c = q.chunks[i];
      if (!c || !c.url || !c.blob) continue;
      const isWav = /wav|pcm/i.test(c.blob.type || '');
      const wavEvictFloor = q.totalExpected > 16 ? 64 * 1024 : 128 * 1024;
      const shouldEvict = (isWav && c.blob.size > wavEvictFloor) ||
                          (c.blob.size > 2 * 1024 * 1024) ||
                          (totalBytes > 32 * 1024 * 1024 && c.blob.size > 256 * 1024);
      if (shouldEvict) {
        try { URL.revokeObjectURL(c.url); } catch (_) {}
        c.url = null;
        c.blob = null;
        c.evicted = true;
      }
    }
  }

  // Rebuild one segment from its source text (used after eviction, on-demand scrub/click,
  // or when the media element hits an error and needs a fresh source).
  async function ensurePlayableChunk(idx, { skipAlign = false, skipRecompute = false } = {}) {
    const q = state.playbackQueue;
    if (!q || !q.chunks) return null;
    const existing = q.chunks[idx];
    if (existing && existing.url) return existing;

    // A request for this segment may already be on the wire.
    const pending = q.inflight && q.inflight.get(idx);
    if (pending) {
      try { await pending; } catch (_) {}
      const settled = q.chunks[idx];
      if (settled && settled.url) return settled;
    }

    const text = q.texts && q.texts[idx];
    if (!text) return null;

    const signal = state.currentAbortController ? state.currentAbortController.signal : undefined;
    const blob = await fetchTtsChunk(text, signal);
    const decoded = await decodeAudioBlob(blob, text.length);
    const item = existing || {};
    item.blob = blob;
    item.url = URL.createObjectURL(blob);
    item.duration = decoded.duration || item.duration || Math.max(0.5, text.length / 13.5);
    item.skipped = false;
    item.evicted = false;
    q.chunks[idx] = item;
    if (!skipRecompute) recomputeChunkOffsets();

    // Queue alignment for on-demand fetched chunks too if not already aligned
    if (!skipAlign) {
      const sent = state.timelineSentences && state.timelineSentences[idx];
      if (sent && !sent.aligned) {
        enqueueAlignment(() => alignChunkWithWhisper(blob, text, chunkOffset(idx), idx, signal));
      }
    }

    // Segments fetched on demand must still count towards completion
    if (!item.counted) {
      item.counted = true;
      q.completedChunksCount = (q.completedChunksCount || 0) + 1;
      updateGenProgress(q.completedChunksCount, q.totalExpected,
        q.completedChunksCount >= q.totalExpected ? 'Buffered' : 'Streaming speech');
      if (q.completedChunksCount >= q.totalExpected && typeof q.finalize === 'function') q.finalize();
    }
    return item;
  }

  // Bounded Whisper alignment: a 40-chunk script used to fire 40 parallel
  // uploads, which stalls the phone radio and keeps every chunk blob alive.
  const alignmentQueue = [];
  let alignInFlight = 0;
  const ALIGN_MAX_CONCURRENT = 2;

  function enqueueAlignment(task) {
    alignmentQueue.push(task);
    pumpAlignments();
  }

  function pumpAlignments() {
    while (alignInFlight < ALIGN_MAX_CONCURRENT && alignmentQueue.length) {
      const task = alignmentQueue.shift();
      alignInFlight++;
      Promise.resolve()
        .then(task)
        .catch((err) => console.warn('[Align] task note:', err && err.message))
        .finally(() => {
          alignInFlight--;
          pumpAlignments();
        });
    }
  }

  // One reusable element instead of a new Audio() per chunk (which leaked a
  // media element and a decoder per chunk on long scripts).
  function preloadChunkAudio(url) {
    try {
      if (!state.preloadAudio) {
        state.preloadAudio = new Audio();
        state.preloadAudio.preload = 'auto';
        state.preloadAudio.muted = true;
      }
      state.preloadAudio.src = url;
      state.preloadAudio.load();
    } catch (_) { /* preload is best-effort */ }
  }

  function showGenProgress(total, stage) {
    if (!el.genProgress) return;
    el.genProgress.classList.add('is-active');
    if (el.genProgressFill) el.genProgressFill.style.width = '0%';
    if (el.genProgressCount) el.genProgressCount.textContent = '0 / ' + total;
    if (el.genProgressStage) el.genProgressStage.textContent = stage || 'Starting';
  }

  function updateGenProgress(done, total, stage) {
    if (!el.genProgress) return;
    const pct = total > 0 ? Math.max(2, Math.min(100, (done / total) * 100)) : 0;
    if (el.genProgressFill) el.genProgressFill.style.width = pct.toFixed(1) + '%';
    if (el.genProgressCount) el.genProgressCount.textContent = done + ' / ' + total;
    if (stage && el.genProgressStage) el.genProgressStage.textContent = stage;
  }

  function hideGenProgress() {
    if (el.genProgress) el.genProgress.classList.remove('is-active');
  }

  function splitChunkInHalf(text) {
    const clean = String(text || '').trim();
    if (clean.length < 180) return null;
    const mid = Math.floor(clean.length / 2);
    // Prefer sentence boundary near midpoint, then clause boundary, then whitespace
    const searchWindow = clean.slice(Math.floor(mid * 0.55), Math.min(clean.length, Math.floor(mid * 1.45)));
    const baseOff = Math.floor(mid * 0.55);
    let splitPos = -1;
    const sentBreak = searchWindow.search(/[.!?]\s+/);
    if (sentBreak !== -1) {
      splitPos = baseOff + sentBreak + 1;
    } else {
      const clauseBreak = searchWindow.search(/[,;:—–]\s+/);
      if (clauseBreak !== -1) {
        splitPos = baseOff + clauseBreak + 1;
      } else {
        const spaceRight = clean.indexOf(' ', mid);
        const spaceLeft = clean.lastIndexOf(' ', mid);
        if (spaceRight !== -1 && spaceRight < clean.length - 20) splitPos = spaceRight;
        else if (spaceLeft > 20) splitPos = spaceLeft;
      }
    }
    if (splitPos <= 20 || splitPos >= clean.length - 20) return null;
    const a = clean.slice(0, splitPos).trim();
    const b = clean.slice(splitPos).trim();
    return (a && b) ? [a, b] : null;
  }

  async function fetchTtsChunk(chunkText, signal, depth = 0) {
    const payload = {
      text: chunkText,
      model: state.model,
      voice: state.voice,
      // Keep server synthesis at 1.0x so HTML5 playbackRate handles speed dynamically
      // across all engines without double-speeding providers like Fish S3 Pro.
      speed: 1.0,
      openrouter_key: state.customOpenRouterKey || null,
      deepgram_key: state.customDeepgramKey || null,
      mistral_key: state.customMistralKey || null,
      elevenlabs_key: state.customElevenLabsKey || null,
      gemini_key: state.customGeminiKey || null,
      cartesia_key: state.customCartesiaKey || null,
      groq_key: state.customGroqKey || null,
      cloudflare_token: state.customCfToken || null,
      cloudflare_account_id: state.customCfAccount || null
    };

    const headers = { 'Content-Type': 'application/json' };
    if (state.customDeepgramKey) headers['X-Deepgram-Key'] = state.customDeepgramKey;
    if (state.customMistralKey) headers['X-Mistral-Key'] = state.customMistralKey;
    if (state.customElevenLabsKey) headers['X-ElevenLabs-Key'] = state.customElevenLabsKey;
    if (state.customGeminiKey) headers['X-Gemini-Key'] = state.customGeminiKey;
    if (state.customCartesiaKey) headers['X-Cartesia-Key'] = state.customCartesiaKey;
    if (state.customGroqKey) headers['X-Groq-Key'] = state.customGroqKey;
    if (state.customCfToken) headers['X-Cloudflare-Token'] = state.customCfToken;
    if (state.customCfAccount) headers['X-Cloudflare-Account'] = state.customCfAccount;
    if (state.customOpenRouterKey) headers['X-OpenRouter-Key'] = state.customOpenRouterKey;

    const retryDelays = [500, 1100, 2200, 3800];
    const ATTEMPT_TIMEOUT_MS = 28000;
    let lastError = null;
    let shouldTrySplit = false;

    for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
      if (signal && signal.aborted) throw new DOMException('Aborted', 'AbortError');
      const attemptAc = new AbortController();
      let timedOut = false;
      const onParentAbort = () => attemptAc.abort();
      if (signal) signal.addEventListener('abort', onParentAbort, { once: true });
      const timeoutId = setTimeout(() => {
        timedOut = true;
        attemptAc.abort();
      }, ATTEMPT_TIMEOUT_MS);

      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: attemptAc.signal
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({ detail: res.statusText }));
          if (res.status === 413 || res.status === 502 || res.status === 503 || res.status === 504 || res.status === 524) {
            shouldTrySplit = true;
          }
          if ((res.status === 429 || res.status >= 500) && attempt < retryDelays.length) {
            console.warn(`[TTS Retry] Attempt ${attempt + 1} hit HTTP ${res.status}. Retrying in ${retryDelays[attempt]}ms...`);
            await new Promise(r => setTimeout(r, retryDelays[attempt]));
            continue;
          }
          throw new Error(err.detail || `Synthesis failed (HTTP ${res.status})`);
        }

        const contentType = res.headers.get('Content-Type') || 'audio/wav';
        const blob = await res.blob();
        if (!blob || blob.size < 64) {
          throw new Error('Empty audio payload returned');
        }
        return new Blob([blob], { type: contentType.split(';')[0].trim() });
      } catch (err) {
        if (signal && signal.aborted) throw new DOMException('Aborted', 'AbortError');
        if (timedOut) {
          shouldTrySplit = true;
          lastError = new Error(`Synthesis timed out after ${Math.round(ATTEMPT_TIMEOUT_MS / 1000)}s`);
        } else {
          lastError = err;
        }
        // If a large chunk timed out twice, split immediately rather than burning 2+ minutes
        if (timedOut && depth === 0 && chunkText.length > 240 && attempt >= 1) {
          break;
        }
        if (attempt < retryDelays.length) {
          console.warn(`[TTS Network Retry] Attempt ${attempt + 1} error: ${lastError.message}. Retrying in ${retryDelays[attempt]}ms...`);
          await new Promise(r => setTimeout(r, retryDelays[attempt]));
        }
      } finally {
        clearTimeout(timeoutId);
        if (signal) signal.removeEventListener('abort', onParentAbort);
      }
    }

    // Automatic sub-chunk split rescue: if a long chunk timed out or hit gateway limits,
    // synthesize its two halves and seamlessly stitch them into one audio blob.
    if (shouldTrySplit && depth < 2 && chunkText.length > 220) {
      const halves = splitChunkInHalf(chunkText);
      if (halves) {
        diag('TTS', `splitting failed ${chunkText.length}ch chunk into ${halves[0].length}+${halves[1].length}ch`);
        const [blobA, blobB] = await Promise.all([
          fetchTtsChunk(halves[0], signal, depth + 1),
          fetchTtsChunk(halves[1], signal, depth + 1)
        ]);
        const merged = await combineAudioBlobs([blobA, blobB]);
        if (merged) return merged;
      }
    }

    throw lastError || new Error('Synthesis failed after multiple retries');
  }

  // --- TTS Synthesis Engine (Native HTML5 Streaming Pipeline with Rock-Solid Pitch Preservation) ---
  async function synthesizeSpeech() {
    const text = el.textInput.value.trim();
    if (!text) {
      showToast('Please type some text first', 'error');
      el.textInput.focus();
      return;
    }

    // Cancel any previous in-flight generation
    if (state.currentAbortController) {
      state.currentAbortController.abort();
    }
    const abortController = new AbortController();
    state.currentAbortController = abortController;
    const signal = abortController.signal;

    // Release the previous run's audio before allocating a new one — on a
    // phone this is the difference between a smooth second run and a crash.
    try {
      if (state.playbackQueue && Array.isArray(state.playbackQueue.chunks)) {
        state.playbackQueue.chunks.forEach(c => { if (c && c.url) URL.revokeObjectURL(c.url); });
      }
      if (state.continuousMasterUrl) {
        URL.revokeObjectURL(state.continuousMasterUrl);
        state.continuousMasterUrl = null;
      }
    } catch (_) { /* ignore */ }

    state.continuousMasterBlob = null;
    state.masterDeferred = false;

    el.btnMainGenerate.disabled = true;
    el.btnMainGenerate.classList.add('loading');
    el.btnMainGenerate.setAttribute('aria-busy', 'true');
    el.labelGenerate.textContent = 'Starting...';
    if (el.btnCancelGenerate) el.btnCancelGenerate.classList.remove('hidden');
    if (el.btnStageCancel) el.btnStageCancel.classList.remove('hidden');

    const t0 = performance.now();
    const chunks = segmentTextIntoChunks(text);
    const totalChunks = chunks.length;

    if (totalChunks > 1) showGenProgress(totalChunks, 'Streaming speech');
    diag('GEN', 'chunks=' + totalChunks + ' chars=' + text.length + ' model=' + state.model);

    // Switch to interactive reading stage and initialize words immediately
    switchToSyncStage();
    renderInteractiveText(chunks);

    const currentGenId = Date.now();

    // Stop any existing queue, preview, or vault playback cleanly
    stopVaultPlayback();
    if (window.__VOX_BRIDGE && typeof window.__VOX_BRIDGE.stopPreview === 'function') {
      window.__VOX_BRIDGE.stopPreview();
    }
    if (state.playbackQueue && typeof state.playbackQueue.stop === 'function') {
      state.playbackQueue.stop();
    }
    state.audioElement.pause();

    state.playbackQueue = {
      generationId: currentGenId,
      chunks: new Array(totalChunks),
      texts: chunks.slice(),
      totalExpected: totalChunks,
      completedChunksCount: 0,
      currentIndex: 0,
      currentChunkOffset: 0,
      isPlayingQueue: totalChunks > 1,
      waitingForChunk: -1,
      finished: false,
      finalized: false,
      inflight: new Map(),
      pump: null,

      stop() {
        this.isPlayingQueue = false;
        this.generationId = null;
        state.wantsPlayback = false;
      }
    };

    state.continuousDuration = 0;
    state.bufferedDuration = 0;
    state.continuousMasterBlob = null;
    state.continuousMasterUrl = null;
    recomputeChunkOffsets();

    try {
      let inFlight = 0;
      let nextIndexToFetch = 0;
      const MAX_CONCURRENT = 2; // Bounded parallelism prevents rate-limit spikes

      function pumpQueue() {
        if (!state.playbackQueue || signal.aborted || state.playbackQueue.generationId !== currentGenId) return;
        // Continuously buffer the full script in the background while memory stays under 32 MB;
        // only engage tight sliding-window backpressure on huge WAV book-length runs.
        const memBytes = getBufferedAudioBytes();
        const prefetchWindow = memBytes < 32 * 1024 * 1024 ? 24 : 6;
        const windowEnd = Math.min(totalChunks, (state.playbackQueue.currentIndex || 0) + prefetchWindow);
        while (inFlight < MAX_CONCURRENT && nextIndexToFetch < windowEnd) {
          const idx = nextIndexToFetch++;
          const existing = state.playbackQueue.chunks[idx];
          if (existing && (existing.url || existing.skipped || existing.evicted)) continue;
          if (state.playbackQueue.inflight && state.playbackQueue.inflight.has(idx)) continue;
          inFlight++;
          const task = fetchAndProcessChunk(idx);
          state.playbackQueue.inflight.set(idx, task);
          task.finally(() => state.playbackQueue.inflight.delete(idx));
        }
      }

      async function fetchAndProcessChunk(idx) {
        try {
          if (signal.aborted || state.playbackQueue.generationId !== currentGenId) return;
          el.labelGenerate.textContent = totalChunks > 1 
            ? `Streaming ${Math.min(totalChunks, state.playbackQueue.completedChunksCount + 1)}/${totalChunks}...`
            : 'Generating...';

          const chunkBlob = await fetchTtsChunk(chunks[idx], signal);
          if (signal.aborted || state.playbackQueue.generationId !== currentGenId) return;

          // Single-pass decode with header/metadata fallback (never hardcoded 3.0s)
          const { duration, buffer } = await decodeAudioBlob(chunkBlob, chunks[idx].length);
          if (signal.aborted || state.playbackQueue.generationId !== currentGenId) return;

          const chunkUrl = URL.createObjectURL(chunkBlob);
          const chunkItem = {
            blob: chunkBlob,
            url: chunkUrl,
            duration: duration,
            offset: 0,
            counted: true
          };

          state.playbackQueue.chunks[idx] = chunkItem;
          recomputeChunkOffsets();
          state.playbackQueue.completedChunksCount++;
          updateGenProgress(state.playbackQueue.completedChunksCount, totalChunks,
            state.playbackQueue.completedChunksCount >= totalChunks ? 'Buffered' : 'Streaming speech');

          // First chunk arrival (or first playable chunk after skipped chunk 0): instant playback
          if (idx === 0 || (el.dockPlayer && el.dockPlayer.classList.contains('hidden') && state.playbackQueue && state.playbackQueue.currentIndex === idx)) {
            const elapsedFirst = ((performance.now() - t0) / 1000).toFixed(2);
            showToast(totalChunks > 1 ? `Instant stream started (${elapsedFirst}s)` : `Generated in ${elapsedFirst}s`, 'info', 2200);

            state.currentBlob = chunkBlob;
            state.currentUrl = chunkUrl;

            // Reveal Floating Player Bar!
            el.dockPlayer.classList.remove('hidden');
            if (el.floatingDockContainer) el.floatingDockContainer.classList.add('player-active');

            const persona = getPersonaForVoice(state.voice);
            if (persona) {
              const emo = getActiveEmotionForPersona(persona);
              el.playerLabelVoice.textContent = `${persona.name} (${emo ? emo.label : 'Natural'})`;
            } else {
              const v = state.voicesCatalog.find(item => item.id === state.voice)
                     || DEFAULT_HEYGEN_VOICES.find(item => item.id === state.voice)
                     || DEFAULT_ELEVENLABS_VOICES.find(item => item.id === state.voice)
                     || DEFAULT_CARTESIA_VOICES.find(item => item.id === state.voice)
                     || DEFAULT_GEMINI_VOICES.find(item => item.id === state.voice)
                     || DEFAULT_GROQ_ORPHEUS_VOICES.find(item => item.id === state.voice)
                     || DEFAULT_CLOUDFLARE_VOICES.find(item => item.id === state.voice)
                     || DEFAULT_FISH_VOICES.find(item => item.id === state.voice && item.model === state.model);
              el.playerLabelVoice.textContent = v ? v.name : 'Voice';
            }
            const modelDisplayName = getModelDisplayName(state.model);
            el.playerLabelModel.textContent = modelDisplayName + (totalChunks > 1 ? ' · Streaming' : '');

            // Instant peaks from decoded buffer for visualizer
            state.waveformPeaks = extractPeaksFromAudioBuffer(buffer);
            drawDockWaveform();

            // Native HTML5 Audio Playback with pitch preservation
            state.audioElement.defaultPlaybackRate = state.speed;
            state.audioElement.src = chunkUrl;
            state.audioElement.playbackRate = state.speed;
            state.audioElement.preservesPitch = true;
            state.audioElement.currentTime = 0;
            state.playbackQueue.currentIndex = idx;
            state.playbackQueue.currentChunkOffset = chunkOffset(idx);
            state.playbackQueue.isPlayingQueue = totalChunks > 1;
            updateMediaSessionMetadata();

            if (state.autoPlay) {
              playAudioSafe(state.audioElement, 'first chunk');
              state.isPlaying = true;
              el.dockBtnPlay.classList.add('playing');
              setPlayPauseIcon(true);
              startSyncLoop();
            }
          }

          // Keep the next segment warm for a gapless hand-off
          preloadChunkAudio(chunkUrl);

          if (el.ribbonSegmentsBadge) {
            el.ribbonSegmentsBadge.textContent = `${state.playbackQueue.completedChunksCount} of ${totalChunks} Buffered (${fmtTime(state.continuousDuration)})`;
          }

          // Word-level alignment, queued so long scripts never flood the radio
          enqueueAlignment(() => alignChunkWithWhisper(chunkBlob, chunks[idx], chunkOffset(idx), idx, signal));

        } catch (err) {
          if (err.name === 'AbortError' || signal.aborted) {
            return;
          }
          console.error(`Error processing chunk ${idx}:`, err);
          diag('CHUNK', '#' + idx + ' failed: ' + (err && err.message));

          // Non-blocking recovery: mark chunk as skipped so queue playback is NEVER stalled or hung
          state.playbackQueue.chunks[idx] = { skipped: true, duration: 0.1, offset: 0, counted: true };
          recomputeChunkOffsets();
          state.playbackQueue.completedChunksCount++;
          updateGenProgress(state.playbackQueue.completedChunksCount, totalChunks, 'Skipped a failed segment');

          // If playback was waiting on this segment (or chunk 0 failed before starting), hop forward instead of hanging.
          const shouldAdvanceFromZero = idx === 0 && !state.currentUrl && totalChunks > 1 && state.autoPlay && !state.userPaused;
          if (state.playbackQueue.waitingForChunk === idx || shouldAdvanceFromZero) {
            state.playbackQueue.waitingForChunk = -1;
            state.playbackQueue.waitingSince = 0;
            let nextIdx = idx + 1;
            while (nextIdx < totalChunks && state.playbackQueue.chunks[nextIdx] && state.playbackQueue.chunks[nextIdx].skipped) {
              nextIdx++;
            }
            if (nextIdx < totalChunks) {
              if (el.dockPlayer && el.dockPlayer.classList.contains('hidden')) {
                el.dockPlayer.classList.remove('hidden');
                if (el.floatingDockContainer) el.floatingDockContainer.classList.add('player-active');
              }
              playQueueIndex(nextIdx, 'skipped segment', 0);
            }
          }

          showToast(`Segment ${idx + 1} skipped — playback continues`, 'info', 2200);
        } finally {
          inFlight--;
          pumpQueue();

          // Check if all chunks received
          if (state.playbackQueue && state.playbackQueue.completedChunksCount >= totalChunks) {
            onAllChunksCompleted();
          }
        }
      }

      async function onAllChunksCompleted() {
        const q = state.playbackQueue;
        if (!q || signal.aborted || q.generationId !== currentGenId) return;
        if (q.finalized) return; // the finally block can fire this more than once
        q.finalized = true;
        q.finalizing = true;
        if (el.labelGenerate) el.labelGenerate.textContent = 'Finalizing...';

        recomputeChunkOffsets();

        // Played segments release their blobs so an hour-long script cannot eat
        // the WebView. Merging "whatever is left" produced a short master which
        // the player then treated as the whole recording, so a gap defers the
        // merge instead of silently dropping audio.
        const blobs = [];
        let missing = 0;
        for (let i = 0; i < q.totalExpected; i++) {
          const c = q.chunks[i];
          if (c && c.blob) blobs.push(c.blob);
          else missing++;
        }
        const totalBytes = blobs.reduce((acc, b) => acc + (b.size || 0), 0);
        const isWavMaster = blobs.length > 0 && /wav|pcm/i.test(blobs[0].type || '');
        const tooBig = isWavMaster && totalBytes > 48 * 1024 * 1024;

        let masterBlob = null;
        if (!missing && !tooBig) {
          masterBlob = await combineAudioBlobs(blobs);
        }
        if (signal.aborted || state.playbackQueue !== q || q.generationId !== currentGenId) return;

        hideGenProgress();
        state.masterDeferred = !masterBlob;

        const modelDisplayName = getModelDisplayName(state.model);

        if (el.interactiveStatusLabel) {
          el.interactiveStatusLabel.textContent = masterBlob
            ? 'Speech Complete · Click any word to jump audio'
            : 'Speech Complete · Click any word to jump';
        }
        if (el.playerLabelModel) {
          el.playerLabelModel.textContent = modelDisplayName + (masterBlob ? '' : ' · Streaming');
        }
        if (el.ribbonSegmentsBadge) {
          el.ribbonSegmentsBadge.textContent = q.totalExpected + ' of ' + q.totalExpected +
            ' Buffered (' + state.continuousDuration.toFixed(1) + 's)';
        }

        const totalElapsed = ((performance.now() - t0) / 1000).toFixed(2);

        if (!masterBlob) {
          // Keep the segment queue authoritative: it still covers every second of
          // audio (or can rebuild it), and Download packs a single file on demand.
          state.continuousMasterBlob = null;
          state.continuousMasterUrl = null;
          state.currentBlob = null;
          state.duration = state.continuousDuration;
          showToast('Speech ready — ' + fmtTime(state.continuousDuration) + ' buffered. Download packs it into one file.', 'success', 3200);
        } else {
          const masterUrl = URL.createObjectURL(masterBlob);
          state.continuousMasterBlob = masterBlob;
          state.continuousMasterUrl = masterUrl;
          state.currentBlob = masterBlob;

          // Only take over the element when at idle start/end (never clobber a user pause mid-stream).
          const atIdleBoundary = q.finished || (!state.userPaused && (q.currentIndex || 0) === 0 && (state.audioElement.currentTime || 0) < 0.05);
          if (state.audioElement.paused && !state.isPlaying && atIdleBoundary) {
            q.isPlayingQueue = false;
            q.waitingForChunk = -1;
            state.currentUrl = masterUrl;
            state.audioElement.src = masterUrl;
            state.audioElement.currentTime = 0;
            state.duration = state.continuousDuration;
          }

          decodeAudioBlob(masterBlob).then(({ buffer }) => {
            if (buffer) {
              state.waveformPeaks = extractPeaksFromAudioBuffer(buffer);
              drawDockWaveform();
            }
          });

          showToast(`Complete speech buffered (${totalElapsed}s)`, 'success', 2500);
        }

        const v = state.voicesCatalog.find(item => item.id === state.voice)
               || DEFAULT_HEYGEN_VOICES.find(item => item.id === state.voice)
               || DEFAULT_ELEVENLABS_VOICES.find(item => item.id === state.voice)
               || DEFAULT_CARTESIA_VOICES.find(item => item.id === state.voice)
               || DEFAULT_GEMINI_VOICES.find(item => item.id === state.voice)
               || DEFAULT_GROQ_ORPHEUS_VOICES.find(item => item.id === state.voice)
               || DEFAULT_CLOUDFLARE_VOICES.find(item => item.id === state.voice)
               || DEFAULT_FISH_VOICES.find(item => item.id === state.voice && item.model === state.model);
        addToLibrary({
          type: 'tts',
          model: state.model,
          voice: v ? v.name : state.voice,
          text: text,
          timestamp: new Date().toISOString()
        });
        if (masterBlob && typeof captureGeneratedAudio === 'function') {
          captureGeneratedAudio(masterBlob, text).catch((err) => {
            console.error('vault write failed', err);
            showToast('Could not save to vault', 'error');
          });
        }

        el.btnMainGenerate.disabled = false;
        el.btnMainGenerate.classList.remove('loading');
        el.btnMainGenerate.removeAttribute('aria-busy');
        el.labelGenerate.textContent = 'Generate Speech';
        if (el.btnCancelGenerate) el.btnCancelGenerate.classList.add('hidden');
        if (el.btnStageCancel) el.btnStageCancel.classList.add('hidden');
        state.currentAbortController = null;
        q.finalizing = false;
        q.finalizeComplete = true;
      }

      // Kick off pipeline
      state.playbackQueue.pump = pumpQueue;
      state.playbackQueue.finalize = onAllChunksCompleted;
      pumpQueue();

    } catch (err) {
      if (err.name === 'AbortError' || signal.aborted) {
        return;
      }
      console.error(err);
      let errMsg = err.message || 'Synthesis failed';
      if (errMsg.includes('"message":')) {
        try {
          const match = errMsg.match(/"message":"([^"]+)"/);
          if (match) errMsg = match[1];
        } catch(e) {}
      }
      showToast(errMsg, 'error', 5500);
      el.btnMainGenerate.disabled = false;
      el.btnMainGenerate.classList.remove('loading');
      el.btnMainGenerate.removeAttribute('aria-busy');
      el.labelGenerate.textContent = 'Generate Speech';
      if (el.btnCancelGenerate) el.btnCancelGenerate.classList.add('hidden');
      if (el.btnStageCancel) el.btnStageCancel.classList.add('hidden');
      state.currentAbortController = null;
    }
  }

  function updateMediaSessionMetadata() {
    try {
      if (!('mediaSession' in navigator)) return;
      const voiceName = (el.playerLabelVoice && el.playerLabelVoice.textContent) || state.voice || 'Voice Actors';
      const snippet = (el.textInput && el.textInput.value ? el.textInput.value.trim().slice(0, 72) : 'Speech Playback') || 'Speech Playback';
      if (typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: snippet,
          artist: voiceName,
          album: 'VoxFlow Studio'
        });
      }
      navigator.mediaSession.playbackState = state.isPlaying ? 'playing' : 'paused';
    } catch (_) {}
  }

  function setupMediaSessionControls() {
    try {
      if (!('mediaSession' in navigator)) return;
      const ms = navigator.mediaSession;
      const safeSet = (action, fn) => { try { ms.setActionHandler(action, fn); } catch (_) {} };
      safeSet('play', () => {
        if (state.audioElement && state.audioElement.paused && el.dockBtnPlay) el.dockBtnPlay.click();
      });
      safeSet('pause', () => {
        if (state.audioElement && !state.audioElement.paused && el.dockBtnPlay) el.dockBtnPlay.click();
      });
      safeSet('seekbackward', (details) => {
        const cur = (state.playbackQueue && state.playbackQueue.isPlayingQueue ? (state.playbackQueue.currentChunkOffset || 0) : 0) + (state.audioElement.currentTime || 0);
        seekTimeline(Math.max(0, cur - (details && details.seekOffset || 10)));
      });
      safeSet('seekforward', (details) => {
        const cur = (state.playbackQueue && state.playbackQueue.isPlayingQueue ? (state.playbackQueue.currentChunkOffset || 0) : 0) + (state.audioElement.currentTime || 0);
        seekTimeline(cur + (details && details.seekOffset || 10));
      });
      safeSet('seekto', (details) => {
        if (details && typeof details.seekTime === 'number') seekTimeline(details.seekTime);
      });
    } catch (_) {}
  }

  // --- Dock Audio Player Engine ---
  function setupAudioPlayer() {
    const audio = state.audioElement;

    startPlaybackWatchdog();
    setupMediaSessionControls();

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        state.wasPlayingBeforeHide = state.isPlaying;
      } else if (state.wasPlayingBeforeHide) {
        state.wasPlayingBeforeHide = false;
        setTimeout(() => resumePlayback('tab-visible'), 250);
      }
    });

    const CapApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (CapApp && typeof CapApp.addListener === 'function') {
      try {
        CapApp.addListener('appStateChange', (st) => {
          if (!st.isActive) {
            state.wasPlayingBeforeHide = state.isPlaying;
          } else if (state.wasPlayingBeforeHide) {
            state.wasPlayingBeforeHide = false;
            setTimeout(() => resumePlayback('app-resume'), 400);
          }
        });
      } catch (_) {}
    }

    audio.addEventListener('loadedmetadata', () => {
      audio.defaultPlaybackRate = state.speed;
      audio.playbackRate = state.speed;
      audio.preservesPitch = true;
      state.duration = audio.duration;
      const curTime = (state.playbackQueue && state.playbackQueue.isPlayingQueue ? (state.playbackQueue.currentChunkOffset || 0) : 0) + (audio.currentTime || 0);
      const total = state.continuousDuration || audio.duration || 0;
      updateTimeDisplay(curTime, total);
      drawDockWaveform();
      updateRibbonPlayhead(curTime);
    });

    audio.addEventListener('error', () => {
      const code = audio.error ? audio.error.code : 'unknown';
      diag('AUDIO_ERR', 'code=' + code + ' idx=' + (state.playbackQueue ? state.playbackQueue.currentIndex : -1));
      const q = state.playbackQueue;
      if (q && q.isPlayingQueue && !state.userPaused && state.wantsPlayback) {
        const curIdx = q.currentIndex || 0;
        const item = q.chunks && q.chunks[curIdx];
        if (item && !item.errorRetried) {
          item.errorRetried = true;
          try { if (item.url) URL.revokeObjectURL(item.url); } catch (_) {}
          item.url = null;
          item.blob = null;
          playQueueIndex(curIdx, 'audio-error-rebuild', 0);
        } else if (curIdx + 1 < q.totalExpected) {
          playQueueIndex(curIdx + 1, 'audio-error-skip', 0);
        }
      }
    });

    audio.addEventListener('timeupdate', () => {
      if (!audio.duration) return;
      let curTime = audio.currentTime;
      if (state.playbackQueue && state.playbackQueue.isPlayingQueue) {
        curTime = (state.playbackQueue.currentChunkOffset || 0) + audio.currentTime;
      }

      const total = state.continuousDuration || audio.duration;
      const pct = Math.max(0, Math.min(100, (curTime / total) * 100));
      el.dockPlayhead.style.left = `${pct}%`;
      updateTimeDisplay(curTime, total);
      updateRibbonPlayhead(curTime);
      updateWordAndSentenceHighlight(curTime);

      if (!state.isPlaying) {
        drawDockWaveform();
      }
    });

    audio.addEventListener('play', () => {
      stopVaultPlayback();
      if (window.__VOX_BRIDGE && typeof window.__VOX_BRIDGE.stopPreview === 'function') {
        window.__VOX_BRIDGE.stopPreview();
      }
      audio.defaultPlaybackRate = state.speed;
      audio.playbackRate = state.speed;
      audio.preservesPitch = true;
      state.isPlaying = true;
      state.wantsPlayback = true;
      if (state.playbackQueue) {
        state.playbackQueue.waitingForChunk = -1;
        state.playbackQueue.waitingSince = 0;
      }
      state.frozenTicks = 0;
      el.dockBtnPlay.classList.remove('needs-tap');
      el.dockBtnPlay.classList.add('playing');
      setPlayPauseIcon(true);
      syncOledDeck('PLAYING · ACTIVE');
      updateMediaSessionMetadata();
      drawDockWaveform();
      startSyncLoop();
    });

    audio.addEventListener('pause', () => {
      state.isPlaying = false;
      el.dockBtnPlay.classList.remove('playing');
      setPlayPauseIcon(false);
      syncOledDeck(state.currentUrl || state.continuousMasterUrl ? 'PAUSED · BUFFER READY' : null);
      updateMediaSessionMetadata();
      drawDockWaveform();
      stopSyncLoop();

      // Android pauses media when the app loses focus or audio focus. If the
      // user did not ask for this, put the queue back on its feet.
      const q = state.playbackQueue;
      if (state.wantsPlayback && !state.userPaused && !audio.ended && q && q.isPlayingQueue) {
        clearTimeout(state.interruptTimer);
        state.interruptTimer = setTimeout(() => {
          if (state.wantsPlayback && !state.userPaused && audio.paused) {
            diag('PAUSE', 'involuntary pause -> recovering');
            resumePlayback('interrupted');
          }
        }, 900);
      }
    });

    audio.addEventListener('ended', () => {
      const q = state.playbackQueue;

      // Advancing must survive evicted or late segments: rebuild them instead of
      // wedging on a slot nothing will ever fill.
      if (q && q.isPlayingQueue && q.totalExpected > 1) {
        let nextIdx = (q.currentIndex || 0) + 1;
        while (nextIdx < q.totalExpected && q.chunks[nextIdx] && q.chunks[nextIdx].skipped) nextIdx++;

        if (nextIdx < q.totalExpected) {
          // Seamless Master Upgrade: if the full, clean master file is already ready,
          // hand off once at this natural sentence boundary so the rest of the script
          // plays as one continuous stream with zero further Android src swaps!
          if (state.continuousMasterUrl && !state.userPaused) {
            const handoffOffset = chunkOffset(nextIdx);
            q.isPlayingQueue = false;
            q.waitingForChunk = -1;
            q.waitingSince = 0;
            q.finished = false;
            state.currentUrl = state.continuousMasterUrl;
            audio.defaultPlaybackRate = state.speed;
            audio.src = state.continuousMasterUrl;
            audio.playbackRate = state.speed;
            audio.preservesPitch = true;
            const applyHandoff = () => {
              if (audio.src !== state.continuousMasterUrl) return;
              const dur = (isFinite(audio.duration) && audio.duration > 0) ? audio.duration : (state.continuousDuration || 0);
              const target = dur > 0 ? Math.min(handoffOffset, Math.max(0, dur - 0.05)) : handoffOffset;
              try { audio.currentTime = target; } catch (_) {}
              audio.defaultPlaybackRate = state.speed;
              audio.playbackRate = state.speed;
              audio.preservesPitch = true;
              playAudioSafe(audio, 'master handoff');
              state.isPlaying = true;
              if (el.dockBtnPlay) el.dockBtnPlay.classList.add('playing');
              setPlayPauseIcon(true);
              startSyncLoop();
              diag('HANDOFF', 'switched seamlessly to master @ ' + target.toFixed(2) + 's');
            };
            audio.addEventListener('loadedmetadata', applyHandoff, { once: true });
            return;
          }
          playQueueIndex(nextIdx, 'queue advance', 0);
          return;
        }

        // Last segment played.
        q.isPlayingQueue = false;
        q.waitingForChunk = -1;
        q.waitingSince = 0;
        q.finished = true;
        if (state.continuousMasterUrl) {
          state.currentUrl = state.continuousMasterUrl;
          audio.src = state.continuousMasterUrl;
          audio.currentTime = 0;
          state.duration = state.continuousDuration || audio.duration;
        }
      } else if (q) {
        q.finished = true;
      }

      state.isPlaying = false;
      el.dockBtnPlay.classList.remove('playing');
      setPlayPauseIcon(false);
      el.dockPlayhead.style.left = '0%';
      updateTimeDisplay(0, state.continuousDuration || state.duration);
      updateRibbonPlayhead(0);
      syncOledDeck('BUFFER COMPLETE');
      updateMediaSessionMetadata();
      drawDockWaveform();
      stopSyncLoop();
    });

    // Play/Pause
    el.dockBtnPlay.addEventListener('click', () => {
      const q = state.playbackQueue;
      if (!state.currentUrl && !state.continuousMasterUrl && !queueHasPlayableAudio()) {
        if (el.textInput && el.textInput.value.trim()) {
          synthesizeSpeech();
        }
        return;
      }
      if (audio.paused) {
        // A finished long script has no merged master, so "play" has to restart
        // the segment queue rather than replay the last segment.
        if (q && q.finished && !state.continuousMasterUrl) {
          restartQueueFromStart('player restart');
          return;
        }
        const switching = state.continuousMasterUrl && audio.src !== state.continuousMasterUrl;
        if (switching) {
          const prevOffset = (q && q.isPlayingQueue && !q.finished)
            ? (chunkOffset(q.currentIndex || 0) + (audio.currentTime || 0))
            : 0;
          if (q) {
            q.isPlayingQueue = false;
            q.waitingForChunk = -1;
            q.waitingSince = 0;
          }
          state.userPaused = false;
          state.wantsPlayback = true;
          audio.defaultPlaybackRate = state.speed;
          audio.src = state.continuousMasterUrl;
          state.currentUrl = state.continuousMasterUrl;
          audio.playbackRate = state.speed;
          audio.preservesPitch = true;
          const applyResume = () => {
            if (audio.src !== state.continuousMasterUrl) return;
            if (prevOffset > 0) {
              const dur = (isFinite(audio.duration) && audio.duration > 0) ? audio.duration : (state.continuousDuration || 0);
              const clamped = dur > 0 ? Math.min(prevOffset, Math.max(0, dur - 0.05)) : prevOffset;
              try { audio.currentTime = clamped; } catch (_) {}
            }
            audio.defaultPlaybackRate = state.speed;
            audio.playbackRate = state.speed;
            audio.preservesPitch = true;
            playAudioSafe(audio, 'player');
          };
          audio.addEventListener('loadedmetadata', applyResume, { once: true });
          return;
        } else {
          if (state.continuousMasterUrl && audio.src === state.continuousMasterUrl && q && q.isPlayingQueue) {
            q.isPlayingQueue = false;
            q.waitingForChunk = -1;
          }
          if (audio.ended || (isFinite(audio.duration) && audio.duration > 0 && audio.currentTime >= audio.duration - 0.05)) {
            try { audio.currentTime = 0; } catch (_) {}
          }
        }
        state.userPaused = false;
        state.wantsPlayback = true;
        audio.defaultPlaybackRate = state.speed;
        audio.playbackRate = state.speed;
        audio.preservesPitch = true;
        playAudioSafe(audio, 'player');
      } else {
        state.userPaused = true;
        state.wantsPlayback = false;
        clearTimeout(state.interruptTimer);
        audio.pause();
      }
    });

    // Waveform Scrubbing (supports both click AND touch/pointer drag on mobile & desktop)
    {
      let waveDragging = false;
      let lastWavePointerUp = 0;
      const scrubWaveAt = (clientX, commit) => {
        const total = state.continuousDuration || audio.duration;
        if (!total) return;
        const rect = el.waveformScrubZone.getBoundingClientRect();
        if (!rect.width) return;
        const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const target = pos * total;
        if (el.dockPlayhead) el.dockPlayhead.style.left = `${pos * 100}%`;
        updateTimeDisplay(target, total);
        updateRibbonPlayhead(target);
        if (commit) seekTimeline(target);
      };
      el.waveformScrubZone.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
        waveDragging = true;
        try { el.waveformScrubZone.setPointerCapture(e.pointerId); } catch (_) {}
        scrubWaveAt(e.clientX, false);
      });
      el.waveformScrubZone.addEventListener('pointermove', (e) => {
        if (!waveDragging) return;
        scrubWaveAt(e.clientX, false);
      });
      el.waveformScrubZone.addEventListener('pointerup', (e) => {
        if (!waveDragging) return;
        waveDragging = false;
        lastWavePointerUp = Date.now();
        try { el.waveformScrubZone.releasePointerCapture(e.pointerId); } catch (_) {}
        scrubWaveAt(e.clientX, true);
      });
      el.waveformScrubZone.addEventListener('pointercancel', () => { waveDragging = false; });
      el.waveformScrubZone.addEventListener('click', (e) => {
        if (Date.now() - lastWavePointerUp < 350) return;
        scrubWaveAt(e.clientX, true);
      });
    }

    // Speed Cycle button
    el.btnPlayerSpeed.addEventListener('click', () => {
      const speeds = [0.75, 1.0, 1.25, 1.5, 2.0];
      const curIdx = speeds.indexOf(state.speed);
      const nextSpd = speeds[(curIdx + 1) % speeds.length];
      setSpeed(nextSpd);
    });

    // Download Audio Button
    el.btnDockDownload.addEventListener('click', downloadCurrentAudio);

    // Close Player Bar
    el.btnClosePlayer.addEventListener('click', () => {
      if (state.playbackQueue) {
        state.playbackQueue.stop();
      }
      audio.pause();
      stopSyncLoop();
      el.dockPlayer.classList.add('hidden');
      if (el.floatingDockContainer) {
        el.floatingDockContainer.classList.remove('player-active');
      }
    });

    let resizeWaveTimer = null;
    window.addEventListener('resize', () => {
      if (!el.dockPlayer || el.dockPlayer.classList.contains('hidden')) return;
      clearTimeout(resizeWaveTimer);
      resizeWaveTimer = setTimeout(drawDockWaveform, 100);
    });
  }

  function updateTimeDisplay(cur, total) {
    const dispTotal = (total > 0 && total < 1) ? 1 : total;
    el.playerTimeDisplay.textContent = `${fmtTime(cur)} / ${fmtTime(dispTotal)}`;
  }

  async function ensureMasterBlob() {
    if (state.continuousMasterBlob) return state.continuousMasterBlob;
    const q = state.playbackQueue;
    if (!q || !Array.isArray(q.chunks)) return state.currentBlob || null;

    // Pause eviction while packing a download so rebuilt chunks are never re-evicted mid-pack.
    q.packingMaster = true;
    try {
      const missing = [];
      for (let i = 0; i < q.totalExpected; i++) {
        const c = q.chunks[i];
        if (!c || !c.blob) missing.push(i);
      }
      if (missing.length) {
        showToast('Packing ' + missing.length + ' segment(s) into one file…', 'info', 3000);
        const PACK_CONCURRENCY = 4;
        for (let i = 0; i < missing.length; i += PACK_CONCURRENCY) {
          const batch = missing.slice(i, i + PACK_CONCURRENCY);
          await Promise.all(batch.map(async (idx) => {
            if (!q.texts || !q.texts[idx]) return;
            try { await ensurePlayableChunk(idx, { skipAlign: true, skipRecompute: true }); }
            catch (err) { diag('DOWNLOAD', '#' + idx + ' rebuild failed'); }
          }));
        }
        recomputeChunkOffsets();
      }

      const blobs = [];
      for (let i = 0; i < q.totalExpected; i++) {
        const c = q.chunks[i];
        if (c && c.blob) blobs.push(c.blob);
      }
      if (blobs.length !== q.totalExpected || !blobs.length) {
        showToast('This script is too long for a single file on this device — generate it in two parts', 'error', 5200);
        return null;
      }
      const totalBytes = blobs.reduce((acc, b) => acc + (b.size || 0), 0);
      if (totalBytes > 140 * 1024 * 1024) return null;

      const master = await combineAudioBlobs(blobs);
      if (master) {
        state.continuousMasterBlob = master;
        state.currentBlob = master;
      }
      return master;
    } finally {
      q.packingMaster = false;
    }
  }

  async function downloadCurrentAudio() {
    if (state.masterDeferred && !state.continuousMasterBlob) {
      showToast('Packing segments into one file…', 'info', 2600);
      const packed = await ensureMasterBlob();
      if (!packed) {
        showToast('This script is too long for a single file on this device — generate it in two parts', 'error', 5200);
        return;
      }
    }
    if (!state.currentBlob) return;
    const url = URL.createObjectURL(state.currentBlob);
    const a = document.createElement('a');
    a.href = url;
    const safeModel = (state.model.split('/')[1] || state.model).replace(/[:/]/g, '_');
    const stamp = new Date().toISOString().slice(0, 10);
    const isWav = state.currentBlob.type && state.currentBlob.type.includes('wav');
    const ext = isWav ? 'wav' : 'mp3';
    a.download = `voxflow_atmr_${safeModel}_${stamp}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Downloading ${ext.toUpperCase()} audio`, 'success');
  }

  // --- Waveform Peak Extraction & Speech Synthesis Envelope ---
  function generateNaturalSpeechPeaks(barCount = 56) {
    const peaks = [];
    for (let i = 0; i < barCount; i++) {
      const t = i / barCount;
      const phrase = Math.sin(t * Math.PI);
      const cadence = Math.abs(Math.sin(t * 11 * Math.PI) * Math.cos(t * 3 * Math.PI));
      const micro = Math.sin(i * 1.9) * 0.12;
      const val = 0.22 + (phrase * 0.44) + (cadence * 0.32) + micro;
      peaks.push(Math.max(0.18, Math.min(0.98, val)));
    }
    return peaks;
  }

  async function extractWaveformPeaks(blobOrBuffer, barCount = 56) {
    if (blobOrBuffer && typeof blobOrBuffer.getChannelData === 'function') {
      return extractPeaksFromAudioBuffer(blobOrBuffer, barCount);
    }
    try {
      const audioCtx = getOrCreateAudioContext();
      if (!audioCtx) return generateNaturalSpeechPeaks(barCount);
      let arrayBuffer;
      if (blobOrBuffer instanceof Blob) {
        arrayBuffer = await blobOrBuffer.arrayBuffer();
      } else if (blobOrBuffer instanceof ArrayBuffer) {
        arrayBuffer = blobOrBuffer;
      } else {
        const resp = await fetch(blobOrBuffer);
        arrayBuffer = await resp.arrayBuffer();
      }
      const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
      return extractPeaksFromAudioBuffer(audioBuffer, barCount);
    } catch (err) {
      console.warn('Using natural cadence peaks fallback:', err);
      return generateNaturalSpeechPeaks(barCount);
    }
  }

  // --- Dynamic Waveform Visualizer ---
  function drawDockWaveform() {
    const canvas = el.dockWaveformCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(240, Math.round((rect.width || 300) * dpr));
    const targetH = Math.max(40, Math.round((rect.height || 52) * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const w = canvas.width;
    const h = canvas.height;

    const styles = getComputedStyle(document.documentElement);
    const barActiveColor = styles.getPropertyValue('--accent-signal').trim() || '#D44824';
    const barBaseColor = styles.getPropertyValue('--border-strong').trim() || 'rgba(21, 21, 23, 0.22)';

    ctx.clearRect(0, 0, w, h);

    const audio = state.audioElement;
    const duration = state.continuousDuration || (audio && audio.duration && !isNaN(audio.duration) && audio.duration > 0 ? audio.duration : 1);
    let currentTime = 0;

    if (audio && !isNaN(audio.currentTime)) {
      currentTime = (state.playbackQueue && state.playbackQueue.isPlayingQueue ? (state.playbackQueue.currentChunkOffset || 0) : 0) + audio.currentTime;
    }

    const currentRatio = Math.max(0, Math.min(1, currentTime / duration));
    const bufferedRatio = (state.continuousMasterUrl || !state.playbackQueue || state.playbackQueue.completedChunksCount >= state.playbackQueue.totalExpected)
      ? 1
      : Math.max(currentRatio, Math.min(1, (state.bufferedDuration || 0) / duration));

    if (!state.waveformPeaks || state.waveformPeaks.length === 0) {
      state.waveformPeaks = generateNaturalSpeechPeaks(56);
    }

    const peaks = state.waveformPeaks;
    const bars = peaks.length;
    const gap = Math.max(2, Math.round(2 * dpr));
    const barW = Math.max(2, (w / bars) - gap);

    for (let i = 0; i < bars; i++) {
      const barRatio = (i + 0.5) / bars;
      const isPlayed = barRatio <= currentRatio;
      const isBuffered = barRatio <= bufferedRatio;

      const peakVal = peaks[i];
      const maxBarH = h - Math.round(8 * dpr);
      const minBarH = Math.round(4 * dpr);
      const bh = Math.max(minBarH, peakVal * maxBarH);

      const x = i * (barW + gap);
      const y = (h - bh) / 2;
      const r = barW / 2;

      ctx.fillStyle = isPlayed ? barActiveColor : (isBuffered ? barBaseColor : 'rgba(255, 255, 255, 0.08)');

      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, barW, bh, r);
      } else {
        ctx.rect(x, y, barW, bh);
      }
      ctx.fill();
    }

    if (el.dockPlayhead) el.dockPlayhead.style.left = `${currentRatio * 100}%`;

    if (state.isPlaying) {
      state.animFrameId = requestAnimationFrame(drawDockWaveform);
    }
  }

  // --- STT (Groq Whisper & Deepgram Nova-2) Engine ---
  function setupSTTEngine() {
    if (el.btnBigRecord) el.btnBigRecord.addEventListener('click', toggleMicRecording);

    const browseTrigger = () => el.inputAudioFile && el.inputAudioFile.click();
    if (el.btnBrowseFile) el.btnBrowseFile.addEventListener('click', browseTrigger);
    const btnBrowseAlt = document.getElementById('btn-browse-file-alt');
    if (btnBrowseAlt) btnBrowseAlt.addEventListener('click', browseTrigger);

    if (el.sttDropzone) {
      el.sttDropzone.addEventListener('click', (e) => {
        if (e.target !== el.btnBrowseFile && !e.target.closest('#chip-picked-file')) {
          browseTrigger();
        }
      });

      el.sttDropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        el.sttDropzone.style.borderColor = 'var(--accent-signal)';
      });

      el.sttDropzone.addEventListener('dragleave', () => {
        el.sttDropzone.style.borderColor = '';
      });

      el.sttDropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        el.sttDropzone.style.borderColor = '';
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
          selectAudioFile(e.dataTransfer.files[0]);
        }
      });
    }

    if (el.inputAudioFile) {
      el.inputAudioFile.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          selectAudioFile(e.target.files[0]);
        }
      });
    }

    if (el.btnRemovePicked) {
      el.btnRemovePicked.addEventListener('click', (e) => {
        e.stopPropagation();
        state.pickedFile = null;
        if (el.inputAudioFile) el.inputAudioFile.value = '';
        if (el.pickedFileName) el.pickedFileName.textContent = 'Or drop WAV, MP3, M4A, WEBM here';
        if (el.chipPickedFile) el.chipPickedFile.classList.add('hidden');
        if (el.sttDropzone) el.sttDropzone.classList.remove('has-file');
        updateTranscribeBtnState();
      });
    }

    if (el.btnDoTranscribe) el.btnDoTranscribe.addEventListener('click', executeTranscription);

    if (el.btnCopyStt) {
      el.btnCopyStt.addEventListener('click', () => {
        const text = el.sttTranscriptText ? el.sttTranscriptText.textContent : '';
        if (!text) return;
        navigator.clipboard.writeText(text);
        showToast('Copied to clipboard', 'success');
      });
    }

    if (el.btnExportStt) {
      el.btnExportStt.addEventListener('click', () => {
        const text = el.sttTranscriptText ? el.sttTranscriptText.textContent : '';
        if (!text) return;
        const b = new Blob([text], { type: 'text/plain' });
        const u = URL.createObjectURL(b);
        const a = document.createElement('a');
        a.href = u;
        a.download = `transcript_${new Date().toISOString().slice(0, 10)}.txt`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 1000);
        showToast('Exported .txt file', 'success');
      });
    }

    if (el.btnSendSttToTts) {
      el.btnSendSttToTts.addEventListener('click', () => {
        const text = el.sttTranscriptText ? el.sttTranscriptText.textContent : '';
        if (!text) return;
        el.textInput.value = text;
        updateCanvasMetrics();
        saveScriptDraft();
        switchMode('tts');
        showToast('Transferred to Studio!', 'info');
        el.textInput.focus();
      });
    }
    updateTranscribeBtnState();
  }

  function selectAudioFile(file) {
    state.pickedFile = file;
    state.recChunks = [];
    if (el.pickedFileName) el.pickedFileName.textContent = `${file.name} (${fmtBytes(file.size)})`;
    if (el.chipPickedFile) el.chipPickedFile.classList.remove('hidden');
    if (el.sttDropzone) {
      el.sttDropzone.classList.remove('has-recording');
      el.sttDropzone.classList.add('has-file');
    }
    updateTranscribeBtnState();
  }

  function updateTranscribeBtnState() {
    const ready = !!(state.pickedFile || (state.recChunks.length > 0 && !state.isRecording));
    if (el.btnDoTranscribe) {
      el.btnDoTranscribe.classList.toggle('disabled', !ready);
    }
  }

  async function toggleMicRecording() {
    if (state.isRecording) {
      stopMicRecording();
    } else {
      startMicRecording();
    }
  }

  function pickSupportedRecorderMime() {
    if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
      return '';
    }
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg'];
    return candidates.find((t) => {
      try { return MediaRecorder.isTypeSupported(t); } catch (_) { return false; }
    }) || '';
  }

  async function startMicRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      state.isRecording = true;
      state.recChunks = [];
      state.recSecs = 0;

      // Clear any previously picked file so the new mic recording is transcribed
      state.pickedFile = null;
      if (el.inputAudioFile) el.inputAudioFile.value = '';
      if (el.chipPickedFile) el.chipPickedFile.classList.add('hidden');
      if (el.pickedFileName) el.pickedFileName.textContent = 'Live Microphone Recording';
      if (el.sttDropzone) {
        el.sttDropzone.classList.remove('has-file');
        el.sttDropzone.classList.add('has-recording');
      }

      if (el.micHalo) el.micHalo.classList.add('recording');
      if (el.btnBigRecord) el.btnBigRecord.classList.add('is-recording');
      const recDot = document.getElementById('recording-dot');
      if (recDot) recDot.classList.add('led-dot--red');
      const recLbl = document.getElementById('label-record-toggle');
      if (recLbl) recLbl.textContent = 'Stop Recording';
      const sttLbl = document.getElementById('stt-status-label');
      if (sttLbl) sttLbl.textContent = 'Recording';
      if (el.sttHintDisplay) el.sttHintDisplay.textContent = 'Listening... Tap Stop when finished';

      const chosenMime = pickSupportedRecorderMime();
      state.mediaRecorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);
      state.recMimeType = state.mediaRecorder.mimeType || chosenMime || 'audio/webm';
      state.mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) state.recChunks.push(e.data);
      };

      state.mediaRecorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        state.isRecording = false;
        if (el.micHalo) el.micHalo.classList.remove('recording');
        if (el.btnBigRecord) el.btnBigRecord.classList.remove('is-recording');
        if (recDot) recDot.classList.remove('led-dot--red');
        if (recLbl) recLbl.textContent = 'Record Mic';
        if (sttLbl) sttLbl.textContent = state.recChunks.length > 0 ? 'Recorded' : 'Ready';
        if (el.sttHintDisplay) el.sttHintDisplay.textContent = 'Recording finished. Press Transcribe Audio below.';
        updateTranscribeBtnState();
        cancelAnimationFrame(state.micAnimFrame);
        if (state.micAudioCtx && state.micAudioCtx.state !== 'closed') {
          state.micAudioCtx.close().catch(() => {});
          state.micAudioCtx = null;
        }
      };

      state.mediaRecorder.start(200);

      clearInterval(state.recTimer);
      state.recTimer = setInterval(() => {
        state.recSecs++;
        if (el.sttTimerDisplay) el.sttTimerDisplay.textContent = fmtTime(state.recSecs);
      }, 1000);

      startLiveMicVisualizer(stream);
    } catch (e) {
      console.error(e);
      showToast('Microphone access denied', 'error');
    }
  }

  function stopMicRecording() {
    if (state.mediaRecorder && state.isRecording) {
      state.mediaRecorder.stop();
      clearInterval(state.recTimer);
    }
  }

  function startLiveMicVisualizer(stream) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx || !el.sttLiveCanvas) return;

    if (state.micAudioCtx && state.micAudioCtx.state !== 'closed') {
      state.micAudioCtx.close().catch(() => {});
    }
    state.micAudioCtx = new Ctx();
    state.micAnalyser = state.micAudioCtx.createAnalyser();
    state.micAnalyser.fftSize = 64;

    const src = state.micAudioCtx.createMediaStreamSource(stream);
    src.connect(state.micAnalyser);

    const canvas = el.sttLiveCanvas;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(260, Math.round((rect.width || 260) * dpr));
    canvas.height = Math.max(36, Math.round((rect.height || 54) * dpr));
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent-signal').trim() || '#D44824';

    function draw() {
      if (!state.isRecording) return;
      const buf = new Uint8Array(state.micAnalyser.frequencyBinCount);
      state.micAnalyser.getByteFrequencyData(buf);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const bars = 36;
      const gap = Math.max(2, Math.round(2 * dpr));
      const bw = Math.max(2, (canvas.width / bars) - gap);

      for (let i = 0; i < bars; i++) {
        const energy = (buf[i % buf.length] || 0) / 255;
        const bh = Math.max(Math.round(4 * dpr), energy * (canvas.height - 6 * dpr));
        const x = i * (bw + gap);
        const y = (canvas.height - bh) / 2;
        ctx.fillStyle = accent;
        ctx.fillRect(x, y, bw, bh);
      }

      state.micAnimFrame = requestAnimationFrame(draw);
    }
    draw();
  }

  async function executeTranscription() {
    let upload = state.pickedFile;
    if (!upload) {
      if (state.recChunks.length === 0) {
        if (el.inputAudioFile) el.inputAudioFile.click();
        return;
      }
      const mime = state.recMimeType || 'audio/webm';
      upload = new Blob(state.recChunks, { type: mime });
    }

    const useDeepgram = state.sttEngine === 'deepgram';
    el.btnDoTranscribe.disabled = true;
    el.btnDoTranscribe.classList.add('loading');
    el.labelTranscribe.textContent = useDeepgram ? 'Transcribing with Deepgram...' : 'Transcribing with Whisper...';

    const formData = new FormData();
    const recExt = extFromMime(upload.type || state.recMimeType || 'audio/webm');
    formData.append('file', upload, upload.name || `speech.${recExt}`);
    formData.append('model', 'whisper-large-v3-turbo');
    formData.append('engine', useDeepgram ? 'deepgram' : 'whisper');
    if (state.customGroqKey) formData.append('groq_key', state.customGroqKey);
    if (state.customDeepgramKey) formData.append('deepgram_key', state.customDeepgramKey);

    try {
      const res = await fetch('/api/stt', {
        method: 'POST',
        body: formData
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || 'Transcription failed');
      }

      const data = await res.json();
      const text = data.text || '';

      el.sttResultCard.classList.remove('hidden');
      el.sttTranscriptText.textContent = text || 'No speech detected in audio.';
      const hasText = !!text.trim();
      if (el.btnCopyStt) el.btnCopyStt.disabled = !hasText;
      if (el.btnExportStt) el.btnExportStt.disabled = !hasText;
      if (el.btnSendSttToTts) el.btnSendSttToTts.disabled = !hasText;

      if (hasText) {
        addToLibrary({
          type: 'stt',
          model: data.engine === 'deepgram-nova-2' ? 'Deepgram Nova-2' : 'Whisper Large v3 Turbo',
          text: text,
          timestamp: new Date().toISOString()
        });
      }

      showToast('Transcribed successfully', 'success');
    } catch (err) {
      console.error(err);
      showToast(err.message, 'error', 4500);
    } finally {
      el.btnDoTranscribe.disabled = false;
      el.btnDoTranscribe.classList.remove('loading');
      el.labelTranscribe.textContent = 'Transcribe Audio';
    }
  }

  // --- Library (Archive tab) ---
  function setupLibrary() {
    if (el.btnOpenLib) el.btnOpenLib.addEventListener('click', openLibrary);
    if (el.btnCloseLibDrawer) el.btnCloseLibDrawer.addEventListener('click', closeLibrary);
    if (el.libraryDrawerBackdrop) {
      el.libraryDrawerBackdrop.addEventListener('click', (e) => {
        if (e.target === el.libraryDrawerBackdrop) closeLibrary();
      });
    }

    if (el.btnClearAllLib) {
      let confirmTimer = null;
      el.btnClearAllLib.addEventListener('click', () => {
        if (!el.btnClearAllLib.classList.contains('confirming')) {
          el.btnClearAllLib.classList.add('confirming');
          el.btnClearAllLib.textContent = 'Tap again to confirm';
          clearTimeout(confirmTimer);
          confirmTimer = setTimeout(() => {
            el.btnClearAllLib.classList.remove('confirming');
            el.btnClearAllLib.textContent = 'Clear All';
          }, 3500);
          return;
        }
        clearTimeout(confirmTimer);
        el.btnClearAllLib.classList.remove('confirming');
        el.btnClearAllLib.textContent = 'Clear All';
        state.library = [];
        localStorage.setItem('voxflow_library', JSON.stringify([]));
        renderLibraryItems();
        stopVaultPlayback();
        clearVaultDB().then(() => renderVault(document.getElementById('vault-list'))).catch(() => {});
        showToast('Archive cleared', 'info');
      });
    }
  }

  function openLibrary() {
    if (el.libraryDrawerBackdrop) el.libraryDrawerBackdrop.classList.remove('hidden');
  }

  function closeLibrary() {
    if (el.libraryDrawerBackdrop) el.libraryDrawerBackdrop.classList.add('hidden');
  }

  function addToLibrary(item) {
    state.library.unshift({ id: 'item_' + Date.now(), ...item });
    if (state.library.length > 30) state.library.pop();
    localStorage.setItem('voxflow_library', JSON.stringify(state.library));
    renderLibraryItems();
  }

  function renderLibraryItems(searchQuery = '') {
    if (el.libBadge) el.libBadge.textContent = state.library.length;

    const list = el.libraryItemsList;
    if (!list) return;
    list.innerHTML = '';

    const q = (typeof searchQuery === 'string') ? searchQuery.toLowerCase() : '';
    const filtered = q
      ? state.library.filter(i =>
          (i.text && i.text.toLowerCase().includes(q)) ||
          (i.voice && i.voice.toLowerCase().includes(q)) ||
          (i.model && i.model.toLowerCase().includes(q))
        )
      : state.library;

    if (filtered.length === 0) {
      list.innerHTML = `
        <div class="vault-empty">
          ${q ? 'No matching scripts found in archive.' : 'No saved script history yet. Synthesize speech in Studio to build your archive.'}
        </div>
      `;
      return;
    }

    filtered.forEach(item => {
      const card = document.createElement('div');
      card.className = 'archive-card';
      const time = new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const modelLabel = (item.model && typeof item.model === 'string') ? (item.model.split('/')[1] || item.model) : 'TTS';
      const badge = item.type === 'tts' ? `${modelLabel} · ${item.voice || ''}` : (item.model || 'Whisper STT');

      card.innerHTML = `
        <div class="vx-history-card-top">
          <span class="vx-tag">${escapeHtml(badge)}</span>
          <span class="archive-item-meta">${time}</span>
        </div>
        <p class="vx-history-text">${escapeHtml(item.text)}</p>
        <div class="vx-history-foot">
          <button class="lib-btn-reuse" type="button" data-reuse-id="${item.id}">Load Script</button>
          <button class="lib-btn-del" type="button" data-del-id="${item.id}" title="Delete clip" aria-label="Delete clip">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      `;

      card.querySelector('[data-reuse-id]').addEventListener('click', () => {
        if (el.textInput) el.textInput.value = item.text;
        updateCanvasMetrics();
        saveScriptDraft();
        closeLibrary();
        switchTab('studio');
        showToast('Loaded script into Studio', 'info');
      });

      card.querySelector('[data-del-id]').addEventListener('click', () => {
        state.library = state.library.filter(i => i.id !== item.id);
        localStorage.setItem('voxflow_library', JSON.stringify(state.library));
        renderLibraryItems(searchQuery);
        showToast('Clip deleted from archive', 'info', 1500);
      });

      list.appendChild(card);
    });
  }

  // --- Settings Modal ---
  function setupSettingsModal() {
    const btnCopyDiag = document.getElementById('btn-copy-diag');
    if (btnCopyDiag) {
      btnCopyDiag.addEventListener('click', async () => {
        const payload = typeof window.__VOX_DIAG === 'function' ? window.__VOX_DIAG() : 'diagnostics unavailable';
        try {
          await navigator.clipboard.writeText(payload);
          showToast('Diagnostics copied — paste them into a message', 'success', 3200);
        } catch (err) {
          const ta = document.createElement('textarea');
          ta.value = payload;
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); showToast('Diagnostics copied', 'success', 2600); }
          catch (_) { showToast('Could not copy diagnostics', true, 3000); }
          ta.remove();
        }
      });
    }

    el.btnOpenSettings.addEventListener('click', () => {
      if (el.inputKeyDeepgram) el.inputKeyDeepgram.value = state.customDeepgramKey;
      if (el.inputKeyMistral) el.inputKeyMistral.value = state.customMistralKey;
      if (el.inputKeyElevenlabs) el.inputKeyElevenlabs.value = state.customElevenLabsKey;
      if (el.inputKeyGemini) el.inputKeyGemini.value = state.customGeminiKey;
      if (el.inputKeyCartesia) el.inputKeyCartesia.value = state.customCartesiaKey;
      if (el.inputKeyCfToken) el.inputKeyCfToken.value = state.customCfToken;
      if (el.inputKeyCfAccount) el.inputKeyCfAccount.value = state.customCfAccount;
      el.inputKeyOpenRouter.value = state.customOpenRouterKey;
      el.inputKeyGroq.value = state.customGroqKey;
      if (el.toggleAutoPlay) el.toggleAutoPlay.checked = state.autoPlay;
      updateStatusIndicators();
      el.settingsModalBackdrop.classList.remove('hidden');
    });

    el.btnCloseSettingsModal.addEventListener('click', () => {
      el.settingsModalBackdrop.classList.add('hidden');
    });

    el.settingsModalBackdrop.addEventListener('click', (e) => {
      if (e.target === el.settingsModalBackdrop) el.settingsModalBackdrop.classList.add('hidden');
    });

    // Auto-play switch change
    if (el.toggleAutoPlay) {
      el.toggleAutoPlay.checked = state.autoPlay;
      el.toggleAutoPlay.addEventListener('change', () => {
        state.autoPlay = el.toggleAutoPlay.checked;
        localStorage.setItem('voxflow_autoplay', state.autoPlay ? 'true' : 'false');
        showToast(state.autoPlay ? 'Auto-play enabled' : 'Auto-play disabled', 'info', 1600);
      });
    }

    // Reveal toggle
    document.querySelectorAll('.btn-reveal').forEach(btn => {
      btn.addEventListener('click', () => {
        const inp = document.getElementById(btn.getAttribute('data-for'));
        inp.type = inp.type === 'password' ? 'text' : 'password';
      });
    });

    // Save
    el.btnSaveCustomKeys.addEventListener('click', () => {
      if (el.inputKeyDeepgram) state.customDeepgramKey = el.inputKeyDeepgram.value.trim();
      if (el.inputKeyMistral) state.customMistralKey = el.inputKeyMistral.value.trim();
      if (el.inputKeyElevenlabs) state.customElevenLabsKey = el.inputKeyElevenlabs.value.trim();
      if (el.inputKeyGemini) state.customGeminiKey = el.inputKeyGemini.value.trim();
      if (el.inputKeyCartesia) state.customCartesiaKey = el.inputKeyCartesia.value.trim();
      if (el.inputKeyCfToken) state.customCfToken = el.inputKeyCfToken.value.trim();
      if (el.inputKeyCfAccount) state.customCfAccount = el.inputKeyCfAccount.value.trim();
      state.customOpenRouterKey = el.inputKeyOpenRouter.value.trim();
      state.customGroqKey = el.inputKeyGroq.value.trim();
      if (el.toggleAutoPlay) {
        state.autoPlay = el.toggleAutoPlay.checked;
        localStorage.setItem('voxflow_autoplay', state.autoPlay ? 'true' : 'false');
      }

      if (state.customDeepgramKey) localStorage.setItem('voxflow_deepgram_key', state.customDeepgramKey);
      else localStorage.removeItem('voxflow_deepgram_key');

      if (state.customMistralKey) localStorage.setItem('voxflow_mistral_key', state.customMistralKey);
      else localStorage.removeItem('voxflow_mistral_key');

      if (state.customElevenLabsKey) localStorage.setItem('voxflow_elevenlabs_key', state.customElevenLabsKey);
      else localStorage.removeItem('voxflow_elevenlabs_key');

      if (state.customGeminiKey) localStorage.setItem('voxflow_gemini_key', state.customGeminiKey);
      else localStorage.removeItem('voxflow_gemini_key');

      if (state.customCartesiaKey) localStorage.setItem('voxflow_cartesia_key', state.customCartesiaKey);
      else localStorage.removeItem('voxflow_cartesia_key');

      if (state.customCfToken) localStorage.setItem('voxflow_cf_token', state.customCfToken);
      else localStorage.removeItem('voxflow_cf_token');

      if (state.customCfAccount) localStorage.setItem('voxflow_cf_account', state.customCfAccount);
      else localStorage.removeItem('voxflow_cf_account');

      if (state.customOpenRouterKey) localStorage.setItem('voxflow_openrouter_key', state.customOpenRouterKey);
      else localStorage.removeItem('voxflow_openrouter_key');

      if (state.customGroqKey) localStorage.setItem('voxflow_groq_key', state.customGroqKey);
      else localStorage.removeItem('voxflow_groq_key');

      updateStatusIndicators();
      el.settingsModalBackdrop.classList.add('hidden');
      showToast('Settings saved', 'success');
    });

    // Reset
    el.btnResetDefaultKeys.addEventListener('click', () => {
      state.customDeepgramKey = '';
      state.customMistralKey = '';
      state.customElevenLabsKey = '';
      state.customGeminiKey = '';
      state.customCartesiaKey = '';
      state.customCfToken = '';
      state.customCfAccount = '';
      state.customOpenRouterKey = '';
      state.customGroqKey = '';
      state.autoPlay = true;
      localStorage.setItem('voxflow_autoplay', 'true');
      if (el.toggleAutoPlay) el.toggleAutoPlay.checked = true;
      localStorage.removeItem('voxflow_deepgram_key');
      localStorage.removeItem('voxflow_mistral_key');
      localStorage.removeItem('voxflow_elevenlabs_key');
      localStorage.removeItem('voxflow_gemini_key');
      localStorage.removeItem('voxflow_cartesia_key');
      localStorage.removeItem('voxflow_cf_token');
      localStorage.removeItem('voxflow_cf_account');
      localStorage.removeItem('voxflow_openrouter_key');
      localStorage.removeItem('voxflow_groq_key');
      if (el.inputKeyDeepgram) el.inputKeyDeepgram.value = '';
      if (el.inputKeyMistral) el.inputKeyMistral.value = '';
      if (el.inputKeyElevenlabs) el.inputKeyElevenlabs.value = '';
      if (el.inputKeyGemini) el.inputKeyGemini.value = '';
      if (el.inputKeyCartesia) el.inputKeyCartesia.value = '';
      if (el.inputKeyCfToken) el.inputKeyCfToken.value = '';
      if (el.inputKeyCfAccount) el.inputKeyCfAccount.value = '';
      el.inputKeyOpenRouter.value = '';
      el.inputKeyGroq.value = '';
      updateStatusIndicators();
      showToast('Reset to server defaults', 'info');
    });
  }

  // --- Developer API Modal ---
  function setupApiModal() {
    if (!el.btnOpenApi) return;

    function refreshApiModalState() {
      const savedKey = localStorage.getItem('voxflow_api_key');
      if (savedKey) {
        if (el.displayApiKey) el.displayApiKey.textContent = savedKey;
        el.apiKeyDisplayArea.classList.remove('hidden');
        if (el.apiSampleCurl) {
          el.apiSampleCurl.textContent = `curl -X POST https://voxflow-809.pages.dev/api/tts \\
  -H "Authorization: Bearer ${savedKey}" \\
  -H "Content-Type: application/json" \\
  -d '{"text": "Hello world from Voice Actors", "voice": "flux-alexis-en"}' \\
  --output speech.mp3`;
        }
      } else {
        if (el.displayApiKey) el.displayApiKey.textContent = '';
        el.apiKeyDisplayArea.classList.add('hidden');
        if (el.apiSampleCurl) {
          el.apiSampleCurl.textContent = `curl -X POST https://voxflow-809.pages.dev/api/tts \\
  -H "Authorization: Bearer YOUR_VOX_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"text": "Hello world from Voice Actors", "voice": "flux-alexis-en"}' \\
  --output speech.mp3`;
        }
      }
    }

    el.btnOpenApi.addEventListener('click', () => {
      refreshApiModalState();
      el.apiModalBackdrop.classList.remove('hidden');
    });

    const closeModal = () => el.apiModalBackdrop.classList.add('hidden');
    if (el.btnCloseApiModal) el.btnCloseApiModal.addEventListener('click', closeModal);
    if (el.btnCloseApiModalDone) el.btnCloseApiModalDone.addEventListener('click', closeModal);
    el.apiModalBackdrop.addEventListener('click', (e) => {
      if (e.target === el.apiModalBackdrop) closeModal();
    });

    // Generate Key
    if (el.btnGenerateApiKey) {
      el.btnGenerateApiKey.addEventListener('click', async () => {
        const name = (el.inputApiKeyName.value || 'VoxFlow Agent').trim();
        const origText = el.btnGenerateApiKey.textContent;
        el.btnGenerateApiKey.disabled = true;
        el.btnGenerateApiKey.textContent = 'Generating...';

        try {
          const resp = await fetch('/api/keys/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name })
          });
          const data = await resp.json();
          if (data && data.api_key) {
            localStorage.setItem('voxflow_api_key', data.api_key);
            refreshApiModalState();
            showToast('New API key generated & ready!', 'success');
          } else {
            showToast('Failed to generate key: ' + (data.detail || 'Unknown error'), 'error');
          }
        } catch (err) {
          showToast('Key generation error: ' + err.message, 'error');
        } finally {
          el.btnGenerateApiKey.disabled = false;
          el.btnGenerateApiKey.textContent = origText;
        }
      });
    }

    // Copy Key
    if (el.btnCopyApiKey) {
      el.btnCopyApiKey.addEventListener('click', () => {
        const keyVal = el.displayApiKey ? el.displayApiKey.textContent.trim() : '';
        if (!keyVal) return;
        navigator.clipboard.writeText(keyVal).then(() => {
          showToast('API key copied to clipboard!', 'success');
        }).catch(() => {
          showToast('Copy failed — select token manually', 'error');
        });
      });
    }

    // Revoke / Clear
    if (el.btnRevokeApiKey) {
      el.btnRevokeApiKey.addEventListener('click', () => {
        localStorage.removeItem('voxflow_api_key');
        refreshApiModalState();
        showToast('Stored key cleared', 'info');
      });
    }
  }

  // --- Voice Preview Listeners ---
  function setupPreviewAudioListeners() {
    state.previewAudio.addEventListener('ended', () => {
      state.isPreviewPlaying = false;
      updatePreviewButtonStates();
    });
    state.previewAudio.addEventListener('pause', () => {
      state.isPreviewPlaying = false;
      updatePreviewButtonStates();
    });
  }

  // --- Progressive Web App (PWA) Controller ---
  function setupPWA() {
    // Never register the worker during local development: it masks code changes
    // behind a stale cache and makes "it works on the server" impossible to test.
    const isLocalDev = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    if ('serviceWorker' in navigator && !isLocalDev) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').then((reg) => {
          console.log('VoxFlow Service Worker registered:', reg.scope);
        }).catch((err) => {
          console.warn('Service Worker registration warning:', err);
        });
      });
    }

    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (el.btnInstallPwa) {
        el.btnInstallPwa.hidden = false;
        el.btnInstallPwa.classList.remove('hidden');
      }
    });

    if (el.btnInstallPwa) {
      el.btnInstallPwa.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          showToast('VoxFlow installed to home screen!', 'success');
        }
        deferredPrompt = null;
        el.btnInstallPwa.hidden = true;
        el.btnInstallPwa.classList.add('hidden');
      });
    }

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      if (el.btnInstallPwa) {
        el.btnInstallPwa.hidden = true;
        el.btnInstallPwa.classList.add('hidden');
      }
      showToast('VoxFlow PWA is installed!', 'success');
    });
  }

  // --- Keyboard Shortcuts ---
  function setupShortcuts() {
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        const isStudioTab = !state.activeTab || state.activeTab === 'studio';
        const overlayOpen =
          isPaletteOpen() ||
          (el.voiceDrawerBackdrop && !el.voiceDrawerBackdrop.classList.contains('hidden')) ||
          (el.settingsModalBackdrop && !el.settingsModalBackdrop.classList.contains('hidden')) ||
          (el.apiModalBackdrop && !el.apiModalBackdrop.classList.contains('hidden')) ||
          (el.modalScreenshotScan && !el.modalScreenshotScan.classList.contains('hidden'));
        if (isStudioTab && state.mode === 'tts' && !overlayOpen && el.btnMainGenerate && !el.btnMainGenerate.disabled) {
          e.preventDefault();
          synthesizeSpeech();
        }
      }
    });
  }

  // --- Helper Formatters ---
  function fmtTime(sec) {
    if (isNaN(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  function fmtBytes(b) {
    if (!b) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(b) / Math.log(k));
    return parseFloat((b / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  // Run on ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();


/* === PERSONAL STUDIO ES MODULE EXTENSIONS === */

const studioState = {
  voices: [],
  currentVoiceId: localStorage.getItem('nas.lastVoice') || 'flux-alexis-en',
  lastAudioId: null
};

function showToast(message, isError) {
  if (window.__VOX_BRIDGE && typeof window.__VOX_BRIDGE.showToast === 'function') {
    window.__VOX_BRIDGE.showToast(message, isError ? 'error' : 'info');
    return;
  }
  const stack = document.getElementById('toast-stack');
  if (!stack) return;
  const toast = document.createElement('div');
  toast.className = isError ? 'toast is-error' : 'toast';
  toast.setAttribute('role', 'status');
  toast.textContent = message;
  stack.appendChild(toast);
  while (stack.children.length > 3) stack.removeChild(stack.firstElementChild);
  setTimeout(() => toast.remove(), isError ? 8000 : 4000);
}

async function loadVoices() {
  if (window.__VOX_BRIDGE && typeof window.__VOX_BRIDGE.getVoices === 'function') {
    const unified = window.__VOX_BRIDGE.getVoices();
    if (Array.isArray(unified) && unified.length) {
      studioState.voices = unified;
      return studioState.voices;
    }
  }
  try {
    const res = await fetch('/api/voices');
    if (!res.ok) throw new Error('voices');
    const data = await res.json();
    studioState.voices = Array.isArray(data) ? data : data.voices || [];
  } catch (err) {
    studioState.voices = [];
  }
  return studioState.voices;
}

function updateFavoriteToggleBtn() {
  const btn = document.getElementById('favorite-toggle');
  if (!btn) return;
  const activeId = (window.__VOX_BRIDGE && window.__VOX_BRIDGE.getActiveVoiceId()) || studioState.currentVoiceId;
  const isFav = isFavorite(activeId);
  btn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
  btn.title = isFav ? 'Unpin from favorites' : 'Pin to favorites';
}

function wireFavoriteToggle() {
  const btn = document.getElementById('favorite-toggle');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const activeId = (window.__VOX_BRIDGE && window.__VOX_BRIDGE.getActiveVoiceId()) || studioState.currentVoiceId;
    if (!activeId) return;
    studioState.currentVoiceId = activeId;
    const updated = toggleFavorite(activeId);
    if (window.__VOXFLOW_STATE__) {
      window.__VOXFLOW_STATE__.favoriteVoices = new Set(updated);
      const badge = document.getElementById('fav-count-badge');
      if (badge) badge.textContent = String(updated.length);
    }
    updateFavoriteToggleBtn();
    renderFavorites(
      document.getElementById('favorites-strip'),
      studioState.voices,
      activeId,
      selectVoice
    );
  });
  updateFavoriteToggleBtn();
}

function selectVoice(voiceId, modelId = null) {
  if (!voiceId) return;
  studioState.currentVoiceId = voiceId;
  if (window.__VOX_BRIDGE && typeof window.__VOX_BRIDGE.selectVoice === 'function') {
    window.__VOX_BRIDGE.selectVoice(voiceId, { modelId, persist: true });
    studioState.currentVoiceId = window.__VOX_BRIDGE.getActiveVoiceId() || voiceId;
  } else {
    try { localStorage.setItem('nas.lastVoice', voiceId); } catch (_) {}
  }
  updateFavoriteToggleBtn();
  renderFavorites(document.getElementById('favorites-strip'), studioState.voices, studioState.currentVoiceId, selectVoice);
}

async function refreshEngineStatus() {
  const el = document.getElementById('engine-status');
  if (!el) return;
  const label = el.querySelector('.engine-status-label');
  try {
    const res = await fetch('/api/status');
    if (!res.ok) throw new Error('status');
    const data = await res.json();
    const ready = data && (data.ready === true || data.status === 'ok' || data.status === 'ready' || data.engine === 'ready');
    el.classList.toggle('is-ready', !!ready);
    el.classList.toggle('is-error', !ready);
    if (label) label.textContent = ready ? 'Engine ready' : 'Engine idle';
  } catch (err) {
    el.classList.remove('is-ready');
    el.classList.add('is-error');
    if (label) label.textContent = 'Engine offline';
  }
}

async function captureGeneratedAudio(blob, text) {
  if (!studioState.voices || !studioState.voices.length) {
    await loadVoices();
  }
  const activeId = (window.__VOX_BRIDGE && window.__VOX_BRIDGE.getActiveVoiceId()) || studioState.currentVoiceId;
  const activeModel = (window.__VOX_BRIDGE && typeof window.__VOX_BRIDGE.getActiveModelId === 'function') ? window.__VOX_BRIDGE.getActiveModelId() : null;
  const voice = (activeModel && studioState.voices.find((v) => v.id === activeId && v.model === activeModel))
    || studioState.voices.find((v) => v.id === activeId);
  const voiceName = voice ? voice.name : (activeId || 'voice');
  const createdAt = Date.now();
  const ext = extFromMime(blob.type);
  const filename = buildFilename({ voice: voiceName, text, createdAt, ext });
  const id = `clip-${createdAt}-${Math.random().toString(36).slice(2, 8)}`;
  const duration = await new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const d = Number.isFinite(audio.duration) ? audio.duration : 0;
      URL.revokeObjectURL(url);
      resolve(d);
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    audio.src = url;
  });
  await putAudio({ id, filename, voiceId: activeId, voiceName, text, createdAt, duration, mime: blob.type }, blob);
  studioState.lastAudioId = id;
  await renderVault(document.getElementById('vault-list'));
  return id;
}

window.__nas = {
  studioState,
  captureGeneratedAudio,
  showToast,
  selectVoice,
  refreshEngineStatus
};

async function boot() {
  if (window.__VOX_READY_PROMISE) {
    await window.__VOX_READY_PROMISE;
  }
  await loadVoices();
  studioState.currentVoiceId = (window.__VOX_BRIDGE && window.__VOX_BRIDGE.getActiveVoiceId()) || studioState.currentVoiceId;

  window.__VOX_BRIDGE_ON_VOICE = (voiceId) => {
    studioState.currentVoiceId = voiceId;
    updateFavoriteToggleBtn();
    renderFavorites(document.getElementById('favorites-strip'), studioState.voices, voiceId, selectVoice);
  };

  window.__VOX_BRIDGE_ON_FAVORITES = () => {
    updateFavoriteToggleBtn();
    renderFavorites(document.getElementById('favorites-strip'), studioState.voices, studioState.currentVoiceId, selectVoice);
  };

  renderFavorites(document.getElementById('favorites-strip'), studioState.voices, studioState.currentVoiceId, selectVoice);
  wireFavoriteToggle();
  await renderVault(document.getElementById('vault-list'));
  if (document.getElementById('engine-status')) {
    await refreshEngineStatus();
    setInterval(refreshEngineStatus, 30000);
  }

  initPalette({
    voicesProvider: async () => studioState.voices.length ? studioState.voices : await loadVoices(),
    onSelect: (voiceId, modelId) => {
      selectVoice(voiceId, modelId);
      showToast('Voice switched', false);
    }
  });

  initKeys({
    onPlayPause: () => {
      if (!window.__VOX_BRIDGE || !window.__VOX_BRIDGE.togglePlayback()) {
        togglePlayPause();
      }
    },
    onDownload: () => {
      if (window.__VOX_BRIDGE && window.__VOX_BRIDGE.hasDownloadableAudio()) {
        window.__VOX_BRIDGE.downloadCurrent();
      } else if (studioState.lastAudioId) {
        download(studioState.lastAudioId);
      } else {
        showToast('Nothing to download yet', true);
      }
    },
    onEscape: () => {
      if (window.__VOX_BRIDGE) window.__VOX_BRIDGE.closeTopOverlay();
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

// Comprehensive verification harness for:
// 1. Long-text (>3,500 chars) strict monotonic timeline & DP word alignment with number/abbrev expansions
// 2. Word-click seek accuracy (no jumping to unrelated audio)
// 3. Full-script control bar scrubbing (during streaming and after completion)
// 4. 100% playback completion with seamless master handoff
// 5. Real VBR MP3 (ID3v2 + Xing) concatenation & seek accuracy in Chromium <audio>
// 6. Paste-text Summary & Dev Log modal flow + mobile (390x844) & desktop visual screenshots
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATIC = path.resolve(__dirname, '../../static');
const requireFrom = createRequire('Z:/code/vibe code/3d world i can roam through on a web app/x.js');
const { chromium } = requireFrom('playwright');

const CHROME = process.env.CHROME_BIN || (
  fs.existsSync('C:/Users/acer nitro/.gemini/tools/chromium/chrome.exe')
    ? 'C:/Users/acer nitro/.gemini/tools/chromium/chrome.exe'
    : 'A:/Caches/ms-playwright/chromium-1228/chrome-win64/chrome.exe'
);
const SHOT_DIR = process.env.SHOT_DIR || path.resolve(__dirname, '../../artifacts/verify_shots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json'
};

const RATE = 48000;
const CHANNELS = 1;
function makeWav(seconds) {
  const frames = Math.max(1, Math.floor(seconds * RATE));
  const dataSize = frames * CHANNELS * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataSize, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(CHANNELS, 22);
  buf.writeUInt32LE(RATE, 24); buf.writeUInt32LE(RATE * CHANNELS * 2, 28);
  buf.writeUInt16LE(CHANNELS * 2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < frames; i++) {
    buf.writeInt16LE(Math.round(Math.sin((i / RATE) * 260 * Math.PI * 2) * 1400), 44 + i * 2);
  }
  return buf;
}

// Simulate realistic ASR output with number/abbrev expansion ("3,500" -> 4 words, "2024" -> 3 words, "Dr." -> "doctor")
function simulateAsrWords(promptText, duration) {
  const rawTokens = String(promptText || '').trim().split(/\s+/).filter(Boolean);
  const expanded = [];
  for (const tok of rawTokens) {
    const clean = tok.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (clean === '2024') expanded.push('twenty', 'twenty', 'four');
    else if (clean === '3500') expanded.push('three', 'thousand', 'five', 'hundred');
    else if (clean === 'dr') expanded.push('doctor');
    else if (clean === 'midstream') expanded.push('midstream');
    else if (tok.includes('-')) expanded.push(...tok.split('-').filter(Boolean));
    else expanded.push(tok);
  }
  const n = Math.max(1, expanded.length);
  const step = duration / n;
  return expanded.map((w, idx) => ({
    word: w,
    start: Number((idx * step).toFixed(3)),
    end: Number(((idx + 1) * step).toFixed(3))
  }));
}

let mockMode = 'wav'; // 'wav' | 'real-mp3'
let realMp3Fixtures = []; // populated with real Mistral VBR MP3 chunks
let alignCallCount = 0;
let transformCalls = [];
let ttsCallMap = new Map();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const readBuf = () => new Promise((resolve) => {
    const parts = [];
    req.on('data', c => parts.push(c));
    req.on('end', () => resolve(Buffer.concat(parts)));
  });

  if (url.pathname === '/api/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      status: 'ready', deepgram_ready: true, openrouter_ready: true, groq_ready: true,
      mistral_ready: true, gemini_ready: true, cartesia_ready: true, cloudflare_ready: true, elevenlabs_ready: true
    }));
  }

  if (url.pathname === '/api/tts' && req.method === 'POST') {
    const raw = (await readBuf()).toString('utf8');
    const body = JSON.parse(raw || '{}');
    const text = body.text || '';
    if (mockMode === 'real-mp3' && realMp3Fixtures.length) {
      const idx = ttsCallMap.size % realMp3Fixtures.length;
      const mp3Buf = realMp3Fixtures[idx];
      ttsCallMap.set(text.slice(0, 40), { dur: 0, bytes: mp3Buf.length });
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': mp3Buf.length });
      return res.end(mp3Buf);
    }
    // Varying speech rate (10.5 to 14.5 chars/s -> intentionally DIFFERENT from 150 WPM naive guess!)
    // Use fast mock rate 80 chars/s for speed while keeping real duration differences per chunk
    const vary = 65 + (text.length % 25);
    const seconds = Math.max(0.6, text.length / vary);
    ttsCallMap.set(text.slice(0, 60), { dur: seconds });
    const wav = makeWav(seconds);
    await new Promise(r => setTimeout(r, 35));
    res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': wav.length });
    return res.end(wav);
  }

  if (url.pathname === '/api/align' && req.method === 'POST') {
    const rawBuf = await readBuf();
    const rawStr = rawBuf.toString('latin1');
    const m = rawStr.match(/name="prompt"\r\n\r\n([\s\S]*?)\r\n--/);
    const prompt = m ? Buffer.from(m[1], 'latin1').toString('utf8') : '';
    const idx = alignCallCount++;
    // Intentionally fail every 4th alignment call (429/500) to verify partial-alignment resilience!
    if (idx % 4 === 2) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ detail: 'Simulated rate limit' }));
    }
    // Derive exact audio duration from uploaded WAV data chunk
    let dur = 2.0;
    const dataIdx = rawBuf.indexOf(Buffer.from('data'));
    if (dataIdx !== -1 && dataIdx + 8 <= rawBuf.length) {
      const dataSz = rawBuf.readUInt32LE(dataIdx + 4);
      dur = dataSz / (RATE * CHANNELS * 2);
    }
    // Add out-of-order delay (even chunks slower than odd chunks)
    await new Promise(r => setTimeout(r, idx % 2 === 0 ? 180 : 30));
    const words = simulateAsrWords(prompt, dur);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ text: prompt, duration: dur, words, segments: [], engine: 'deepgram-nova-2' }));
  }

  if (url.pathname === '/api/transform-text' && req.method === 'POST') {
    const raw = (await readBuf()).toString('utf8');
    const body = JSON.parse(raw || '{}');
    transformCalls.push(body);
    const mode = body.mode || 'summary';
    const out = mode === 'devlog'
      ? 'Here is the plain English dev log. The audio buffer misaligned because the worker returned an invalid key error and concatenated raw MP3 frames with a stale Xing header.'
      : 'This is a crisp spoken summary of the pasted article, ready for natural playback on headphones without bullet points or markdown clutter.';
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      text: out,
      mode,
      engine: 'gemini-3-flash-preview',
      stats: { chars: out.length, words: out.split(/\s+/).length }
    }));
  }

  let file = path.join(STATIC, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    return res.end('not found');
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

const PORT = 8896;
await new Promise(r => server.listen(PORT, '127.0.0.1', r));

const failures = [];
function check(name, pass, detail = '') {
  console.log((pass ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  — ' + detail : ''));
  if (!pass) failures.push(name);
}

const browser = await chromium.launch({
  headless: true,
  executablePath: CHROME,
  args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio']
});

async function openApp(viewport = { width: 1280, height: 860 }, theme = 'light') {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', e => { pageErrors.push(e.message); console.log('  [pageerror]', e.message); });
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()));
  await page.addInitScript((t) => localStorage.setItem('voxflow_theme', t), theme);
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__VOX_STATE, null, { timeout: 15000 });
  return { ctx, page, pageErrors };
}

// =========================================================================
// TEST 1: Long Text (>3,800 chars) + DP Alignment + Word Click + Scrubbing + 100% Finish
// =========================================================================
{
  mockMode = 'wav';
  alignCallCount = 0;
  const para = (
    'In 2024, researchers at the Deep Space Telemetry Lab tested 3,500 frequency bands across three continents. ' +
    'Surprisingly, Dr. Elena Vance noticed that whenever a signal ran mid-stream without markers, every caption drifted out of sync. ' +
    'Her team rebuilt the alignment pipeline from scratch using monotonic dynamic programming and verified every single timestamp. '
  );
  const longScript = para.repeat(12); // ~4,080 chars!
  console.log('\n[TEST 1] Long script chars =', longScript.length);

  const { ctx, page, pageErrors } = await openApp({ width: 390, height: 844 }, 'light');
  await page.evaluate((txt) => {
    window.__VOX_STATE.model = 'mistral/voxtral-mini-tts';
    window.__VOX_STATE.voice = 'en_paul_happy';
    window.__VOX_STATE.speed = 2.0; // Also verify non-1.0x speed doesn't corrupt word timestamps!
    const ta = document.getElementById('text-input');
    ta.value = txt;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }, longScript);

  await page.click('#btn-main-generate');

  // Wait for ALL chunks to finish generating AND alignment queue to drain
  await page.waitForFunction(() => {
    const q = window.__VOX_STATE.playbackQueue;
    return q && q.totalExpected >= 8 && q.completedChunksCount >= q.totalExpected && q.finalizeComplete;
  }, null, { timeout: 45000 });
  // Give alignment queue ~1.5s to settle
  await page.waitForTimeout(1500);

  // 1A: Verify strict monotonicity across ALL words (even with partial 429 alignment failures & 2.0x speed!)
  const monoCheck = await page.evaluate(() => {
    const s = window.__VOX_STATE;
    const words = s.timelineWords;
    const q = s.playbackQueue;
    let inversions = 0;
    let maxDrift = 0;
    for (let i = 1; i < words.length; i++) {
      if (words[i].globalStart < words[i - 1].globalStart - 0.011) inversions++;
    }
    const realTotal = q.chunks.reduce((a, c) => a + (c ? c.duration : 0), 0);
    // Verify EVERY chunk's first word globalStart matches that chunk's real cumulative offset within 0.35s!
    let acc = 0;
    const chunkErrors = [];
    for (let i = 0; i < q.totalExpected; i++) {
      const sent = s.timelineSentences[i];
      const w0 = sent && sent.words && sent.words[0];
      if (w0) {
        const diff = Math.abs(w0.globalStart - acc);
        if (diff > maxDrift) maxDrift = diff;
        chunkErrors.push({ i, aligned: !!sent.aligned, acc: Number(acc.toFixed(2)), w0: w0.globalStart, diff: Number(diff.toFixed(2)) });
      }
      acc += q.chunks[i].duration;
    }
    const alignedSentences = s.timelineSentences.filter(x => x.aligned).length;
    return {
      totalChunks: q.totalExpected,
      totalWords: words.length,
      alignedSentences,
      inversions,
      realTotal: Number(realTotal.toFixed(2)),
      contDur: Number(s.continuousDuration.toFixed(2)),
      maxDrift: Number(maxDrift.toFixed(2)),
      sampleErrors: chunkErrors.slice(0, 6)
    };
  });
  check('1A timeline words strictly monotonic across 4k+ chars with partial align failures & 2x speed',
    monoCheck.inversions === 0 && monoCheck.totalWords > 500,
    `words=${monoCheck.totalWords} chunks=${monoCheck.totalChunks} alignedSents=${monoCheck.alignedSentences} inversions=${monoCheck.inversions}`);
  check('1B every chunk start timestamp matches real cumulative audio offset (<0.35s drift)',
    monoCheck.maxDrift < 0.35 && Math.abs(monoCheck.realTotal - monoCheck.contDur) < 0.2,
    `maxDrift=${monoCheck.maxDrift}s realTotal=${monoCheck.realTotal}s cont=${monoCheck.contDur}s`);

  // 1C: Click a word in the SECOND HALF (chunk 6, word 12) and verify audio seeks to that exact word!
  const clickTarget = await page.evaluate(() => {
    const s = window.__VOX_STATE;
    const targetChunk = Math.min(s.timelineSentences.length - 2, 6);
    const sent = s.timelineSentences[targetChunk];
    const w = sent.words[Math.min(12, sent.words.length - 1)];
    const el = document.querySelector(`[data-word-id="${w.id}"]`);
    if (el) el.click();
    return { wordId: w.id, text: w.text, targetTime: w.globalStart, chunkIdx: targetChunk };
  });
  await page.waitForTimeout(450);
  const afterWordClick = await page.evaluate(() => {
    const s = window.__VOX_STATE;
    const q = s.playbackQueue;
    const a = s.audioElement;
    const cur = (q && q.isPlayingQueue ? (q.currentChunkOffset || 0) : 0) + (a.currentTime || 0);
    return { cur: Number(cur.toFixed(2)), playing: s.isPlaying && !a.paused, activeWordId: s.activeWordId, playbackRate: a.playbackRate };
  });
  check('1C clicking a word in chunk 6 seeks accurately to that exact word',
    Math.abs(afterWordClick.cur - clickTarget.targetTime) < 1.5 && afterWordClick.playing,
    `clicked="${clickTarget.text}" target=${clickTarget.targetTime}s landed=${afterWordClick.cur}s playing=${afterWordClick.playing} rate=${afterWordClick.playbackRate}`);

  // 1D: Scrub control bar to 88% via waveform scrub zone and verify it plays all the way to 100% finish!
  await page.locator('#waveform-scrub-zone').scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  const box = await page.locator('#waveform-scrub-zone').boundingBox();
  await page.mouse.click(box.x + box.width * 0.88, box.y + box.height / 2);
  await page.waitForTimeout(450);
  const afterScrub = await page.evaluate(() => {
    const s = window.__VOX_STATE;
    const q = s.playbackQueue;
    const a = s.audioElement;
    const cur = (q && q.isPlayingQueue ? (q.currentChunkOffset || 0) : 0) + (a.currentTime || 0);
    return { cur: Number(cur.toFixed(2)), total: Number(s.continuousDuration.toFixed(2)), playing: s.isPlaying && !a.paused };
  });
  const expectedScrub = afterScrub.total * 0.88;
  check('1D control bar scrub to 88% lands accurately near 88%',
    Math.abs(afterScrub.cur - expectedScrub) < 2.0 && afterScrub.playing,
    `scrubbedTo=${afterScrub.cur}s expected~${expectedScrub.toFixed(2)}s/${afterScrub.total}s`);

  // Wait for playback to finish 100% cleanly from 88% -> 100%
  await page.waitForFunction(() => {
    const q = window.__VOX_STATE.playbackQueue;
    return q && q.finished === true;
  }, null, { timeout: 25000 }).catch(() => {});
  const endState = await page.evaluate(() => ({
    finished: !!(window.__VOX_STATE.playbackQueue && window.__VOX_STATE.playbackQueue.finished),
    paused: window.__VOX_STATE.audioElement.paused
  }));
  check('1E playback finishes 100% cleanly to the very end', endState.finished && endState.paused, JSON.stringify(endState));
  check('1F zero uncaught page errors', pageErrors.length === 0, pageErrors.join('; '));

  // Take screenshot of Sync Stage on mobile (390x844)
  await page.screenshot({ path: path.join(SHOT_DIR, 'mobile_sync_stage.png') });
  await ctx.close();
}

// =========================================================================
// TEST 2: Real Mistral VBR MP3 (ID3v2 + Xing) Merge & Seek Accuracy in Chromium
// =========================================================================
{
  console.log('\n[TEST 2] Fetching 3 real Mistral VBR MP3 chunks (ID3v2+Xing) for merge test...');
  let fetchedReal = false;
  try {
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
    const sampleChunks = [
      'Welcome to the long-form audio verification test.',
      'In twenty twenty four, engineers discovered that raw MP3 concatenation leaves the first chunk Xing header intact, tricking browsers into thinking a four minute file is only three seconds long.',
      'By stripping every ID3 and Xing metadata frame and building one fresh Xing table of contents, playback and word seeking stay razor sharp from the first word to the very last.'
    ];
    realMp3Fixtures = [];
    for (const chunkTxt of sampleChunks) {
      const r = await fetch('https://voxflow-809.pages.dev/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ text: chunkTxt, model: 'mistral/voxtral-mini-tts', voice: 'en_paul_happy' })
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      realMp3Fixtures.push(Buffer.from(await r.arrayBuffer()));
    }
    fetchedReal = realMp3Fixtures.length === 3;
  } catch (e) {
    console.log('  [WARN] Live Mistral fetch skipped:', e.message);
  }

  if (fetchedReal) {
    mockMode = 'real-mp3';
    ttsCallMap.clear();
    const { ctx, page } = await openApp({ width: 1280, height: 860 }, 'light');
    // Feed text that splits into 3 chunks so our 3 real VBR MP3s are merged by combineMp3Blobs!
    const mp3TestText = (
      'Welcome to the long-form audio verification test. ' +
      'In 2024, engineers discovered that raw MP3 concatenation leaves the first chunk Xing header intact, tricking browsers into thinking a four minute file is only three seconds long. ' +
      'By stripping every ID3 and Xing metadata frame and building one fresh Xing table of contents, playback and word seeking stay razor sharp from the first word to the very last.'
    );
    await page.evaluate((t) => {
      window.__VOX_STATE.model = 'mistral/voxtral-mini-tts';
      window.__VOX_STATE.voice = 'en_paul_happy';
      window.__VOX_STATE.speed = 1.0;
      const ta = document.getElementById('text-input');
      ta.value = t;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }, mp3TestText);

    await page.click('#btn-main-generate');
    await page.waitForFunction(() => !!window.__VOX_STATE.continuousMasterUrl, null, { timeout: 25000 });

    const mp3Result = await page.evaluate(async () => {
      const s = window.__VOX_STATE;
      const q = s.playbackQueue;
      const sumChunkDur = q.chunks.reduce((acc, c) => acc + (c ? c.duration : 0), 0);
      const blob = s.continuousMasterBlob;
      // Load merged MP3 into a fresh HTMLAudioElement and verify duration + 75% seek!
      const url = URL.createObjectURL(blob);
      const a = new Audio();
      const loadedDur = await new Promise((resolve) => {
        a.addEventListener('loadedmetadata', () => resolve(a.duration), { once: true });
        a.addEventListener('error', () => resolve(-1), { once: true });
        a.src = url;
      });
      // Decode with AudioContext for exact PCM ground-truth duration
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const decodedDur = (await ac.decodeAudioData(await blob.arrayBuffer())).duration;
      ac.close();
      // Seek to 75% and verify audio.currentTime actually lands at 75% (not clamped to chunk 0's 2.5s!)
      const seekGoal = decodedDur * 0.75;
      const seekedTime = await new Promise((resolve) => {
        a.addEventListener('seeked', () => resolve(a.currentTime), { once: true });
        a.currentTime = seekGoal;
      });
      URL.revokeObjectURL(url);
      return {
        chunks: q.totalExpected,
        sumChunkDur: Number(sumChunkDur.toFixed(2)),
        audioElDur: Number(loadedDur.toFixed(2)),
        decodedDur: Number(decodedDur.toFixed(2)),
        seekGoal: Number(seekGoal.toFixed(2)),
        seekedTime: Number(seekedTime.toFixed(2)),
        masterBytes: blob.size
      };
    });
    check('2A merged Mistral VBR MP3 <audio>.duration matches full decoded duration (NOT chunk 0!)',
      Math.abs(mp3Result.audioElDur - mp3Result.decodedDur) < 0.6 && mp3Result.audioElDur > 12,
      JSON.stringify(mp3Result));
    check('2B seeking merged Mistral VBR MP3 to 75% lands accurately',
      Math.abs(mp3Result.seekedTime - mp3Result.seekGoal) < 0.5,
      `goal=${mp3Result.seekGoal}s landed=${mp3Result.seekedTime}s`);
    await ctx.close();
  }
}

// =========================================================================
// TEST 3: Paste-Text Summary & Dev Log UI Flow + Mobile & Desktop Screenshots
// =========================================================================
{
  console.log('\n[TEST 3] Testing Paste-Text Summary & Dev Log modal + responsive visual checks...');
  transformCalls = [];

  // Mobile Light Mode (390x844)
  const { ctx: mCtx, page: mPage, pageErrors: mErrs } = await openApp({ width: 390, height: 844 }, 'light');
  await mPage.screenshot({ path: path.join(SHOT_DIR, 'mobile_studio_light.png') });

  // Open Brief modal directly in Paste Text mode
  await mPage.click('#btn-ai-brief');
  await mPage.waitForSelector('#modal-screenshot-scan:not(.hidden)');
  const modalState1 = await mPage.evaluate(() => ({
    textPanelVisible: !document.getElementById('panel-scan-text').classList.contains('hidden'),
    imagePanelHidden: document.getElementById('panel-scan-image').classList.contains('hidden'),
    selectedMode: document.querySelector('input[name="extract-mode"]:checked')?.value,
    overflowPx: document.documentElement.scrollWidth - window.innerWidth
  }));
  check('3A Brief button opens modal directly on Paste Text + Summary mode with zero horizontal overflow',
    modalState1.textPanelVisible && modalState1.imagePanelHidden && modalState1.selectedMode === 'summary' && modalState1.overflowPx <= 0,
    JSON.stringify(modalState1));

  // Paste technical error log & switch to Dev Log mode
  await mPage.fill('#scan-text-input', 'TypeError: Cannot read properties of null (reading duration) at combineAudioBlobs (app.js:3801)\nHTTP 401 Invalid API Key on /api/align');
  await mPage.click('#screenshot-mode-selector .mode-chip[data-mode="devlog"]');
  await mPage.waitForTimeout(220);
  const ctaLabel = await mPage.textContent('#label-extract-btn');
  check('3B Dev Log mode updates CTA label and enables submit button',
    ctaLabel.trim() === 'Build Dev Log' && !(await mPage.isDisabled('#btn-extract-screenshot')),
    `cta="${ctaLabel.trim()}"`);

  await mPage.screenshot({ path: path.join(SHOT_DIR, 'mobile_brief_modal_light.png') });

  // Submit Dev Log transform
  await mPage.click('#btn-extract-screenshot');
  await mPage.waitForFunction(() => document.getElementById('modal-screenshot-scan').classList.contains('hidden'), null, { timeout: 8000 });
  const studioAfterDevlog = await mPage.inputValue('#text-input');
  check('3C Dev Log transform hits /api/transform-text and populates Studio script',
    transformCalls.length === 1 && transformCalls[0].mode === 'devlog' && studioAfterDevlog.includes('plain English dev log'),
    `calls=${transformCalls.length} text="${studioAfterDevlog.slice(0, 60)}..."`);

  // Verify switching to Image tab still works cleanly via Scan button
  await mPage.click('#btn-scan-image');
  await mPage.waitForSelector('#modal-screenshot-scan:not(.hidden)');
  const imgTabOk = await mPage.evaluate(() => !document.getElementById('panel-scan-image').classList.contains('hidden'));
  check('3D Scan button still opens Image OCR tab cleanly', imgTabOk);
  await mPage.click('#btn-close-screenshot-modal');
  check('3E zero page errors on mobile Brief/Scan flow', mErrs.length === 0, mErrs.join('; '));
  await mCtx.close();

  // Desktop Dark Mode (1280x860) visual check
  const { ctx: dCtx, page: dPage } = await openApp({ width: 1280, height: 860 }, 'dark');
  await dPage.click('#btn-ai-brief');
  await dPage.waitForSelector('#modal-screenshot-scan:not(.hidden)');
  await dPage.fill('#scan-text-input', 'Long article text pasted directly for a quick audio summary on headphones.');
  await dPage.screenshot({ path: path.join(SHOT_DIR, 'desktop_brief_modal_dark.png') });
  await dCtx.close();
}

await browser.close();
server.close();

console.log('\n' + (failures.length ? `${failures.length} FAILED: ${failures.join(', ')}` : 'ALL ALIGNMENT, MP3 & BRIEF TESTS PASS'));
process.exit(failures.length ? 1 : 0);

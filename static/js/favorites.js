const STORAGE_KEY = 'nas.favorites';
const LEGACY_FAV_KEY = 'voxflow_fav_voices';
const MAX_FAVORITES = 16;

function readKeyList(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
  } catch (err) {
    return [];
  }
}

export function readFavorites() {
  const primary = readKeyList(STORAGE_KEY);
  const secondary = readKeyList(LEGACY_FAV_KEY);
  const merged = [];
  for (const id of [...primary, ...secondary]) {
    if (!merged.includes(id)) merged.push(id);
  }
  return merged;
}

export function writeFavorites(list) {
  const clean = [];
  for (const id of Array.isArray(list) ? list : []) {
    if (typeof id === 'string' && !clean.includes(id)) clean.push(id);
  }
  const capped = clean.slice(0, MAX_FAVORITES);
  const json = JSON.stringify(capped);
  try {
    localStorage.setItem(STORAGE_KEY, json);
    localStorage.setItem(LEGACY_FAV_KEY, json);
  } catch (_) {}
  return capped;
}

function matchesFavoriteId(favId, voiceId) {
  if (!favId || !voiceId) return false;
  return favId === voiceId || voiceId.startsWith(favId + '_');
}

export function isFavorite(voiceId) {
  if (!voiceId) return false;
  return readFavorites().some((favId) => favId === voiceId || voiceId.startsWith(favId + '_'));
}

export function toggleFavorite(voiceId) {
  const current = readFavorites();
  const hasExact = current.includes(voiceId);
  const hasPersona = !hasExact && current.some((favId) => voiceId.startsWith(favId + '_'));
  const next = (hasExact || hasPersona)
    ? current.filter((v) => v !== voiceId && !voiceId.startsWith(v + '_'))
    : [...current, voiceId];
  return writeFavorites(next);
}

export function renderFavorites(container, voices, currentVoiceId, onSelect) {
  if (!container) return;
  container.innerHTML = '';
  const favorites = readFavorites();
  const resolved = [];
  const seenVoiceIds = new Set();
  for (const id of favorites) {
    const v = voices.find((item) => item.id === id) || voices.find((item) => item.id && item.id.startsWith(id + '_'));
    if (v && !seenVoiceIds.has(v.id)) {
      seenVoiceIds.add(v.id);
      resolved.push({ favId: id, voice: v });
    }
  }

  if (resolved.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'favorites-empty';
    empty.textContent = 'Pin a voice to keep it here';
    container.appendChild(empty);
    return;
  }

  for (const { favId, voice } of resolved) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'favorite-chip';
    chip.dataset.voiceId = voice.id;
    chip.title = voice.name;
    const active = matchesFavoriteId(favId, currentVoiceId) || voice.id === currentVoiceId;
    chip.setAttribute('aria-pressed', active ? 'true' : 'false');
    if (active) chip.classList.add('is-active');

    const avatar = document.createElement('span');
    avatar.className = 'favorite-chip-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = (voice.name || '?').slice(0, 1).toUpperCase();

    const label = document.createElement('span');
    label.className = 'favorite-chip-label';
    label.textContent = voice.name;

    chip.appendChild(avatar);
    chip.appendChild(label);
    chip.addEventListener('click', () => onSelect(voice.id));
    container.appendChild(chip);
  }
}

const POKEMON_IMAGE_PATH = "assets/pokemon/";

let pokemonImages = {
  pikachu: "001-pikachu.png",
  charizard: "002-charizard.png",
  gengar: "003-gengar.png",
  bulbasaur: "004-bulbasaur.png"
};

async function loadPokemonImages(){
  try {
    const response = await fetch("../backend/pokemon_data.json");
    pokemonImages = await response.json();
  } catch (e) {
    console.warn("Failed to load pokemon_data.json, using local fallback object.", e);
  }
}

const CONFIG = {
  API_BASE: 'http://localhost:5000', 
  ENDPOINTS: {
    daily:  '/api/daily',
    guess:  '/api/guess',
    hint:   '/api/hint',
    reveal: '/api/reveal'
  }
};

(function(){
  "use strict";
  const MAX_HEARTS = 5;
  const BASE_REGEN_MS = 10 * 60 * 1000; 
  const META_KEY = 'pokedle_meta_v1';
  const PROGRESS_KEY_PREFIX = 'pokedle_progress_';
  
  const heartsEl        = document.getElementById('hearts');
  const regenInfoEl     = document.getElementById('regenInfo');
  const dayLabelEl      = document.getElementById('dayLabel');
  const starCountEl     = document.getElementById('starCount');
  const starsWrapEl     = document.querySelector('.stars');
  const pokeImageEl     = document.getElementById('pokeImage');
  const loadingSpinner  = document.getElementById('loadingSpinner');
  const revealNameEl    = document.getElementById('revealName');
  const maskRowEl       = document.getElementById('maskRow');
  const tilesGridEl     = document.getElementById('tilesGrid');
  const guessFormEl     = document.getElementById('guessForm');
  const guessInputEl    = document.getElementById('guessInput');
  const guessBtnEl      = document.getElementById('guessBtn');
  const hintBtnEl       = document.getElementById('hintBtn');
  const giveUpBtnEl     = document.getElementById('giveUpBtn');
  const shareBtnEl      = document.getElementById('shareBtn');
  const messageEl       = document.getElementById('message');
  const overlayEl       = document.getElementById('overlay');
  const overlayCountdownEl = document.getElementById('overlayCountdown');
  const nextPuzzleEl    = document.getElementById('nextPuzzle');
  const nextPuzzleCountdownEl = document.getElementById('nextPuzzleCountdown');
  
  const PLACEHOLDER_IMAGE = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="46" fill="none" stroke="#1B1B1B" stroke-width="6"/>
      <path d="M4 50 H96" stroke="#1B1B1B" stroke-width="6"/>
      <circle cx="50" cy="50" r="14" fill="#F4F1E0" stroke="#1B1B1B" stroke-width="6"/>
    </svg>`);

  let meta = loadMeta();
  let puzzle = null;
  let progress = null;
  let revealedMap = {};
  let roundLocked = false;
  let requestInFlight = false;

  function loadMeta(){
    try{
      const raw = localStorage.getItem(META_KEY);
      if (raw) return JSON.parse(raw);
    }catch(e){}
    return { hearts: MAX_HEARTS, regenQueue: [], stars: 0 };
  }
  
  function saveMeta(){
    try{ localStorage.setItem(META_KEY, JSON.stringify(meta)); }catch(e){}
  }

  function loadProgress(date){
    try{
      const raw = localStorage.getItem(PROGRESS_KEY_PREFIX + date);
      if (raw) return JSON.parse(raw);
    }catch(e){}
    return { guesses: [], feedbacks: [], hints: [], gameOver: false, won: false };
  }
  
  function saveProgress(){
    if (!puzzle) return;
    try{ localStorage.setItem(PROGRESS_KEY_PREFIX + puzzle.date, JSON.stringify(progress)); }catch(e){}
  }
  
  function deductLife(amount){
    meta.hearts = Math.max(0, +(meta.hearts - amount).toFixed(1));
    const duration = BASE_REGEN_MS * Math.pow(2, meta.regenQueue.length);
    meta.regenQueue.push({ amount, completesAt: Date.now() + duration, duration });
    saveMeta();
    renderHearts(true);
    renderRegenInfo();
    renderOverlay();
  }

  function tickRegen(){
    if (meta.regenQueue.length === 0) return;
    const now = Date.now();
    let changed = false;
    const stillPending = [];
    for (const item of meta.regenQueue){
      if (item.completesAt <= now){
        meta.hearts = Math.min(MAX_HEARTS, +(meta.hearts + item.amount).toFixed(1));
        changed = true;
      } else {
        stillPending.push(item);
      }
    }
    meta.regenQueue = stillPending;
    if (changed) { saveMeta(); renderHearts(false); }
    renderRegenInfo();
    renderOverlay();
  }
  setInterval(tickRegen, 1000);

  function formatDuration(ms){
    const sec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60).toString().padStart(2,'0');
    const s = Math.floor(sec % 60).toString().padStart(2,'0');
    return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
  }

  function renderHearts(justLost){
    heartsEl.innerHTML = '';
    for (let i = 0; i < MAX_HEARTS; i++){
      const heartValue = meta.hearts - i;
      let state = 'empty';
      if (heartValue >= 1) state = 'full';
      else if (heartValue >= 0.5) state = 'half';

      const svgNS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('viewBox', '0 0 32 28');
      svg.classList.add('heart-icon');
      if (justLost && i === Math.floor(meta.hearts)) svg.classList.add('lost');

      const uid = 'grad' + i;
      svg.innerHTML = `
        <defs>
          <linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="${state==='half' ? '50%' : (state==='full' ? '100%' : '0%')}" stop-color="var(--heart-red)" />
            <stop offset="${state==='half' ? '50%' : (state==='full' ? '100%' : '0%')}" stop-color="var(--heart-empty)" />
          </linearGradient>
        </defs>
        <path d="M16 27 C16 27 2 18 2 9.5 C2 4.5 6 1 10.2 1 C13 1 15 2.5 16 4.8 C17 2.5 19 1 21.8 1 C26 1 30 4.5 30 9.5 C30 18 16 27 16 27 Z"
          fill="url(#${uid})" stroke="#1a1a1a" stroke-width="1.5"/>
      `;
      heartsEl.appendChild(svg);
    }
  }

  function renderRegenInfo(){
    if (meta.regenQueue.length === 0){
      regenInfoEl.textContent = meta.hearts >= MAX_HEARTS ? 'FULL HEALTH' : '';
      return;
    }
    const soonest = meta.regenQueue.reduce((a,b) => a.completesAt < b.completesAt ? a : b);
    const totalPending = meta.regenQueue.reduce((sum,i) => sum + i.amount, 0);
    regenInfoEl.textContent = `+${totalPending}♥ in ${formatDuration(soonest.completesAt - Date.now())}`;
  }

  function renderOverlay(){
    if (meta.hearts <= 0){
      overlayEl.classList.remove('hidden');
      const soonest = meta.regenQueue.length ? meta.regenQueue.reduce((a,b)=> a.completesAt < b.completesAt ? a : b) : null;
      overlayCountdownEl.textContent = soonest ? formatDuration(soonest.completesAt - Date.now()) : '--:--';
      setGuessingEnabled(false);
    } else {
      overlayEl.classList.add('hidden');
      if (puzzle && !roundLocked) setGuessingEnabled(true);
    }
  }

  function tickNextPuzzleCountdown(){
    if (!roundLocked) return;
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24,0,0,0);
    nextPuzzleCountdownEl.textContent = formatDuration(midnight - now);
  }
  setInterval(tickNextPuzzleCountdown, 1000);

  async function apiGet(path){
    const res = await fetch(CONFIG.API_BASE + path);
    if (!res.ok) throw new Error(`GET ${path} failed (${res.status})`);
    return res.json();
  }
  
  async function apiPost(path, body){
    const res = await fetch(CONFIG.API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`POST ${path} failed (${res.status})`);
    return res.json();
  }

  async function loadDailyPokemonImage(){
    if(!puzzle) return;
    try {
      const data = await apiGet(`${CONFIG.ENDPOINTS.reveal}?date=${encodeURIComponent(puzzle.date)}`);
      const pokemonName = data.name.toLowerCase();
      const imageFile = pokemonImages[pokemonName];

      if(imageFile){
        pokeImageEl.src = POKEMON_IMAGE_PATH + imageFile;
        pokeImageEl.alt = "Mystery Pokémon silhouette";
        
        if (progress && progress.gameOver) {
          pokeImageEl.classList.add("revealed");
        } else {
          pokeImageEl.classList.remove("revealed");
        }
      }
    } catch(err){
      console.error("Pokémon asset image loading failed", err);
      pokeImageEl.src = PLACEHOLDER_IMAGE;
    }
  }

  async function init(){
    await loadPokemonImages();
    renderHearts(false);
    renderRegenInfo();
    setGuessingEnabled(false);
    setMessage("Loading today's Pokémon…", 'info');

    try{
      puzzle = await apiGet(CONFIG.ENDPOINTS.daily);
    } catch(e){
      setMessage('Could not reach the Pokédex server. Is the backend running?', 'wrong');
      revealNameEl.textContent = 'CONNECTION ERROR';
      return;
    }

    dayLabelEl.textContent = puzzle.date || '';
    starCountEl.textContent = meta.stars;

    progress = loadProgress(puzzle.date);
    revealedMap = {};

    pokeImageEl.src = PLACEHOLDER_IMAGE;
    pokeImageEl.classList.remove('revealed', 'wobble');

    guessInputEl.setAttribute('maxlength', String(puzzle.length));
    guessInputEl.placeholder = `${puzzle.length}-LETTER NAME`;

    progress.guesses.forEach((guess, gi) => {
      const feedback = progress.feedbacks[gi];
      renderTileRow(guess, feedback, false);
      feedback.forEach((res, i) => {
        if (res === 'correct') revealedMap[i] = guess[i];
      });
    });
    (progress.hints || []).forEach(h => { revealedMap[h.index] = h.letter; });

    buildMaskRow();

    await loadDailyPokemonImage();

    if (progress.gameOver){
      await finishRound(progress.won, true);
    } else {
      roundLocked = false;
      setMessage(`Guess today's ${puzzle.length}-letter Pokémon! ${puzzle.max_attempts - progress.guesses.length} tries left.`, 'info');
      renderOverlay();
    }
  }

  function buildMaskRow(){
    maskRowEl.innerHTML = '';
    for (let i = 0; i < puzzle.length; i++){
      const span = document.createElement('div');
      span.className = 'mask-letter';
      span.id = 'mask-' + i;
      if (revealedMap[i]){
        span.textContent = revealedMap[i].toUpperCase();
        span.classList.add('hinted');
      } else {
        span.textContent = '_';
      }
      maskRowEl.appendChild(span);
    }
  }

  function renderTileRow(guess, feedback, animate){
    const row = document.createElement('div');
    row.className = 'tile-row';
    guess.split('').forEach((letter, i) => {
      const tile = document.createElement('div');
      tile.className = 'tile ' + feedback[i] + (animate ? ' flip' : '');
      if (animate) tile.style.animationDelay = (i * 90) + 'ms';
      tile.textContent = letter;
      row.appendChild(tile);
    });
    tilesGridEl.appendChild(row);
  }

  function setGuessingEnabled(enabled){
    guessInputEl.disabled = !enabled || requestInFlight;
    guessBtnEl.disabled = !enabled || requestInFlight;
    hintBtnEl.disabled = !enabled || requestInFlight || meta.hearts < 0.5;
    giveUpBtnEl.disabled = !enabled || requestInFlight;
  }

  function setMessage(text, type){
    messageEl.textContent = text;
    messageEl.className = 'message' + (type ? ' ' + type : '');
  }

  async function finishRound(won, silent){
    roundLocked = true;
    progress.gameOver = true;
    progress.won = won;
    saveProgress();
    setGuessingEnabled(false);
    
    if (!silent){
      loadingSpinner.classList.remove('hidden');
      pokeImageEl.classList.add('loading');
    }
    try{
      const data = await apiGet(`${CONFIG.ENDPOINTS.reveal}?date=${encodeURIComponent(puzzle.date)}`);
      loadingSpinner.classList.add('hidden');
      pokeImageEl.classList.remove('loading');

      pokeImageEl.classList.add('revealed'); 
      if (!won) pokeImageEl.classList.add('wobble');
      
      revealNameEl.textContent = `#${String(data.dex_number).padStart(3,'0')} ${data.name.toUpperCase()}`;
      revealNameEl.className = 'reveal-name ' + (won ? 'correct' : 'wrong');
    } catch(e){
      loadingSpinner.classList.add('hidden');
      pokeImageEl.classList.remove('loading');
      revealNameEl.textContent = won ? 'CAUGHT!' : "TIME'S UP";
      revealNameEl.className = 'reveal-name ' + (won ? 'correct' : 'wrong');
    }

    if (!silent){
      setMessage(won ? 'Gotcha! Nice catch, trainer! ⭐' : "Better luck tomorrow, trainer.", won ? 'correct' : 'wrong');
    } else {
      setMessage(won ? "You already caught today's Pokémon!" : "You've already used today's attempts.", 'info');
    }

    nextPuzzleEl.classList.remove('hidden');
    shareBtnEl.classList.remove('hidden');
    tickNextPuzzleCountdown();
  }

  /* ============================================================
     EVENT HANDLERS
     ============================================================ */
  guessFormEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!puzzle || roundLocked || meta.hearts <= 0 || requestInFlight) return;

    const raw = guessInputEl.value.trim().toUpperCase();
    if (!raw) return;
    if (raw.length !== puzzle.length){
      setMessage(`Answer is ${puzzle.length} letters — you typed ${raw.length}.`, 'wrong');
      return;
    }
    if (!/^[A-Z]+$/.test(raw)){
      setMessage('Letters only, trainer!', 'wrong');
      return;
    }

    requestInFlight = true;
    setGuessingEnabled(false);

    try{
      const data = await apiPost(CONFIG.ENDPOINTS.guess, { date: puzzle.date, guess: raw });

      if (data.valid === false){
        setMessage(data.error || "That's not a Pokémon we recognize.", 'wrong');
        requestInFlight = false;
        setGuessingEnabled(true);
        return;
      }

      progress.guesses.push(raw);
      progress.feedbacks.push(data.feedback);
      saveProgress();
      renderTileRow(raw, data.feedback, true);

      data.feedback.forEach((res, i) => { if (res === 'correct') revealedMap[i] = raw[i]; });
      buildMaskRow();

      if (data.correct){
        meta.stars += 1;
        saveMeta();
        starCountEl.textContent = meta.stars;
        starsWrapEl.classList.remove('pop');
        void starsWrapEl.offsetWidth;
        starsWrapEl.classList.add('pop');
        requestInFlight = false;
        await finishRound(true, false);
        return;
      }

      deductLife(1);
      const attemptsLeft = typeof data.attempts_left === 'number'
        ? data.attempts_left
        : (puzzle.max_attempts - progress.guesses.length);

      if (attemptsLeft <= 0 || meta.hearts <= 0){
        requestInFlight = false;
        await finishRound(false, false);
        return;
      }

      setMessage(`Not quite. ${attemptsLeft} ${attemptsLeft === 1 ? 'try' : 'tries'} left.`, 'wrong');
      guessInputEl.value = '';
      requestInFlight = false;
      setGuessingEnabled(true);
      guessInputEl.focus();

    } catch(err){
      setMessage('Connection hiccup — try that guess again.', 'wrong');
      requestInFlight = false;
      setGuessingEnabled(true);
    }
  });

  hintBtnEl.addEventListener('click', async () => {
    if (!puzzle || roundLocked || meta.hearts < 0.5 || requestInFlight) return;

    requestInFlight = true;
    setGuessingEnabled(false);
    try {
      // Calls your backend hint endpoint, which will select a random alphabet index 
      // from the answer and send it back to the client.
      const data = await apiPost(CONFIG.ENDPOINTS.hint, { date: puzzle.date });
      
      revealedMap[data.index] = data.letter;
      progress.hints = progress.hints || [];
      progress.hints.push({ index: data.index, letter: data.letter });
      saveProgress();
      deductLife(0.5);
      buildMaskRow();
      setMessage(`Hint used — letter ${data.index + 1} is "${data.letter.toUpperCase()}".`, 'info');
    } catch(err){
      setMessage('Could not fetch a hint right now.', 'wrong');
    } finally{
      requestInFlight = false;
      setGuessingEnabled(true);
    }
  });

  giveUpBtnEl.addEventListener('click', async () => {
    if (!puzzle || roundLocked || requestInFlight) return;
    requestInFlight = true;
    setMessage('Giving up on this one…', 'info');
    await finishRound(false, false);
    requestInFlight = false;
  });

  shareBtnEl.addEventListener('click', async () => {
    if (!progress) return;
    const grid = progress.feedbacks.map(fb => fb.map(r => {
      if (r === 'correct') return '🟩';
      if (r === 'present') return '🟨';
      return '⬛';
    }).join('')).join('\n');
    const text = `Pokédle ${puzzle.date} ${progress.won ? progress.guesses.length : 'X'}/${puzzle.max_attempts}\n${grid}`;

    try{
      await navigator.clipboard.writeText(text);
      setMessage('Result copied to clipboard!', 'correct');
    } catch(e){
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try{ document.execCommand('copy'); setMessage('Result copied to clipboard!', 'correct'); }
      catch(e2){ setMessage('Copy failed — select and copy manually.', 'wrong'); }
      document.body.removeChild(ta);
    }
  });

  guessInputEl.addEventListener('input', () => {
    guessInputEl.value = guessInputEl.value.replace(/[^a-zA-Z]/g, '').toUpperCase();
  });

  init();
})();
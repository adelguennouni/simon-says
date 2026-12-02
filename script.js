const BEST_SCORE_KEY = 'simon_sequence_best_v1';
const PAD_FREQUENCIES = [329.63, 261.63, 392.0, 523.25]; // E4, C4, G4, C5

const pads = Array.from(document.querySelectorAll('.pad'));
const statusText = document.getElementById('statusText');
const levelCountEl = document.getElementById('levelCount');
const bestScoreEl = document.getElementById('bestScore');
const startBtn = document.getElementById('startBtn');

let audioCtx = null;
let sequence = [];
let playerIndex = 0;
let level = 0;
let bestScore = loadBestScore();
let isPlayingSequence = false;
let isAcceptingInput = false;
let playbackToken = 0;

bestScoreEl.textContent = bestScore;
setPadsEnabled(false);

function loadBestScore() {
    try {
        const saved = Number(localStorage.getItem(BEST_SCORE_KEY) || 0);
        return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch (e) {
        return 0;
    }
}

function saveBestScore(score) {
    try {
        localStorage.setItem(BEST_SCORE_KEY, String(score));
    } catch (e) {}
}

function ensureAudioContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) {
        audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
    return audioCtx;
}

function playTone(freq, duration = 0.28, type = 'sine') {
    try {
        const ctx = ensureAudioContext();
        if (!ctx) return;

        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + duration);
    } catch (e) {}
}

function playWrongSound() {
    playTone(130.81, 0.4, 'sawtooth');
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function setPadsEnabled(enabled) {
    pads.forEach((pad) => {
        pad.disabled = !enabled;
    });
}

async function flashPad(index, duration = 340, withSound = true) {
    const pad = pads[index];
    if (!pad) return;

    if (withSound) {
        playTone(PAD_FREQUENCIES[index], Math.min(duration / 1000, 0.35), 'sine');
    }

    pad.classList.add('lit');
    await sleep(duration);
    pad.classList.remove('lit');
}

function startGame() {
    playbackToken++;
    sequence = [];
    playerIndex = 0;
    level = 0;
    isAcceptingInput = false;
    levelCountEl.textContent = level;
    startBtn.textContent = 'إعادة البدء';
    ensureAudioContext();
    nextRound();
}

async function nextRound() {
    const currentToken = ++playbackToken;
    isPlayingSequence = true;
    isAcceptingInput = false;
    setPadsEnabled(false);
    playerIndex = 0;

    level++;
    levelCountEl.textContent = level;

    const randomPad = Math.floor(Math.random() * pads.length);
    sequence.push(randomPad);

    statusText.textContent = `شاهد التسلسل (الجولة ${level})...`;
    await sleep(450);

    const stepDuration = Math.max(190, 360 - (level - 1) * 14);
    const gapDuration = Math.max(110, 190 - (level - 1) * 8);

    for (let i = 0; i < sequence.length; i++) {
        if (currentToken !== playbackToken) return;
        await flashPad(sequence[i], stepDuration, true);
        if (currentToken !== playbackToken) return;
        await sleep(gapDuration);
    }

    if (currentToken !== playbackToken) return;
    isPlayingSequence = false;
    isAcceptingInput = true;
    setPadsEnabled(true);
    statusText.textContent = 'دورك الآن: كرر التسلسل';
}

async function handlePadClick(index) {
    if (!isAcceptingInput || isPlayingSequence) return;

    const currentToken = playbackToken;
    await flashPad(index, 220, true);
    if (currentToken !== playbackToken || !isAcceptingInput) return;

    if (index !== sequence[playerIndex]) {
        isAcceptingInput = false;
        setPadsEnabled(false);
        playWrongSound();

        const completedRounds = Math.max(0, level - 1);
        if (completedRounds > bestScore) {
            bestScore = completedRounds;
            bestScoreEl.textContent = bestScore;
            saveBestScore(bestScore);
        }

        statusText.textContent = `خطأ! وصلت إلى الجولة ${level}. اضغط "إعادة البدء" للمحاولة مجدداً.`;
        return;
    }

    playerIndex++;

    if (playerIndex === sequence.length) {
        isAcceptingInput = false;
        setPadsEnabled(false);
        statusText.textContent = 'أحسنت! استعد للجولة التالية...';
        await sleep(550);
        if (currentToken === playbackToken) {
            nextRound();
        }
    }
}

pads.forEach((pad) => {
    pad.addEventListener('click', () => {
        const index = Number(pad.dataset.index);
        handlePadClick(index);
    });
});

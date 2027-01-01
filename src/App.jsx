import { useCallback, useEffect, useRef, useState } from 'react';
import { initPortfolioApp } from './scene/main.js';
import { WindowsLayer } from './ui/windows.js';
import { PORTFOLIO_DATA } from './data/portfolio.js';
import { playBlup } from './audio/sfx.js';
import './styles/styles.css';

const DOCK_ITEMS = [
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'education', label: 'Education' },
  { id: 'skills', label: 'Skills' },
  { id: 'contact', label: 'Contact' },
];

const TRACKS = PORTFOLIO_DATA.lofiTracks ?? [];

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const containerRef = useRef(null);
  const appRef = useRef(null);
  const toastTimerRef = useRef(null);

  const audioRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const mediaSourceRef = useRef(null);
  const synthRef = useRef(null);
  const eqBarsRef = useRef([]);
  const winampDragRef = useRef(null);
  const autoplayPendingRef = useRef(false);

  const [activeWindow, setActiveWindow] = useState(null);
  const [nightMode, setNightMode] = useState(false);
  const [toast, setToast] = useState('');

  // Winamp state (encendido por defecto)
  const [winampMinimized, setWinampMinimized] = useState(false);
  const [winampPos, setWinampPos] = useState({ x: 20, y: null });
  const [trackIndex, setTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [usingSynth, setUsingSynth] = useState(false);
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);

  const currentTrack = TRACKS[trackIndex] ?? { id: 'default', title: 'Lofi Study Loop', file: './audio/track-1.mp3' };

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2400);
  }, []);

  const ensureAudioGraph = useCallback(() => {
    if (audioCtxRef.current) {
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    const ctx = new Ctx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 32;
    analyser.connect(ctx.destination);
    audioCtxRef.current = ctx;
    analyserRef.current = analyser;
    return ctx;
  }, []);

  const stopSynth = useCallback(() => {
    const s = synthRef.current;
    if (!s) return;
    clearInterval(s.timer);
    s.oscs.forEach((o) => {
      try { o.stop(); } catch {}
    });
    try { s.master.disconnect(); } catch {}
    synthRef.current = null;
  }, []);

  const startSynth = useCallback((vol) => {
    stopSynth();
    const ctx = ensureAudioGraph();
    if (!ctx || !analyserRef.current || ctx.state === 'suspended') return false;
    const master = ctx.createGain();
    master.gain.value = vol * 0.09;
    master.connect(analyserRef.current);

    const chords = [
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 349.23],
      [164.81, 196.0, 246.94, 293.66],
    ];
    let stepIdx = 0;
    const oscs = chords[0].map((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(master);
      osc.start();
      return osc;
    });
    const timer = setInterval(() => {
      stepIdx = (stepIdx + 1) % chords.length;
      const now = ctx.currentTime;
      oscs.forEach((osc, i) => osc.frequency.setTargetAtTime(chords[stepIdx][i], now, 0.25));
    }, 2400);

    synthRef.current = { master, oscs, timer };
    setUsingSynth(true);
    return true;
  }, [ensureAudioGraph, stopSynth]);

  const playTrack = useCallback(async (idx, { fromAutoplay = false } = {}) => {
    const target = TRACKS[idx] ?? currentTrack;
    stopSynth();
    setUsingSynth(false);

    if (!audioRef.current) {
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.muted = false;
      el.volume = 0.5;
      audioRef.current = el;
    }
    const audio = audioRef.current;
    audio.muted = false;
    audio.volume = volume;
    const targetUrl = new URL(target.file, window.location.href).href;
    if (audio.src !== targetUrl) {
      audio.src = target.file;
      setElapsed(0);
      setDuration(0);
    }

    try {
      await audio.play();
      autoplayPendingRef.current = false;
      setIsPlaying(true);
      setUsingSynth(false);

      // Conectar AnalyserNode solo cuando AudioContext esté 'running' para no silenciar el <audio>
      const ctx = ensureAudioGraph();
      if (ctx) {
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        if (ctx.state === 'running' && analyserRef.current && !mediaSourceRef.current) {
          try {
            const src = ctx.createMediaElementSource(audio);
            src.connect(analyserRef.current);
            mediaSourceRef.current = src;
          } catch {
            // Fallback sin AnalyserNode sobre MediaElement
          }
        }
      }
    } catch {
      const ctx = ensureAudioGraph();
      if (ctx?.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      if (!fromAutoplay && startSynth(volume)) {
        autoplayPendingRef.current = false;
        setIsPlaying(true);
      } else {
        autoplayPendingRef.current = true;
        setIsPlaying(false);
        if (fromAutoplay) {
          showToast('Click or press a key to start Lofi');
        }
      }
    }
  }, [currentTrack, ensureAudioGraph, showToast, startSynth, stopSynth, volume]);

  const stopAudio = useCallback(() => {
    autoplayPendingRef.current = false;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    stopSynth();
    setIsPlaying(false);
    setElapsed(0);
  }, [stopSynth]);

  const togglePlayPause = useCallback(async () => {
    if (isPlaying) {
      autoplayPendingRef.current = false;
      audioRef.current?.pause();
      stopSynth();
      setIsPlaying(false);
      showToast('Audio muted');
      return;
    }
    await playTrack(trackIndex);
  }, [isPlaying, playTrack, showToast, stopSynth, trackIndex]);

  const selectTrack = useCallback((idx) => {
    const next = (idx + TRACKS.length) % Math.max(TRACKS.length, 1);
    setTrackIndex(next);
    if (isPlaying) {
      playTrack(next);
    } else {
      setElapsed(0);
      setDuration(0);
    }
  }, [isPlaying, playTrack]);

  const toggleRef = useRef(togglePlayPause);
  toggleRef.current = togglePlayPause;

  // Intentar autoplay al cargar y reanudar en el primer gesto si el navegador lo bloquea
  useEffect(() => {
    playTrack(0, { fromAutoplay: true });
    const resumeOnGesture = (e) => {
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      if (!autoplayPendingRef.current) return;
      if (e.target?.closest?.('.winamp-transport, .winamp-pl-item')) return;
      autoplayPendingRef.current = false;
      playTrack(trackIndex);
    };
    window.addEventListener('pointerdown', resumeOnGesture, { capture: true });
    window.addEventListener('click', resumeOnGesture, { capture: true });
    window.addEventListener('keydown', resumeOnGesture, { capture: true });
    return () => {
      window.removeEventListener('pointerdown', resumeOnGesture, { capture: true });
      window.removeEventListener('click', resumeOnGesture, { capture: true });
      window.removeEventListener('keydown', resumeOnGesture, { capture: true });
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
    if (synthRef.current?.master) synthRef.current.master.gain.value = volume * 0.09;
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    const onTime = () => setElapsed(audio.currentTime || 0);
    const onMeta = () => setDuration(audio.duration || 0);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
    };
  }, [isPlaying, trackIndex]);

  useEffect(() => {
    if (!isPlaying || !usingSynth) return undefined;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [isPlaying, usingSynth]);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (!isPlaying || reduced) {
      eqBarsRef.current.forEach((bar) => {
        if (bar) bar.style.height = '4px';
      });
      return undefined;
    }
    let raf = 0;
    const data = new Uint8Array(16);
    const tick = (now) => {
      const analyser = analyserRef.current;
      let hasSignal = false;
      if (analyser && mediaSourceRef.current) {
        analyser.getByteFrequencyData(data);
        hasSignal = data.some((v) => v > 0);
      } else if (analyser && usingSynth) {
        analyser.getByteFrequencyData(data);
        hasSignal = data.some((v) => v > 0);
      }
      eqBarsRef.current.forEach((bar, i) => {
        if (!bar) return;
        const v = hasSignal
          ? (data[(i * 2) % data.length] || 0) / 255
          : 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.006 + i * 0.9));
        bar.style.height = `${Math.max(4, Math.round(v * 18))}px`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  useEffect(() => {
    const onMove = (e) => {
      const d = winampDragRef.current;
      if (!d) return;
      const nx = Math.max(8, Math.min(window.innerWidth - 310, d.origX + (e.clientX - d.startX)));
      const ny = Math.max(8, Math.min(window.innerHeight - 160, d.origY + (e.clientY - d.startY)));
      setWinampPos({ x: nx, y: ny });
    };
    const onUp = () => { winampDragRef.current = null; };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  // Parallax suave para el fondo blanco/rosa
  useEffect(() => {
    const el = containerRef.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return undefined;
    const onPointerMove = (e) => {
      const px = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
      const py = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight) * 2 - 1));
      el.style.setProperty('--px', px.toFixed(3));
      el.style.setProperty('--py', py.toFixed(3));
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  // Efecto de sonido "blup" discreto en cada clic de botón o enlace
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const onUiClick = (e) => {
      if (e.target.closest('button, a')) {
        playBlup(1);
      }
    };
    el.addEventListener('click', onUiClick);
    return () => el.removeEventListener('click', onUiClick);
  }, []);

  useEffect(() => {
    const app = initPortfolioApp(containerRef.current, {
      onNightModeChange: (isNight) => setNightMode(isNight),
      onToast: showToast,
      onToggleAudio: () => toggleRef.current?.(),
    });
    appRef.current = app;
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      audioRef.current?.pause();
      stopSynth();
      audioCtxRef.current?.close().catch(() => {});
      app.dispose();
    };
  }, [showToast, stopSynth]);

  const progressPct = duration > 0 ? Math.min(100, (elapsed / duration) * 100) : isPlaying ? ((elapsed % 60) / 60) * 100 : 0;

  return (
    <div
      ref={containerRef}
      className={`stage${nightMode ? ' is-night' : ''}`}
      data-active-window={activeWindow ?? ''}
    >
      <div className="bg-parallax" aria-hidden="true">
        <div className="bg-ambient" />
        <svg className="bg-ribbons" viewBox="0 0 1440 900" preserveAspectRatio="none">
          <path
            d="M-80 210 C 260 90, 560 350, 920 190 C 1180 75, 1340 240, 1540 160"
            className="bg-ribbon-line bg-ribbon-1"
          />
          <path
            d="M-60 660 C 310 520, 640 780, 1020 610 C 1240 510, 1380 650, 1520 590"
            className="bg-ribbon-line bg-ribbon-2"
          />
          <path
            d="M-40 420 C 340 520, 680 260, 1080 410 C 1280 485, 1400 370, 1520 430"
            className="bg-ribbon-line bg-ribbon-3"
          />
        </svg>
      </div>

      <div id="ui-tooltip" role="tooltip" />

      <div className="corner-actions-left">
        <button
          type="button"
          className={`corner-pill${activeWindow === 'cv' ? ' is-active' : ''}`}
          aria-label="Open CV.pdf"
          title="Open CV.pdf"
          onClick={() => appRef.current?.openWindow('cv')}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="8" y1="13" x2="16" y2="13" />
            <line x1="8" y1="17" x2="13" y2="17" />
          </svg>
          <span>CV</span>
        </button>

        <button
          type="button"
          className={`corner-pill${activeWindow === 'updates' ? ' is-active' : ''}`}
          aria-label="Open Updates Log"
          title="Updates / Log"
          onClick={() => appRef.current?.openWindow('updates')}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
            <path d="M4 5h16v14H4z" />
            <line x1="8" y1="9" x2="16" y2="9" />
            <line x1="8" y1="13" x2="16" y2="13" />
            <line x1="8" y1="17" x2="12" y2="17" />
          </svg>
          <span>Updates</span>
        </button>
      </div>

      <button
        type="button"
        className={`corner-pill corner-theme${nightMode ? ' is-night' : ''}`}
        aria-pressed={nightMode}
        onClick={() => appRef.current?.toggleNightMode()}
      >
        {nightMode ? 'Día' : 'Noche'}
      </button>

      {toast ? (
        <div id="ui-toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}

      <WindowsLayer onActiveChange={setActiveWindow} />

      {winampMinimized ? (
        <button
          type="button"
          className={`winamp-mini-pill${isPlaying ? ' is-playing' : ''}`}
          onClick={() => setWinampMinimized(false)}
          aria-label="Restore Winamp player"
        >
          <span className="winamp-dot" />
          <span>{isPlaying ? `${currentTrack.title}` : 'WINAMP · Muted'}</span>
        </button>
      ) : (
        <aside
          className={`winamp-popup${isPlaying ? ' is-playing' : ''}`}
          style={
            winampPos.y === null
              ? { left: `${winampPos.x}px`, bottom: '22px' }
              : { left: `${winampPos.x}px`, top: `${winampPos.y}px` }
          }
          aria-label="Winamp Lofi Player"
        >
          <header
            className="winamp-titlebar"
            onPointerDown={(e) => {
              if (e.target.closest('button')) return;
              const rect = e.currentTarget.parentElement.getBoundingClientRect();
              winampDragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                origX: rect.left,
                origY: rect.top,
              };
            }}
          >
            <span className="winamp-title">WINAMP // LOFI.EXE</span>
            <button
              type="button"
              className="winamp-min-btn"
              aria-label="Minimize Winamp"
              onClick={() => setWinampMinimized(true)}
            >
              −
            </button>
          </header>

          <div className="winamp-screen">
            <div className="winamp-screen-top">
              <span className="winamp-time">{formatTime(elapsed)}</span>
              <div className="winamp-eq" aria-hidden="true">
                {Array.from({ length: 8 }, (_, i) => (
                  <span key={i} ref={(el) => { eqBarsRef.current[i] = el; }} />
                ))}
              </div>
              <span className="winamp-status-badge">
                {usingSynth ? 'SYNTH' : isPlaying ? 'MP3' : 'MUTED'}
              </span>
            </div>

            <div className="winamp-track-name" title={currentTrack.title}>
              {`${trackIndex + 1}. ${currentTrack.title}`}
            </div>

            <div className="winamp-specs">
              <span>STEREO</span>
              <span>44kHz</span>
              <span>LOFI</span>
            </div>

            <div className="winamp-progress" aria-hidden="true">
              <div className="winamp-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          <div className="winamp-controls-row">
            <div className="winamp-transport">
              <button type="button" aria-label="Previous track" onClick={() => selectTrack(trackIndex - 1)}>
                ◀◀
              </button>
              <button type="button" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={togglePlayPause}>
                {isPlaying ? '❚❚' : '▶'}
              </button>
              <button type="button" aria-label="Stop" onClick={stopAudio}>
                ■
              </button>
              <button type="button" aria-label="Next track" onClick={() => selectTrack(trackIndex + 1)}>
                ▶▶
              </button>
            </div>

            <input
              type="range"
              className="winamp-volume"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              aria-label="Volume"
              onChange={(e) => setVolume(Number(e.target.value))}
            />

            <button
              type="button"
              className={`winamp-pl-btn${playlistOpen ? ' is-open' : ''}`}
              onClick={() => setPlaylistOpen((v) => !v)}
            >
              PL
            </button>
          </div>

          {playlistOpen ? (
            <div className="winamp-playlist" role="listbox" aria-label="Lofi playlist">
              {TRACKS.map((t, i) => (
                <button
                  key={t.id}
                  type="button"
                  role="option"
                  aria-selected={i === trackIndex}
                  className={`winamp-pl-item${i === trackIndex ? ' is-selected' : ''}`}
                  onClick={() => {
                    setTrackIndex(i);
                    playTrack(i);
                  }}
                >
                  {`${i + 1}. ${t.title}`}
                </button>
              ))}
            </div>
          ) : null}
        </aside>
      )}

      <nav id="ui-hud" aria-label="Portfolio dock">
        <button
          type="button"
          className="dock-arrow"
          aria-label="Previous"
          onClick={() => appRef.current?.step(-1)}
        >
          ‹
        </button>

        {DOCK_ITEMS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={`dock-item${activeWindow === id ? ' is-active' : ''}`}
            aria-pressed={activeWindow === id}
            onClick={() => appRef.current?.openWindow(id)}
          >
            {label}
          </button>
        ))}

        <button
          type="button"
          className="dock-arrow"
          aria-label="Next"
          onClick={() => appRef.current?.step(1)}
        >
          ›
        </button>
      </nav>
    </div>
  );
}

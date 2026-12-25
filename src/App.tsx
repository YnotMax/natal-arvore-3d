import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import christmasSongUrl from '../song/tunetank-jingle-bells-348411.mp3';
import { CodeTerminalPanel } from './components/CodeTerminalPanel';
import { ControlBar } from './components/ControlBar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SceneCanvas, type SceneCanvasHandle } from './components/SceneCanvas';
import {
  fetchTreeNames,
  sanitizeVisitorName,
  submitTreeName,
  subscribeTreeNames,
  validateVisitorName,
  type TreeNameEntry,
} from './lib/supabaseNames';
import type { ExperiencePhase } from './scene/ChoreographyClock';
import type { ChoreographyUiUpdate } from './scene/TreeSceneController';
import type { MotifMode, SceneControlState } from './types';

const MOTIF_ORDER: MotifMode[] = [
  'none',
  'fairy',
  'reindeer',
  'snowflake',
  'bell',
  'santa',
  'sleigh',
];
const DEFAULT_VOLUME = 0.7;

let sharedAudio: HTMLAudioElement | null = null;
function getBackgroundAudio(): HTMLAudioElement {
  if (!sharedAudio) {
    sharedAudio = new Audio(christmasSongUrl);
    sharedAudio.loop = true;
    sharedAudio.volume = DEFAULT_VOLUME;
    sharedAudio.preload = 'auto';
  }
  return sharedAudio;
}

function readQueryName(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('nome');
    return raw ? sanitizeVisitorName(raw) : '';
  } catch {
    return '';
  }
}

export function App() {
  const sceneRef = useRef<SceneCanvasHandle>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const liveToastTimerRef = useRef<number | null>(null);

  const [controlState, setControlState] = useState<SceneControlState>({
    isScattered: false,
    theme: 'classic',
    motif: 'fairy',
    showSnow: true,
    showMeteors: true,
  });

  const [phase, setPhase] = useState<ExperiencePhase>('gift');
  const [snowTextProgress, setSnowTextProgress] = useState(0);
  const [controlsReady, setControlsReady] = useState(false);

  const [isAudioOn, setIsAudioOn] = useState(false);
  const [volume, setVolume] = useState(DEFAULT_VOLUME);

  const [isUiHidden, setIsUiHidden] = useState(false);
  const [hideCountdown, setHideCountdown] = useState(0);

  // Names state (Supabase + Realtime + local fallback)
  const [names, setNames] = useState<TreeNameEntry[]>([]);
  const [namesSource, setNamesSource] = useState<'supabase' | 'local'>('local');
  const [visitorName, setVisitorName] = useState<string>(() => readQueryName());
  const [introNameInput, setIntroNameInput] = useState<string>(() => readQueryName());
  const [introError, setIntroError] = useState<string | null>(null);
  const [isSubmittingName, setIsSubmittingName] = useState(false);

  // Names wall modal (for viewing everyone & adding another name later)
  const [isNamesModalOpen, setIsNamesModalOpen] = useState(false);
  const [modalNameInput, setModalNameInput] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [liveToast, setLiveToast] = useState<string | null>(null);
  const [isCodePanelOpen, setIsCodePanelOpen] = useState(true);
  const [justShared, setJustShared] = useState(false);

  const isUiHiddenRef = useRef(isUiHidden);
  useEffect(() => {
    isUiHiddenRef.current = isUiHidden;
  }, [isUiHidden]);

  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const showLiveToast = useCallback((msg: string) => {
    setLiveToast(msg);
    if (liveToastTimerRef.current !== null) {
      window.clearTimeout(liveToastTimerRef.current);
    }
    liveToastTimerRef.current = window.setTimeout(() => {
      setLiveToast(null);
      liveToastTimerRef.current = null;
    }, 3600);
  }, []);

  // Load names from Supabase (or local fallback) & subscribe to Realtime inserts
  useEffect(() => {
    let active = true;
    void fetchTreeNames().then(({ entries, source }) => {
      if (!active) return;
      setNames(entries);
      setNamesSource(source);
    });

    const unsubscribe = subscribeTreeNames((incoming) => {
      setNames((prev) => {
        if (prev.some((e) => e.id === incoming.id || e.nome.toLowerCase() === incoming.nome.toLowerCase())) {
          return prev;
        }
        return [...prev, incoming];
      });
      sceneRef.current?.celebrateNewName();
      showLiveToast(`✨ ${incoming.nome} acabou de colocar o nome na árvore!`);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [showLiveToast]);

  const clearCountdownTimer = useCallback(() => {
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  }, []);

  const startMusicOnGesture = useCallback((vol: number) => {
    const audio = getBackgroundAudio();
    audio.muted = false;
    audio.volume = vol;
    void audio
      .play()
      .then(() => {
        setIsAudioOn(true);
      })
      .catch(() => {
        setIsAudioOn(false);
      });
  }, []);

  const launchGiftOpening = useCallback(
    async (rawName: string, skipSaveIfQueryOnly = false) => {
      if (phaseRef.current !== 'gift') return;

      const trimmed = sanitizeVisitorName(rawName);
      if (trimmed.length > 0) {
        const check = validateVisitorName(trimmed);
        if (!check.ok) {
          setIntroError(check.error);
          return;
        }
      }

      setIntroError(null);
      startMusicOnGesture(volume);
      sceneRef.current?.openGift();

      if (trimmed.length > 0) {
        setVisitorName(trimmed);
        if (!skipSaveIfQueryOnly) {
          setIsSubmittingName(true);
          try {
            const { entry, source } = await submitTreeName(trimmed);
            setNamesSource(source);
            setNames((prev) =>
              prev.some((e) => e.nome.toLowerCase() === entry.nome.toLowerCase())
                ? prev
                : [...prev, entry],
            );
          } catch {
            // Keep opening smooth even if network hiccups
          } finally {
            setIsSubmittingName(false);
          }
        }
      }
    },
    [startMusicOnGesture, volume],
  );

  const handleIntroSubmit = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const queryName = readQueryName();
      const isUnchangedQuery =
        Boolean(queryName) && queryName.toLowerCase() === sanitizeVisitorName(introNameInput).toLowerCase();
      void launchGiftOpening(introNameInput, isUnchangedQuery);
    },
    [introNameInput, launchGiftOpening],
  );

  const handleModalAddName = useCallback(
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const check = validateVisitorName(modalNameInput);
      if (!check.ok) {
        setModalError(check.error);
        return;
      }

      setModalError(null);
      setIsSubmittingName(true);
      try {
        const { entry, source } = await submitTreeName(check.value);
        setNamesSource(source);
        setVisitorName(entry.nome);
        setNames((prev) =>
          prev.some((item) => item.nome.toLowerCase() === entry.nome.toLowerCase())
            ? prev
            : [...prev, entry],
        );
        setModalNameInput('');
        setIsNamesModalOpen(false);
        sceneRef.current?.celebrateNewName();
        showLiveToast(`🎄 ${entry.nome} agora faz parte da árvore!`);
      } catch (err) {
        setModalError(err instanceof Error ? err.message : 'Não consegui salvar agora.');
      } finally {
        setIsSubmittingName(false);
      }
    },
    [modalNameInput, showLiveToast],
  );

  const handleToggleAudio = useCallback(() => {
    const audio = getBackgroundAudio();
    if (audio.paused || audio.muted) {
      audio.muted = false;
      const nextVol = volume <= 0.01 ? DEFAULT_VOLUME : volume;
      setVolume(nextVol);
      audio.volume = nextVol;
      void audio
        .play()
        .then(() => setIsAudioOn(true))
        .catch(() => setIsAudioOn(false));
    } else {
      audio.pause();
      setIsAudioOn(false);
    }
  }, [volume]);

  const handleVolumeChange = useCallback((nextVolume: number) => {
    const clamped = Math.max(0, Math.min(1, nextVolume));
    setVolume(clamped);
    const audio = getBackgroundAudio();
    audio.volume = clamped;
    if (clamped <= 0.005) {
      audio.muted = true;
      setIsAudioOn(false);
    } else {
      audio.muted = false;
      if (audio.paused && phaseRef.current !== 'gift') {
        void audio
          .play()
          .then(() => setIsAudioOn(true))
          .catch(() => {});
      } else {
        setIsAudioOn(!audio.paused);
      }
    }
  }, []);

  const audioProvider = useCallback(() => {
    const audio = sharedAudio;
    if (!audio) return { currentTime: 0, isPlaying: false, element: null };
    return {
      currentTime: audio.currentTime,
      isPlaying: !audio.paused && !audio.muted && audio.volume > 0,
      element: audio,
    };
  }, []);

  const handleChoreographyChange = useCallback((update: ChoreographyUiUpdate) => {
    setPhase(update.phase);
    setSnowTextProgress(update.snowTextProgress);
    setControlsReady(update.showControls);
  }, []);

  const handleToggleScatter = useCallback(() => {
    setControlState((prev) => ({ ...prev, isScattered: !prev.isScattered }));
  }, []);

  const handleCycleMotif = useCallback(() => {
    setControlState((prev) => {
      const idx = MOTIF_ORDER.indexOf(prev.motif);
      const nextMotif = MOTIF_ORDER[(idx + 1) % MOTIF_ORDER.length];
      return { ...prev, motif: nextMotif };
    });
  }, []);

  const handleToggleSnow = useCallback(() => {
    setControlState((prev) => ({ ...prev, showSnow: !prev.showSnow }));
  }, []);

  const handleToggleMeteors = useCallback(() => {
    setControlState((prev) => ({ ...prev, showMeteors: !prev.showMeteors }));
  }, []);

  const handleTriggerFirework = useCallback(() => {
    sceneRef.current?.triggerFirework();
  }, []);

  const handleShare = useCallback(async () => {
    const shareUrl = window.location.origin + window.location.pathname;
    const text =
      'Fiz uma árvore de Natal 3D em código! 🎄✨ Abre o presente, coloca teu nome na árvore e vê a surpresa com som ligado:';
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Feliz Natal e Próspero 2027 · por Tony Max 🎄',
          text,
          url: shareUrl,
        });
        return;
      }
    } catch {
      // Fall back to clipboard copy if user cancels or share fails
    }

    try {
      await navigator.clipboard.writeText(`${text} ${shareUrl}`);
      setJustShared(true);
      window.setTimeout(() => setJustShared(false), 1800);
      showLiveToast('🔗 Link copiado! Só colar no WhatsApp.');
    } catch {
      showLiveToast('Copie o link da barra do navegador para compartilhar!');
    }
  }, [showLiveToast]);

  const hideUi = useCallback(() => {
    clearCountdownTimer();
    setIsUiHidden(true);
    setHideCountdown(5);

    countdownIntervalRef.current = window.setInterval(() => {
      setHideCountdown((prev) => {
        if (prev <= 1) {
          clearCountdownTimer();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [clearCountdownTimer]);

  const showUi = useCallback(() => {
    clearCountdownTimer();
    setIsUiHidden(false);
    setHideCountdown(0);
  }, [clearCountdownTimer]);

  const handleCanvasTap = useCallback(() => {
    if (phaseRef.current === 'gift') {
      return true;
    }
    if (isUiHiddenRef.current) {
      showUi();
      return true;
    }
    return false;
  }, [showUi]);

  useEffect(() => {
    return () => {
      clearCountdownTimer();
      if (liveToastTimerRef.current !== null) {
        window.clearTimeout(liveToastTimerRef.current);
      }
    };
  }, [clearCountdownTimer]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (phaseRef.current === 'gift') return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleScatter();
      } else if (e.key === 'r' || e.key === 'R' || e.key === 'm' || e.key === 'M') {
        handleCycleMotif();
      } else if (e.key === 's' || e.key === 'S') {
        handleToggleSnow();
      } else if (e.key === 'c' || e.key === 'C') {
        handleToggleMeteors();
      } else if (e.key === 'f' || e.key === 'F') {
        handleTriggerFirework();
      } else if (e.key === 'a' || e.key === 'A') {
        handleToggleAudio();
      } else if (e.key === 'h' || e.key === 'H') {
        if (isUiHiddenRef.current) {
          showUi();
        } else {
          hideUi();
        }
      } else if (e.key === 'Escape') {
        if (isNamesModalOpen) setIsNamesModalOpen(false);
        else if (isUiHiddenRef.current) showUi();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleToggleScatter,
    handleCycleMotif,
    handleToggleSnow,
    handleToggleMeteors,
    handleTriggerFirework,
    handleToggleAudio,
    hideUi,
    showUi,
    isNamesModalOpen,
  ]);

  const snowGreeting = visitorName
    ? `FELIZ NATAL, ${visitorName.toUpperCase()}`
    : 'FELIZ NATAL';
  const revealedChars = Math.round(snowTextProgress * snowGreeting.length);
  const showWishCard = snowTextProgress >= 0.85 && !isUiHidden;

  return (
    <ErrorBoundary>
      <main className="app-shell">
        <SceneCanvas
          ref={sceneRef}
          controlState={controlState}
          names={names}
          highlightName={visitorName || null}
          onCanvasTap={handleCanvasTap}
          audioProvider={audioProvider}
          onChoreographyChange={handleChoreographyChange}
        />

        {phase === 'gift' && (
          <div className="gift-intro-overlay">
            <form className="gift-intro-card" onSubmit={handleIntroSubmit}>
              <span className="gift-intro-badge">
                ✨ feito com código por Tony Max · @tony_max_silva
              </span>
              <p className="gift-intro-title">
                Coloca teu nome pra entrar na minha árvore de Natal e Ano Novo
              </p>

              <div className="gift-intro-form-row">
                <input
                  type="text"
                  maxLength={24}
                  value={introNameInput}
                  onChange={(e) => {
                    setIntroNameInput(e.target.value);
                    if (introError) setIntroError(null);
                  }}
                  placeholder="digita teu nome..."
                  className="gift-name-input"
                  aria-label="Seu nome para colocar na árvore"
                  autoComplete="given-name"
                />
                <button
                  type="submit"
                  className="gift-intro-cta"
                  disabled={isSubmittingName}
                >
                  abrir presente 🎁
                </button>
              </div>

              {introError && <p className="gift-intro-error">{introError}</p>}

              <span className="gift-intro-sub">
                seu nome fica guardado na árvore · som inicia em 70%
              </span>
            </form>
          </div>
        )}

        {revealedChars > 0 && (
          <header className="snow-greeting-wrap" aria-live="polite">
            <h1 className="snow-greeting-text">
              {Array.from(snowGreeting).map((ch, idx) => (
                <span
                  key={`${idx}-${ch}`}
                  className={
                    idx < revealedChars
                      ? 'snow-greeting-char snow-greeting-char--visible'
                      : 'snow-greeting-char'
                  }
                >
                  {ch === ' ' ? '\u00A0' : ch}
                </span>
              ))}
            </h1>
            {showWishCard && (
              <p className="snow-wish-message">
                Que o teu Natal seja iluminado e que 2027 venha cheio de paz, saúde e grandes conquistas! ✨
                <span className="snow-wish-author"> — Feito com código por Tony Max (@tony_max_silva)</span>
              </p>
            )}
          </header>
        )}

        {liveToast && (
          <div className="live-name-toast" role="status" aria-live="polite">
            {liveToast}
          </div>
        )}

        {controlsReady && !isUiHidden && (
          <CodeTerminalPanel
            names={names}
            visitorName={visitorName}
            isOpen={isCodePanelOpen}
            onToggle={() => setIsCodePanelOpen((v) => !v)}
            source={namesSource}
          />
        )}

        {controlsReady && (
          <ControlBar
            state={controlState}
            isAudioOn={isAudioOn}
            volume={volume}
            namesCount={names.length}
            isHidden={isUiHidden}
            hideCountdown={hideCountdown}
            onToggleScatter={handleToggleScatter}
            onCycleMotif={handleCycleMotif}
            onToggleSnow={handleToggleSnow}
            onToggleMeteors={handleToggleMeteors}
            onTriggerFirework={handleTriggerFirework}
            onToggleAudio={handleToggleAudio}
            onVolumeChange={handleVolumeChange}
            onOpenNamesModal={() => setIsNamesModalOpen(true)}
            onShare={() => {
              void handleShare();
            }}
            justShared={justShared}
            onHideUi={hideUi}
          />
        )}

        {controlsReady && !isUiHidden && (
          <footer className="mit-credits">
            feito com código por Tony Max · base MIT:{' '}
            <a
              href="https://github.com/viochris/ascii-christmas-tree-3d"
              target="_blank"
              rel="noreferrer"
            >
              ascii-christmas-tree-3d
            </a>{' '}
            &amp;{' '}
            <a
              href="https://github.com/Acrelate/NoelGreetings"
              target="_blank"
              rel="noreferrer"
            >
              NoelGreetings
            </a>
          </footer>
        )}

        {isNamesModalOpen && (
          <div
            className="names-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Nomes na árvore de Natal"
            onClick={() => setIsNamesModalOpen(false)}
          >
            <div className="names-modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="names-modal-header">
                <h2>🎄 Quem já tá na árvore ({names.length})</h2>
                <button
                  type="button"
                  className="names-modal-close"
                  onClick={() => setIsNamesModalOpen(false)}
                  aria-label="Fechar"
                >
                  ✕
                </button>
              </div>

              <form className="names-modal-form" onSubmit={handleModalAddName}>
                <input
                  type="text"
                  maxLength={24}
                  value={modalNameInput}
                  onChange={(e) => {
                    setModalNameInput(e.target.value);
                    if (modalError) setModalError(null);
                  }}
                  placeholder="colocar teu nome na árvore..."
                  className="gift-name-input"
                  aria-label="Novo nome para a árvore"
                />
                <button type="submit" className="gift-intro-cta" disabled={isSubmittingName}>
                  colocar ✨
                </button>
              </form>
              {modalError && <p className="gift-intro-error">{modalError}</p>}

              <div className="names-chips-list">
                {names.map((entry) => (
                  <span
                    key={entry.id}
                    className={`name-chip ${
                      visitorName &&
                      entry.nome.toLowerCase() === visitorName.toLowerCase()
                        ? 'name-chip--highlight'
                        : ''
                    }`}
                    style={{ borderColor: entry.cor }}
                  >
                    <span className="name-chip-dot" style={{ backgroundColor: entry.cor }} />
                    {entry.nome}
                  </span>
                ))}
              </div>

              <p className="names-modal-foot">
                {namesSource === 'supabase'
                  ? '● conectado ao mural ao vivo · todos que abrirem o link veem teu nome'
                  : '○ modo local (conecte o Supabase no .env.local para salvar para todos)'}
              </p>
            </div>
          </div>
        )}
      </main>
    </ErrorBoundary>
  );
}

export default App;

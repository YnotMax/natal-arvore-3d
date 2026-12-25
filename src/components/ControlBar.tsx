import React from 'react';
import type { MotifMode, SceneControlState } from '../types';

interface ControlBarProps {
  state: SceneControlState;
  isAudioOn: boolean;
  volume: number;
  namesCount: number;
  isHidden: boolean;
  hideCountdown: number;
  onToggleScatter: () => void;
  onCycleMotif: () => void;
  onToggleSnow: () => void;
  onToggleMeteors: () => void;
  onTriggerFirework: () => void;
  onToggleAudio: () => void;
  onVolumeChange: (nextVolume: number) => void;
  onOpenNamesModal: () => void;
  onShare: () => void;
  justShared: boolean;
  onHideUi: () => void;
}

const MOTIF_LABELS: Record<MotifMode, string> = {
  none: 'Enfeite',
  fairy: 'Fada',
  reindeer: 'Rena',
  snowflake: 'Floco',
  bell: 'Sino',
  santa: 'Noel',
  sleigh: 'Trenó',
};

function MotifIcon({ motif }: { motif: MotifMode }) {
  if (motif === 'santa') {
    return (
      <>
        <path d="M5 13c0-4 3.1-7 7-7s7 3 7 7" />
        <path d="M4 13h16" />
        <circle cx="17.5" cy="7.5" r="1.5" />
        <path d="M7.5 14c0 3.5 2 6 4.5 6s4.5-2.5 4.5-6" />
      </>
    );
  }
  if (motif === 'fairy') {
    return (
      <>
        <circle cx="12" cy="7" r="2" />
        <path d="M12 9v8" />
        <path d="M9.5 14 12 11l2.5 3" />
        <path d="M12 10C9 7 4 6 3 9c-.6 2 2.2 4 6.5 3" />
        <path d="M12 10c3-3 8-4 9-1 .6 2-2.2 4-6.5 3" />
        <path d="M4 18l1.5-1.5" />
      </>
    );
  }
  if (motif === 'snowflake') {
    return (
      <>
        <path d="M12 2v20" />
        <path d="M2 12h20" />
        <path d="m4.93 4.93 14.14 14.14" />
        <path d="m19.07 4.93-14.14 14.14" />
        <circle cx="12" cy="12" r="2.2" />
      </>
    );
  }
  if (motif === 'bell') {
    return (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </>
    );
  }
  if (motif === 'sleigh') {
    return (
      <>
        <path d="M3 17h14a4 4 0 0 0 4-4" />
        <path d="M5 17v-5h8l2 5" />
        <path d="M5 12c0-2.5 1-4 2.5-4" />
        <path d="M16 9l3-2" />
      </>
    );
  }
  return (
    <>
      <path d="M6 3c0 3 2 5 4 6" />
      <path d="M18 3c0 3-2 5-4 6" />
      <path d="M4 6l2 1" />
      <path d="M20 6l-2 1" />
      <path d="M8 10c0 3 1.8 6 4 9 2.2-3 4-6 4-9a4 4 0 0 0-8 0Z" />
      <circle cx="10.5" cy="12" r="0.6" fill="currentColor" />
      <circle cx="13.5" cy="12" r="0.6" fill="currentColor" />
    </>
  );
}

export const ControlBar = React.memo<ControlBarProps>(
  ({
    state,
    isAudioOn,
    volume,
    namesCount,
    isHidden,
    hideCountdown,
    onToggleScatter,
    onCycleMotif,
    onToggleSnow,
    onToggleMeteors,
    onTriggerFirework,
    onToggleAudio,
    onVolumeChange,
    onOpenNamesModal,
    onShare,
    justShared,
    onHideUi,
  }) => {
    const hasMotif = state.motif !== 'none';
    const showToast = isHidden && hideCountdown > 0;
    const volumePercent = Math.round(volume * 100);

    return (
      <>
        <nav
          className={`control-bar-wrap ${isHidden ? 'control-bar-wrap--hidden' : ''}`}
          aria-label="Controles da árvore 3D"
          aria-hidden={isHidden}
        >
          <div className="control-bar">
            <div className="control-bar-audio">
              <button
                type="button"
                onClick={onToggleAudio}
                tabIndex={isHidden ? -1 : 0}
                className={`ctrl-btn ${isAudioOn ? 'ctrl-btn--active-gold' : ''}`}
                aria-pressed={isAudioOn}
                title="Ligar ou desligar música (A)"
              >
                <svg
                  className="ctrl-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  {isAudioOn && volume > 0 ? (
                    <>
                      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                    </>
                  ) : (
                    <>
                      <line x1="22" y1="9" x2="16" y2="15" />
                      <line x1="16" y1="9" x2="22" y2="15" />
                    </>
                  )}
                </svg>
                <span>{isAudioOn ? `${volumePercent}%` : 'Mudo'}</span>
              </button>

              <label className="volume-slider-wrap" title={`Volume: ${volumePercent}%`}>
                <span className="sr-only">Volume da música</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={isAudioOn ? volumePercent : 0}
                  tabIndex={isHidden ? -1 : 0}
                  onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
                  className="volume-slider"
                  aria-label="Volume da música"
                />
              </label>
            </div>

            <span className="ctrl-divider" aria-hidden="true" />

            <div className="control-bar-primary">
              <button
                type="button"
                onClick={onOpenNamesModal}
                tabIndex={isHidden ? -1 : 0}
                className="ctrl-btn ctrl-btn--active-gold"
                title="Ver nomes na árvore ou colocar outro nome"
              >
                <svg
                  className="ctrl-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <line x1="19" y1="8" x2="19" y2="14" />
                  <line x1="22" y1="11" x2="16" y2="11" />
                </svg>
                <span>Nomes ({namesCount})</span>
              </button>

              <button
                type="button"
                onClick={onToggleScatter}
                tabIndex={isHidden ? -1 : 0}
                className={`ctrl-btn ${state.isScattered ? 'ctrl-btn--active-cyan' : ''}`}
                aria-pressed={state.isScattered}
                title="Espalhar ou montar partículas (Espaço)"
              >
                <svg
                  className="ctrl-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {state.isScattered ? (
                    <>
                      <path d="m12 3-5 7h10l-5-7Z" />
                      <path d="m12 9-6 8h12l-6-8Z" />
                      <path d="M12 17v4" />
                    </>
                  ) : (
                    <>
                      <path d="M12 3v4" />
                      <path d="M12 17v4" />
                      <path d="M3 12h4" />
                      <path d="M17 12h4" />
                      <path d="m5.6 5.6 2.8 2.8" />
                      <path d="m15.6 15.6 2.8 2.8" />
                      <path d="m18.4 5.6-2.8 2.8" />
                      <path d="m8.4 15.6-2.8 2.8" />
                    </>
                  )}
                </svg>
                <span>{state.isScattered ? 'Montar' : 'Espalhar'}</span>
              </button>

              <button
                type="button"
                onClick={onCycleMotif}
                tabIndex={isHidden ? -1 : 0}
                className={`ctrl-btn ${hasMotif ? 'ctrl-btn--active-ice' : ''}`}
                aria-pressed={hasMotif}
                title="Trocar enfeite 3D (M)"
              >
                <svg
                  className="ctrl-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <MotifIcon motif={state.motif} />
                </svg>
                <span>{MOTIF_LABELS[state.motif]}</span>
              </button>

              <button
                type="button"
                onClick={onToggleSnow}
                tabIndex={isHidden ? -1 : 0}
                className={`ctrl-btn ${state.showSnow ? 'ctrl-btn--active-snow' : ''}`}
                aria-pressed={state.showSnow}
                title="Ligar ou desligar neve (S)"
              >
                <svg
                  className="ctrl-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 2v20" />
                  <path d="M2 12h20" />
                  <path d="m4.93 4.93 14.14 14.14" />
                  <path d="m19.07 4.93-14.14 14.14" />
                </svg>
                <span>Neve</span>
              </button>
            </div>

            <span className="ctrl-divider" aria-hidden="true" />

            <div className="control-bar-actions">
              <button
                type="button"
                onClick={onToggleMeteors}
                tabIndex={isHidden ? -1 : 0}
                className={`ctrl-btn ${state.showMeteors ? 'ctrl-btn--active-meteor' : ''}`}
                aria-pressed={state.showMeteors}
                title="Estrelas cadentes (C)"
              >
                <svg
                  className="ctrl-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 16 14 5" />
                  <path d="M7 19 16 10" />
                  <path d="m17 3 1.2 2.8L21 7l-2.8 1.2L17 11l-1.2-2.8L13 7l2.8-1.2L17 3Z" />
                </svg>
                <span>Estrelas</span>
              </button>

              <button
                type="button"
                onClick={onTriggerFirework}
                tabIndex={isHidden ? -1 : 0}
                className="ctrl-btn ctrl-btn--firework"
                title="Soltar fogos ASCII (F ou toque no céu)"
              >
                <svg
                  className="ctrl-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 3v3" />
                  <path d="M12 18v3" />
                  <path d="M3 12h3" />
                  <path d="M18 12h3" />
                  <path d="m6.3 6.3 2.1 2.1" />
                  <path d="m15.6 15.6 2.1 2.1" />
                  <path d="m17.7 6.3-2.1 2.1" />
                  <path d="m8.4 15.6-2.1 2.1" />
                  <circle cx="12" cy="12" r="1.4" fill="currentColor" />
                </svg>
                <span>Fogos</span>
              </button>

              <button
                type="button"
                onClick={onShare}
                tabIndex={isHidden ? -1 : 0}
                className={`ctrl-btn ${justShared ? 'ctrl-btn--saved' : ''}`}
                title="Compartilhar link de Natal e Ano Novo"
              >
                <svg
                  className="ctrl-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {justShared ? (
                    <path d="m5 13 4 4L19 7" />
                  ) : (
                    <>
                      <circle cx="18" cy="5" r="3" />
                      <circle cx="6" cy="12" r="3" />
                      <circle cx="18" cy="19" r="3" />
                      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                    </>
                  )}
                </svg>
                <span>{justShared ? 'Copiado!' : 'Enviar'}</span>
              </button>

              <button
                type="button"
                onClick={onHideUi}
                tabIndex={isHidden ? -1 : 0}
                className="ctrl-btn ctrl-btn--utility"
                aria-label="Ocultar controles"
                title="Tela limpa: ocultar controles (H)"
              >
                <svg
                  className="ctrl-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                  <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                  <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                  <line x1="2" x2="22" y1="2" y2="22" />
                </svg>
                <span className="ctrl-mobile-label">Ocultar</span>
              </button>
            </div>
          </div>
        </nav>

        <div
          className={`hide-hint-toast ${showToast ? 'hide-hint-toast--visible' : ''}`}
          role="status"
          aria-live="polite"
        >
          <span>Toque na tela para mostrar os controles</span>
          <span className="hide-hint-countdown">{Math.max(1, hideCountdown)}s</span>
        </div>
      </>
    );
  },
);

ControlBar.displayName = 'ControlBar';

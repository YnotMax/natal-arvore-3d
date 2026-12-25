import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { TreeNameEntry } from '../lib/supabaseNames';
import {
  TreeSceneController,
  type AudioClockSample,
  type ChoreographyUiUpdate,
} from '../scene/TreeSceneController';
import type { SceneControlState } from '../types';

export interface SceneCanvasHandle {
  openGift: () => void;
  triggerFirework: () => void;
  celebrateNewName: () => void;
}

interface SceneCanvasProps {
  controlState: SceneControlState;
  names: TreeNameEntry[];
  highlightName: string | null;
  onCanvasTap?: () => boolean;
  audioProvider?: () => AudioClockSample;
  onChoreographyChange?: (update: ChoreographyUiUpdate) => void;
}

const SceneCanvasInner = forwardRef<SceneCanvasHandle, SceneCanvasProps>(
  (
    { controlState, names, highlightName, onCanvasTap, audioProvider, onChoreographyChange },
    ref,
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const controllerRef = useRef<TreeSceneController | null>(null);
    const initialStateRef = useRef(controlState);
    const onCanvasTapRef = useRef(onCanvasTap);
    const audioProviderRef = useRef(audioProvider);
    const onChoreographyChangeRef = useRef(onChoreographyChange);

    useEffect(() => {
      onCanvasTapRef.current = onCanvasTap;
    }, [onCanvasTap]);

    useEffect(() => {
      audioProviderRef.current = audioProvider;
    }, [audioProvider]);

    useEffect(() => {
      onChoreographyChangeRef.current = onChoreographyChange;
    }, [onChoreographyChange]);

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const controller = new TreeSceneController(container, initialStateRef.current);
      controller.setOnCanvasTap(() => onCanvasTapRef.current?.() ?? false);
      controller.setAudioProvider(
        () =>
          audioProviderRef.current?.() ?? {
            currentTime: 0,
            isPlaying: false,
            element: null,
          },
      );
      controller.setOnChoreographyChange((u) => onChoreographyChangeRef.current?.(u));
      controllerRef.current = controller;

      return () => {
        controller.setOnCanvasTap(null);
        controller.setAudioProvider(null);
        controller.setOnChoreographyChange(null);
        controller.dispose();
        controllerRef.current = null;
      };
    }, []);

    useEffect(() => {
      controllerRef.current?.applyState(controlState);
    }, [controlState]);

    useEffect(() => {
      controllerRef.current?.setNames(names, highlightName);
    }, [names, highlightName]);

    useImperativeHandle(
      ref,
      () => ({
        openGift: () => {
          controllerRef.current?.openGift();
        },
        triggerFirework: () => {
          controllerRef.current?.triggerFirework();
        },
        celebrateNewName: () => {
          controllerRef.current?.celebrateNewName();
        },
      }),
      [],
    );

    return (
      <div
        ref={containerRef}
        className="scene-canvas"
        aria-label="Árvore de Natal ASCII 3D interativa. Toque no céu para soltar fogos."
      />
    );
  },
);

SceneCanvasInner.displayName = 'SceneCanvas';

export const SceneCanvas = React.memo(SceneCanvasInner);

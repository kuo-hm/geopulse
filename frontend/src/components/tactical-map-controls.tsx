'use client';

import { useEffect, useState } from 'react';
import { useMap } from 'react-map-gl/maplibre';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  LocateFixed,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
} from 'lucide-react';

interface TacticalMapControlsProps {
  targetLng: number;
  targetLat: number;
  defaultZoom?: number;
  className?: string;
}

export function TacticalMapControls({
  targetLng,
  targetLat,
  defaultZoom = 15.5,
  className = 'bottom-4 left-3 sm:bottom-5 sm:left-5',
}: TacticalMapControlsProps) {
  const { current: map } = useMap();
  const [pitch, setPitch] = useState(0);
  const [bearing, setBearing] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!map) return;

    const syncCameraState = () => {
      setPitch(Math.round(map.getPitch()));
      setBearing(Math.round(map.getBearing()));
    };

    syncCameraState();
    map.on('move', syncCameraState);
    map.on('pitch', syncCameraState);
    map.on('rotate', syncCameraState);

    return () => {
      map.off('move', syncCameraState);
      map.off('pitch', syncCameraState);
      map.off('rotate', syncCameraState);
    };
  }, [map]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const is3D = pitch >= 20;

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        const container = map?.getContainer()?.parentElement ?? document.documentElement;
        await container.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen permission errors
    }
  };

  const btnClass =
    'flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-300 transition hover:bg-zinc-800/90 hover:text-white active:scale-95';

  return (
    <div
      className={`pointer-events-auto absolute z-20 flex flex-wrap items-center gap-1 rounded-xl border border-zinc-800/85 bg-[#11151b]/90 p-1.5 shadow-[0_16px_48px_rgba(0,0,0,0.75)] backdrop-blur-xl ${className}`}
    >
      {/* Zoom In / Out */}
      <button
        type="button"
        onClick={() => map?.zoomIn({ duration: 220 })}
        className={btnClass}
        title="Zoom In"
        aria-label="Zoom In"
      >
        <Plus className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => map?.zoomOut({ duration: 220 })}
        className={btnClass}
        title="Zoom Out"
        aria-label="Zoom Out"
      >
        <Minus className="h-4 w-4" />
      </button>

      <div className="mx-0.5 h-5 w-px bg-zinc-800" />

      {/* 2D / 3D Pitch Toggle & Fine Tilt */}
      <button
        type="button"
        onClick={() => map?.easeTo({ pitch: is3D ? 0 : 55, duration: 350 })}
        className={`flex h-8 cursor-pointer items-center justify-center rounded-lg px-2 text-[11px] font-semibold tracking-wide transition ${
          is3D
            ? 'border border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
            : 'text-zinc-300 hover:bg-zinc-800/90 hover:text-white'
        }`}
        title={is3D ? 'Switch to 2D Top-Down' : 'Switch to 3D Angled View'}
        aria-label="Toggle 2D or 3D Pitch"
      >
        {is3D ? '3D' : '2D'}
      </button>
      <button
        type="button"
        onClick={() => map?.easeTo({ pitch: Math.min(60, map.getPitch() + 15), duration: 240 })}
        className={btnClass}
        title={`Tilt Up (${pitch}°)`}
        aria-label="Tilt Up"
      >
        <ChevronUp className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => map?.easeTo({ pitch: Math.max(0, map.getPitch() - 15), duration: 240 })}
        className={btnClass}
        title={`Tilt Down (${pitch}°)`}
        aria-label="Tilt Down"
      >
        <ChevronDown className="h-4 w-4" />
      </button>

      <div className="mx-0.5 h-5 w-px bg-zinc-800" />

      {/* Rotate Left / Compass Reset / Rotate Right */}
      <button
        type="button"
        onClick={() => map?.easeTo({ bearing: map.getBearing() - 45, duration: 280 })}
        className={btnClass}
        title="Rotate Left 45°"
        aria-label="Rotate Left"
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => map?.easeTo({ bearing: 0, pitch: 0, duration: 350 })}
        className={btnClass}
        title={`Reset North & Angle (${bearing}°)`}
        aria-label="Reset North and Angle"
      >
        <Compass
          className="h-4 w-4 text-cyan-300 transition-transform duration-200"
          style={{ transform: `rotate(${-bearing}deg)` }}
        />
      </button>
      <button
        type="button"
        onClick={() => map?.easeTo({ bearing: map.getBearing() + 45, duration: 280 })}
        className={btnClass}
        title="Rotate Right 45°"
        aria-label="Rotate Right"
      >
        <RotateCw className="h-3.5 w-3.5" />
      </button>

      <div className="mx-0.5 h-5 w-px bg-zinc-800" />

      {/* Recenter & Fullscreen */}
      <button
        type="button"
        onClick={() =>
          map?.flyTo({
            center: [targetLng, targetLat],
            zoom: defaultZoom,
            duration: 600,
          })
        }
        className={btnClass}
        title="Recenter on Vehicle"
        aria-label="Recenter on Vehicle"
      >
        <LocateFixed className="h-4 w-4 text-emerald-400" />
      </button>
      <button
        type="button"
        onClick={handleToggleFullscreen}
        className={btnClass}
        title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
        aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
      >
        {isFullscreen ? (
          <Minimize2 className="h-3.5 w-3.5" />
        ) : (
          <Maximize2 className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
  );
}

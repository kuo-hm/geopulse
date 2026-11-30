'use client';

import { Pause, Play } from 'lucide-react';
import {
  Area,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import type { PlaybackPoint } from '@/lib/api';
import type { PlaybackSpeedMultiplier } from '../playback-utils';

const SPEED_MULTIPLIER_OPTIONS: readonly PlaybackSpeedMultiplier[] = [
  1, 2, 5, 10,
];

interface PlaybackTimelineBarProps {
  isPlaying: boolean;
  isLoadingRoute: boolean;
  speedMultiplier: PlaybackSpeedMultiplier;
  progressIndex: number;
  maxIndex: number;
  currentDisplayTime: string;
  endDisplayTime: string;
  cursorTime: string;
  points: PlaybackPoint[];
  onTogglePlay: () => void;
  onSelectSpeedMultiplier: (multiplier: PlaybackSpeedMultiplier) => void;
  onScrubProgress: (nextIndex: number) => void;
}

export function PlaybackTimelineBar({
  isPlaying,
  isLoadingRoute,
  speedMultiplier,
  progressIndex,
  maxIndex,
  currentDisplayTime,
  endDisplayTime,
  cursorTime,
  points,
  onTogglePlay,
  onSelectSpeedMultiplier,
  onScrubProgress,
}: PlaybackTimelineBarProps) {
  const progressPercentage = (progressIndex / maxIndex) * 100;

  return (
    <div className="absolute inset-x-3 bottom-3 z-20 rounded-2xl border border-zinc-800/85 bg-[#10141a]/92 p-3.5 shadow-[0_-10px_50px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:inset-x-5 sm:bottom-5 sm:p-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onTogglePlay}
          disabled={points.length < 2}
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-zinc-700 bg-[#171c24] text-zinc-100 hover:bg-zinc-800 disabled:opacity-50"
          aria-label={isPlaying ? 'Pause playback' : 'Start playback'}
        >
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
        </button>

        <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#151922] p-0.5">
          {SPEED_MULTIPLIER_OPTIONS.map((multiplier) => (
            <button
              key={multiplier}
              type="button"
              onClick={() => onSelectSpeedMultiplier(multiplier)}
              className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition ${
                speedMultiplier === multiplier
                  ? 'bg-zinc-700/80 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {multiplier}x
            </button>
          ))}
        </div>

        <div className="relative min-w-[160px] flex-1">
          <input
            type="range"
            min={0}
            max={maxIndex}
            step={0.05}
            value={progressIndex}
            onChange={(event) => onScrubProgress(Number(event.target.value))}
            style={{
              background: `linear-gradient(to right, #22d3ee ${progressPercentage}%, #27272a ${progressPercentage}%)`,
            }}
            className="geopulse-slider w-full"
          />
        </div>

        <span className="font-mono-tabular text-xs text-zinc-300">
          {isLoadingRoute
            ? 'Loading route...'
            : `${currentDisplayTime} / ${endDisplayTime}`}
        </span>
      </div>

      <div className="mt-3 h-24 w-full sm:h-28">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={points}
            margin={{ top: 6, right: 8, left: -16, bottom: 0 }}
          >
            <defs>
              <linearGradient
                id="playbackSpeedGrad"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="time"
              stroke="#52525b"
              tick={{ fill: '#71717a', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="speed"
              domain={[0, 150]}
              stroke="#52525b"
              tick={{ fill: '#71717a', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="fuel"
              orientation="right"
              domain={[0, 100]}
              stroke="#52525b"
              tick={{ fill: '#71717a', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <ReferenceLine
              yAxisId="speed"
              x={cursorTime}
              stroke="#22d3ee"
              strokeWidth={2}
            />
            <Area
              yAxisId="speed"
              type="monotone"
              dataKey="speedKmh"
              stroke="#10b981"
              strokeWidth={2}
              fill="url(#playbackSpeedGrad)"
            />
            <Line
              yAxisId="fuel"
              type="monotone"
              dataKey="fuelPct"
              stroke="#f59e0b"
              strokeWidth={1.8}
              dot={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

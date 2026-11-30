'use client';

import {
  Bell,
  Circle as CircleIcon,
  Crosshair,
  Pencil,
  Pentagon,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { DrawMode, GeofenceViewModel } from '../geofence-geometry';

interface GeofenceStudioPanelProps {
  isOpen: boolean;
  editingId: number | null;
  drawMode: DrawMode;
  instructionText: string;
  draftName: string;
  alertOnEnter: boolean;
  alertOnExit: boolean;
  isSaving: boolean;
  feedbackBanner: { kind: 'success' | 'error'; text: string } | null;
  geofences: GeofenceViewModel[];
  isLoading: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSelectShapeMode: (mode: 'polygon' | 'circle') => void;
  onDraftNameChange: (name: string) => void;
  onAlertOnEnterChange: (enabled: boolean) => void;
  onAlertOnExitChange: (enabled: boolean) => void;
  onSave: () => void;
  onCancelDraft: () => void;
  onFocusGeofence: (geofence: GeofenceViewModel) => void;
  onEditGeofence: (geofence: GeofenceViewModel) => void;
  onDeleteGeofence: (geofence: GeofenceViewModel) => void;
}

export function GeofenceStudioPanel({
  isOpen,
  editingId,
  drawMode,
  instructionText,
  draftName,
  alertOnEnter,
  alertOnExit,
  isSaving,
  feedbackBanner,
  geofences,
  isLoading,
  onOpen,
  onClose,
  onSelectShapeMode,
  onDraftNameChange,
  onAlertOnEnterChange,
  onAlertOnExitChange,
  onSave,
  onCancelDraft,
  onFocusGeofence,
  onEditGeofence,
  onDeleteGeofence,
}: GeofenceStudioPanelProps) {
  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="absolute right-3 top-28 z-20 cursor-pointer rounded-xl border border-zinc-700/80 bg-[#11151b]/90 px-3.5 py-2 text-xs font-medium text-zinc-200 shadow-2xl backdrop-blur-xl transition hover:border-zinc-600 sm:right-5 sm:top-20"
      >
        Open Studio
      </button>
    );
  }

  return (
    <aside className="absolute right-3 top-28 z-20 flex max-h-[calc(100vh-128px)] w-[calc(100vw-24px)] max-w-[336px] flex-col rounded-2xl border border-zinc-800/85 bg-[#11151b]/92 p-4 shadow-2xl backdrop-blur-xl sm:right-5 sm:top-20 sm:max-h-[calc(100vh-100px)]">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">
          {editingId !== null ? 'Edit Geofence' : 'Geofence Studio'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer text-zinc-400 hover:text-white"
          aria-label="Close Geofence Studio"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {editingId === null && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onSelectShapeMode('polygon')}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-medium transition ${
              drawMode === 'polygon'
                ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-800 bg-[#171c24] text-zinc-300 hover:border-zinc-700'
            }`}
          >
            <Pentagon className="h-4 w-4 text-emerald-400" />
            Polygon
          </button>

          <button
            type="button"
            onClick={() => onSelectShapeMode('circle')}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-medium transition ${
              drawMode === 'circle'
                ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                : 'border-zinc-800 bg-[#171c24] text-zinc-300 hover:border-zinc-700'
            }`}
          >
            <CircleIcon className="h-4 w-4 text-cyan-400" />
            Circle
          </button>
        </div>
      )}

      <p className="mt-2.5 rounded-lg border border-zinc-800/80 bg-[#0c1016]/80 px-2.5 py-2 text-[11px] leading-relaxed text-zinc-300">
        {instructionText}
      </p>

      {drawMode && (
        <div className="mt-3 space-y-2.5">
          <input
            type="text"
            value={draftName}
            onChange={(event) => onDraftNameChange(event.target.value)}
            placeholder={
              drawMode === 'polygon'
                ? `Zone ${geofences.length + 1}`
                : `Perimeter ${geofences.length + 1}`
            }
            className="w-full rounded-lg border border-zinc-700/80 bg-[#161b23] px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
          />

          <div className="flex items-center justify-between gap-2 text-xs text-zinc-300">
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={alertOnEnter}
                onChange={(event) =>
                  onAlertOnEnterChange(event.target.checked)
                }
                className="accent-emerald-500"
              />
              <span>Alert Enter</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={alertOnExit}
                onChange={(event) => onAlertOnExitChange(event.target.checked)}
                className="accent-cyan-400"
              />
              <Bell className="h-3 w-3 text-zinc-400" />
              <span>Alert Exit</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={onSave}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#10b981] py-2 text-xs font-semibold text-white shadow-[0_0_18px_rgba(16,185,129,0.28)] transition hover:bg-[#059669] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {isSaving
                ? 'Saving...'
                : editingId !== null
                  ? 'Update Geofence'
                  : 'Save Geofence'}
            </button>
            <button
              type="button"
              onClick={onCancelDraft}
              className="cursor-pointer rounded-xl border border-zinc-700 px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {feedbackBanner && (
        <p
          className={`mt-2 text-[11px] font-medium ${
            feedbackBanner.kind === 'error'
              ? 'text-rose-300'
              : 'text-emerald-300'
          }`}
        >
          {feedbackBanner.text}
        </p>
      )}

      <div className="mt-4 flex min-h-0 flex-1 flex-col border-t border-zinc-800/80 pt-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Created Geofences ({geofences.length})
          </span>
        </div>

        <div className="space-y-2 overflow-y-auto pr-0.5">
          {isLoading ? (
            <p className="py-6 text-center text-xs text-zinc-500">
              Loading geofences...
            </p>
          ) : geofences.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-500">
              No geofences yet. Choose Polygon or Circle above to create one.
            </div>
          ) : (
            geofences.map((geofence) => {
              const isEditing = editingId === geofence.id;
              return (
                <div
                  key={geofence.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                    isEditing
                      ? 'border-cyan-400/60 bg-cyan-500/10'
                      : 'border-zinc-800/85 bg-[#151a22]/85 hover:border-zinc-700'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          geofence.type === 'polygon'
                            ? 'bg-emerald-400'
                            : 'bg-cyan-400'
                        }`}
                      />
                      <span className="truncate text-xs font-medium text-white">
                        {geofence.name}
                      </span>
                    </div>
                    <div className="font-mono-tabular mt-0.5 text-[10px] text-zinc-400">
                      {geofence.type === 'polygon'
                        ? `Polygon · ${geofence.coordinates?.length ?? 0} pts`
                        : `Circle · ${geofence.radiusMeters ?? 300} m`}
                      {geofence.alertOnExit ? ' · Exit' : ''}
                      {geofence.alertOnEnter ? ' · Enter' : ''}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onFocusGeofence(geofence)}
                      title="Focus on map"
                      aria-label={`Focus ${geofence.name}`}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditGeofence(geofence)}
                      title="Edit geofence"
                      aria-label={`Edit ${geofence.name}`}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800 hover:text-cyan-300"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGeofence(geofence)}
                      title="Delete geofence"
                      aria-label={`Delete ${geofence.name}`}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition hover:bg-rose-500/15 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}

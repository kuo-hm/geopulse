'use client';

import { Wrench } from 'lucide-react';
import { ModalShell } from '@/components/ui/modal-shell';
import type { VehicleTelemetry } from '@/lib/api';
import { useMaintenanceQuery } from '@/lib/api';
import { MaintenanceWorkspace } from './components/maintenance-workspace';

interface MaintenanceModalProps {
  device: VehicleTelemetry;
  onClose: () => void;
}

export function MaintenanceModal({ device, onClose }: MaintenanceModalProps) {
  const { data: summary } = useMaintenanceQuery(device.id);
  const currentOdometerKm = summary?.odometerKm ?? device.odometerKm ?? 0;

  return (
    <ModalShell
      title={`Bike Maintenance · ${device.name}`}
      subtitle={
        <span>
          Live ODO:{' '}
          <span className="font-mono-tabular text-cyan-300">
            {currentOdometerKm.toFixed(1)} km
          </span>
          {summary
            ? ` · ${summary.overdueCount} overdue · ${summary.dueSoonCount} due soon`
            : ''}
        </span>
      }
      icon={<Wrench className="h-5 w-5 text-cyan-400" />}
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <div className="mt-3 max-h-[76vh] overflow-y-auto pr-1">
        <MaintenanceWorkspace
          deviceId={device.id}
          fallbackOdometerKm={device.odometerKm ?? 0}
          compact
        />
      </div>
    </ModalShell>
  );
}

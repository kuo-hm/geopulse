import { http } from "../client";
import type {
  ApiGeofence,
  CreateGeofenceInput,
  UpdateGeofenceInput,
} from "../types";

export const geofencesApi = {
  list: () => http.get<ApiGeofence[]>("/geofences"),

  create: (payload: CreateGeofenceInput) =>
    http.post<ApiGeofence>("/geofences", payload),

  update: (id: number, payload: UpdateGeofenceInput) =>
    http.patch<ApiGeofence>(`/geofences/${id}`, payload),

  remove: (id: number) => http.delete(`/geofences/${id}`),
};

import API_URL from "./api";

export interface MuscleGroup {
  id: number;
  name: string;
}

export interface Exercise {
  id: number;
  name: string;
  description?: string;
  muscleGroup?: MuscleGroup;
  secondaryMuscleGroups?: MuscleGroup[];
  equipmentNeeded?: string;
}

export interface SaveExercisePayload {
  name: string;
  muscleGroupId: number;
  secondaryMuscleGroupIds: number[];
  equipmentNeeded: string;
  description: string;
}

export const getExercises = async (): Promise<Exercise[]> => {
  const response = await fetch(`${API_URL}/exercises`);

  if (!response.ok) {
    throw new Error("Nie udało się pobrać bazy ćwiczeń z serwera.");
  }

  return response.json();
};

export const getMuscleGroups = async (): Promise<MuscleGroup[]> => {
  const response = await fetch(`${API_URL}/musclegroups`);

  if (!response.ok) {
    throw new Error("Nie udało się pobrać partii mięśniowych.");
  }

  return response.json();
};

export const createExercise = async (
  payload: SaveExercisePayload,
): Promise<Exercise> => {
  const response = await fetch(`${API_URL}/exercises`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const message = (await response.text()).trim();
    throw new Error(message || "Nie udało się zapisać ćwiczenia.");
  }

  return response.json();
};

export const updateExercise = async (
  id: number,
  payload: SaveExercisePayload,
): Promise<Exercise> => {
  const response = await fetch(`${API_URL}/exercises/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const message = (await response.text()).trim();
    throw new Error(message || "Nie udało się zapisać ćwiczenia.");
  }

  return response.json();
};

export const deleteExercise = async (id: number): Promise<void> => {
  const response = await fetch(`${API_URL}/exercises/${id}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    const message = (await response.text()).trim();
    throw new Error(message || "Nie udało się usunąć ćwiczenia.");
  }
};

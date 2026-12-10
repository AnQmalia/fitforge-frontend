import API_URL from "./api";

export interface SavedWorkoutPlanItem {
  id: number;
  exerciseId: number;
  exerciseName: string;
  targetReps: number;
  weight: number;
  setNumber: number;
  exerciseOrder: number;
}

export interface SavedWorkoutPlan {
  id: number;
  name: string;
  createdAt: string;
  items: SavedWorkoutPlanItem[];
}

export interface CreateWorkoutPlanItemPayload {
  exerciseId: number;
  dayOfWeek: string;
  sets: number;
  targetReps: number;
  weight: number;
  setNumber: number;
  exercisesOrder: number;
}

export interface CreateWorkoutPlanPayload {
  userId: number;
  name: string;
  items: CreateWorkoutPlanItemPayload[];
}

export const getWorkoutPlans = async (): Promise<SavedWorkoutPlan[]> => {
  const response = await fetch(`${API_URL}/workoutplans`);

  if (!response.ok) {
    throw new Error("Nie udało się pobrać planów.");
  }

  return response.json();
};

export const createWorkoutPlan = async (
  payload: CreateWorkoutPlanPayload,
): Promise<void> => {
  const response = await fetch(`${API_URL}/workoutplans`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("Nie udało się zapisać planu.");
  }
};

export const updateWorkoutPlan = async (
  id: number,
  payload: CreateWorkoutPlanPayload,
): Promise<void> => {
  const response = await fetch(`${API_URL}/workoutplans/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("Nie udało się zaktualizować planu.");
  }
};

export const deleteWorkoutPlan = async (id: number): Promise<void> => {
  const response = await fetch(`${API_URL}/workoutplans/${id}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error("Nie udało się usunąć planu.");
  }
};

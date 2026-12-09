import API_URL from "./api";

export interface GenerateWorkoutPlanPayload {
  fitnessGoal: string;
  experienceLevel: string;
  equipmentAvailable: string;
}

export interface GeneratedWorkoutPlanResponse {
  planContent: string;
  source?: "gemini";
}

export const generateWorkoutPlan = async (
  payload: GenerateWorkoutPlanPayload,
): Promise<GeneratedWorkoutPlanResponse> => {
  const response = await fetch(`${API_URL}/aiworkout/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data?.error ||
      data?.message ||
      "Nie udało się wygenerować propozycji planu.";
    throw new Error(message);
  }

  return {
    planContent: data?.planContent ?? "",
    source: data?.source,
  };
};

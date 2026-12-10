import { useEffect, useState } from "react";
import { getExerciseArt } from "../exerciseArt";
import { getExercises, type Exercise } from "../api/exercisesApi";
import {
  createWorkoutPlan,
  updateWorkoutPlan,
  type SavedWorkoutPlan,
  type SavedWorkoutPlanItem,
} from "../api/workoutPlansApi";

interface DraftSet {
  key: number;
  weight: string;
  reps: string;
}

interface DraftExercise {
  key: number;
  exerciseId: number;
  exerciseName: string;
  muscleGroup: string;
  sets: DraftSet[];
}

interface WorkoutPlanTabProps {
  editingPlan?: SavedWorkoutPlan | null;
  onFinishEdit?: () => void;
}

let nextKey = 1;

function createSet(): DraftSet {
  return { key: nextKey++, weight: "", reps: "" };
}

function planToDraft(plan: SavedWorkoutPlan, exercises: Exercise[]): DraftExercise[] {
  const byOrder = new Map<number, SavedWorkoutPlanItem[]>();
  for (const item of plan.items) {
    const group = byOrder.get(item.exerciseOrder) ?? [];
    group.push(item);
    byOrder.set(item.exerciseOrder, group);
  }

  return [...byOrder.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, items]) => {
      const sorted = [...items].sort((a, b) => a.setNumber - b.setNumber);
      const first = sorted[0];
      const matched = exercises.find((ex) => ex.id === first.exerciseId);

      return {
        key: nextKey++,
        exerciseId: first.exerciseId,
        exerciseName: first.exerciseName,
        muscleGroup: matched?.muscleGroup?.name ?? "",
        sets: sorted.map((item) => ({
          key: nextKey++,
          weight: String(item.weight),
          reps: String(item.targetReps),
        })),
      };
    });
}

export default function WorkoutPlanTab({
  editingPlan = null,
  onFinishEdit,
}: WorkoutPlanTabProps) {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [planName, setPlanName] = useState(editingPlan ? editingPlan.name : "Mój plan");
  const [draft, setDraft] = useState<DraftExercise[]>(() =>
    editingPlan ? planToDraft(editingPlan, []) : [],
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const loaded = await getExercises();
        setExercises(loaded);
        if (editingPlan) {
          setDraft((current) =>
            current.map((entry) => {
              if (entry.muscleGroup) return entry;
              const matched = loaded.find((ex) => ex.id === entry.exerciseId);
              return matched?.muscleGroup?.name
                ? { ...entry, muscleGroup: matched.muscleGroup.name }
                : entry;
            }),
          );
        }
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : "Błąd połączenia z serwerem.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [editingPlan]);

  useEffect(() => {
    if (editingPlan) {
      setPlanName(editingPlan.name);
      setDraft(planToDraft(editingPlan, exercises));
      setFormError("");
      setSavedMessage("");
    } else {
      setPlanName("Mój plan");
      setDraft([]);
      setFormError("");
      setSavedMessage("");
    }
    // Re-initialize only when the edited plan changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingPlan?.id]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPickerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pickerOpen]);

  const addExercise = (exercise: Exercise) => {
    setDraft((current) => [
      ...current,
      {
        key: nextKey++,
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        muscleGroup: exercise.muscleGroup?.name ?? "",
        sets: [createSet()],
      },
    ]);
    setPickerOpen(false);
    setSavedMessage("");
    setFormError("");
  };

  const addSet = (exerciseKey: number) => {
    setDraft((current) =>
      current.map((exercise) =>
        exercise.key === exerciseKey
          ? { ...exercise, sets: [...exercise.sets, createSet()] }
          : exercise
      )
    );
    setSavedMessage("");
  };

  const updateSet = (exerciseKey: number, setKey: number, patch: Partial<DraftSet>) => {
    setDraft((current) =>
      current.map((exercise) =>
        exercise.key === exerciseKey
          ? {
              ...exercise,
              sets: exercise.sets.map((set) => (set.key === setKey ? { ...set, ...patch } : set)),
            }
          : exercise
      )
    );
    setSavedMessage("");
  };

  const removeSet = (exerciseKey: number, setKey: number) => {
    setDraft((current) =>
      current.map((exercise) => {
        if (exercise.key !== exerciseKey) return exercise;
        const sets = exercise.sets.filter((set) => set.key !== setKey);
        return { ...exercise, sets: sets.length > 0 ? sets : [createSet()] };
      })
    );
    setSavedMessage("");
  };

  const removeExercise = (exerciseKey: number) => {
    setDraft((current) => current.filter((exercise) => exercise.key !== exerciseKey));
    setSavedMessage("");
  };

  const savePlan = async () => {
    if (!planName.trim()) {
      setFormError("Podaj nazwę planu.");
      return;
    }
    if (draft.length === 0) {
      setFormError("Dodaj co najmniej jedno ćwiczenie.");
      return;
    }

    for (const exercise of draft) {
      for (const set of exercise.sets) {
        const weight = Number(set.weight);
        const reps = Number(set.reps);
        if (set.weight.trim() === "" || Number.isNaN(weight) || weight < 0) {
          setFormError(`Podaj ciężar przy „${exercise.exerciseName}”.`);
          return;
        }
        if (!Number.isInteger(reps) || reps < 1) {
          setFormError(`Podaj liczbę powtórzeń przy „${exercise.exerciseName}”.`);
          return;
        }
      }
    }

    setSaving(true);
    setFormError("");
    setSavedMessage("");

    const payload = {
      userId: 0,
      name: planName.trim(),
      items: draft.flatMap((exercise, exerciseIndex) =>
        exercise.sets.map((set, setIndex) => ({
          exerciseId: exercise.exerciseId,
          dayOfWeek: "",
          sets: 1,
          targetReps: Number(set.reps),
          weight: Number(set.weight),
          setNumber: setIndex + 1,
          exercisesOrder: exerciseIndex + 1,
        }))
      ),
    };

    try {
      if (editingPlan) {
        await updateWorkoutPlan(editingPlan.id, payload);
        onFinishEdit?.();
      } else {
        await createWorkoutPlan(payload);
        setDraft([]);
        setSavedMessage("Plan zapisany. Znajdziesz go w zakładce Historia.");
      }
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Błąd połączenia z serwerem.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full max-w-xl">
      <section className="bg-surface border border-line rounded-2xl p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-white">
              {editingPlan ? "Edytuj plan treningowy" : "Plan treningowy"}
            </h2>
            <p className="mt-2 text-sm text-muted">
              Dodaj ćwiczenie z bazy. Każda seria ma swój ciężar i liczbę powtórzeń.
            </p>
          </div>
          {editingPlan && onFinishEdit && (
            <button
              type="button"
              onClick={onFinishEdit}
              disabled={saving}
              className="text-sm text-muted hover:text-white shrink-0 disabled:opacity-60"
            >
              Anuluj
            </button>
          )}
        </div>

        {loading && <p className="mt-6 text-muted">Ładowanie...</p>}

        {loadError && (
          <p className="mt-6 p-4 bg-inset border border-mint/30 text-mint rounded-xl text-sm">
            Serwer backendu nie zwrócił danych (lub jest wyłączony).
          </p>
        )}

        {!loading && !loadError && (
          <>
            <label className="block mt-5 text-sm text-mist" htmlFor="plan-name">
              Nazwa planu
            </label>
            <input
              id="plan-name"
              value={planName}
              onChange={(event) => {
                setPlanName(event.target.value);
                setSavedMessage("");
              }}
              className="mt-1.5 w-full rounded-xl bg-inset border border-line px-3 py-2.5 text-white outline-none focus:border-mint"
            />

            {draft.length === 0 ? (
              <p className="mt-4 text-sm text-muted">Plan jest pusty.</p>
            ) : (
            <div className="mt-4 space-y-4">
              {draft.map((exercise, index) => {
                const art = getExerciseArt(exercise.exerciseName);

                return (
                  <article key={exercise.key} className="bg-inset border border-line rounded-2xl p-4">
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {art && (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface p-1.5">
                            <img
                              src={art}
                              alt={exercise.exerciseName}
                              className="max-h-full max-w-full object-contain invert opacity-90"
                            />
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="font-bold text-white">
                            {index + 1}. {exercise.exerciseName}
                          </h3>
                          {exercise.muscleGroup && (
                            <p className="text-xs text-muted">{exercise.muscleGroup}</p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeExercise(exercise.key)}
                        className="text-sm text-red-300 hover:text-red-200 shrink-0"
                      >
                        Usuń
                      </button>
                    </div>

                    <div className="mt-3 space-y-2">
                      {exercise.sets.map((set, setIndex) => (
                        <div key={set.key}>
                          <div className="bg-surface border border-line rounded-xl p-3">
                            <div className="flex justify-between items-center mb-2">
                              <span className="text-xs font-semibold text-muted">
                                Seria {setIndex + 1}
                              </span>
                              {exercise.sets.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeSet(exercise.key, set.key)}
                                  className="text-xs text-muted hover:text-red-300"
                                >
                                  Usuń serię
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <label className="text-xs text-muted">
                                Ciężar (kg)
                                <input
                                  type="number"
                                  min={0}
                                  step="0.5"
                                  value={set.weight}
                                  onChange={(event) =>
                                    updateSet(exercise.key, set.key, { weight: event.target.value })
                                  }
                                  className="mt-1 w-full rounded-lg bg-inset border border-line px-2 py-2 text-sm text-white outline-none focus:border-mint"
                                />
                              </label>
                              <label className="text-xs text-muted">
                                Powtórzenia
                                <input
                                  type="number"
                                  min={1}
                                  step="1"
                                  value={set.reps}
                                  onChange={(event) =>
                                    updateSet(exercise.key, set.key, { reps: event.target.value })
                                  }
                                  className="mt-1 w-full rounded-lg bg-inset border border-line px-2 py-2 text-sm text-white outline-none focus:border-mint"
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => addSet(exercise.key)}
                      aria-label={`Dodaj serię do ${exercise.exerciseName}`}
                      className="mt-2 flex h-9 w-9 items-center justify-center rounded-full bg-mint-strong text-canvas hover:bg-mint text-xl font-bold leading-none transition-colors"
                    >
                      +
                    </button>
                  </article>
                );
              })}
            </div>
            )}

            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="mt-4 w-full py-3 rounded-2xl font-bold bg-inset border border-mint-strong/70 text-mint hover:bg-mint/10 transition-colors"
            >
              Dodaj ćwiczenie
            </button>

            {formError && <p className="mt-4 text-sm text-red-400">{formError}</p>}
            {savedMessage && <p className="mt-4 text-sm text-mint">{savedMessage}</p>}

            <button
              type="button"
              onClick={savePlan}
              disabled={saving}
              className="mt-5 w-full py-3 rounded-2xl font-bold bg-mint-strong text-canvas hover:bg-mint disabled:opacity-60 transition-colors"
            >
              {saving
                ? "Zapisywanie..."
                : editingPlan
                  ? "Zapisz zmiany"
                  : "Zapisz plan"}
            </button>
          </>
        )}
      </section>

      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6"
          onClick={() => setPickerOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exercise-picker-title"
            className="w-full max-w-lg max-h-[80vh] overflow-y-auto bg-surface border border-line rounded-2xl p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex justify-between items-center gap-3">
              <h3 id="exercise-picker-title" className="text-lg font-bold text-white">
                Wybierz ćwiczenie
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="text-sm text-muted hover:text-white"
              >
                Zamknij
              </button>
            </div>
            <ul className="mt-4 space-y-2">
              {exercises.map((exercise) => {
                const art = getExerciseArt(exercise.name);

                return (
                  <li key={exercise.id}>
                    <button
                      type="button"
                      onClick={() => addExercise(exercise)}
                      className="w-full text-left bg-inset border border-line hover:border-mint rounded-xl px-4 py-3 transition-colors flex items-center gap-3"
                    >
                      {art && (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface p-1">
                          <img
                            src={art}
                            alt=""
                            className="max-h-full max-w-full object-contain invert opacity-90"
                          />
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block font-medium text-white">{exercise.name}</span>
                        {exercise.muscleGroup?.name && (
                          <span className="block text-xs text-muted">
                            {[
                              exercise.muscleGroup.name,
                              ...(exercise.secondaryMuscleGroups ?? []).map((g) => g.name),
                            ].join(" · ")}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

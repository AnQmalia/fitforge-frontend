import { useEffect, useState } from "react";
import { getExerciseArt } from "../exerciseArt";
import {
  deleteWorkoutPlan,
  getWorkoutPlans,
  type SavedWorkoutPlan,
  type SavedWorkoutPlanItem,
} from "../api/workoutPlansApi";

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" });
}

function formatTonnage(kg: number) {
  return `${Math.round(kg).toLocaleString("pl-PL")} kg`;
}

function calculatePlanVolume(items: SavedWorkoutPlanItem[]) {
  return items.reduce((sum, item) => sum + item.weight * item.targetReps, 0);
}

function groupExercises(items: SavedWorkoutPlanItem[]) {
  const groups = new Map<number, SavedWorkoutPlanItem[]>();
  for (const item of items) {
    const group = groups.get(item.exerciseOrder) ?? [];
    group.push(item);
    groups.set(item.exerciseOrder, group);
  }

  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([order, sets]) => ({
      order,
      name: sets[0].exerciseName,
      sets: [...sets].sort((a, b) => a.setNumber - b.setNumber),
    }));
}

export default function HistoryTab({
  onEditPlan,
}: {
  onEditPlan?: (plan: SavedWorkoutPlan) => void;
}) {
  const [plans, setPlans] = useState<SavedWorkoutPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<SavedWorkoutPlan | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (!pendingDelete) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !deleting) {
        setPendingDelete(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingDelete, deleting]);

  useEffect(() => {
    const load = async () => {
      try {
        setPlans(await getWorkoutPlans());
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Błąd połączenia z serwerem.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const confirmDelete = async () => {
    if (!pendingDelete) return;

    setDeleting(true);
    setDeleteError("");

    try {
      await deleteWorkoutPlan(pendingDelete.id);
      const deletedId = pendingDelete.id;
      setPlans((current) => current.filter((plan) => plan.id !== deletedId));
      setPendingDelete(null);
    } catch (err: unknown) {
      setDeleteError(
        err instanceof Error ? err.message : "Nie udało się usunąć planu.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const totalSets = plans.reduce((sum, plan) => sum + plan.items.length, 0);
  const totalVolume = plans.reduce(
    (sum, plan) => sum + calculatePlanVolume(plan.items),
    0,
  );

  return (
    <div className="w-full max-w-2xl">
      <h2 className="text-2xl font-bold text-white">Historia</h2>
      <p className="mt-2 text-sm text-muted">
        Zapisane plany treningowe od najnowszego wraz z liczbą serii i łącznym tonażem.
      </p>

      {loading && <p className="mt-6 text-muted">Ładowanie historii...</p>}

      {error && (
        <p className="mt-6 p-4 bg-surface border border-mint/30 text-mint rounded-xl text-sm">
          Serwer backendu nie zwrócił danych (lub jest wyłączony).
        </p>
      )}

      {!loading && !error && plans.length === 0 && (
        <p className="mt-6 text-sm text-muted">
          Nie ma jeszcze zapisanych planów. Ułóż pierwszy w zakładce Plan treningowy.
        </p>
      )}

      {!loading && !error && plans.length > 0 && (
        <>
          <div className="mt-6 grid grid-cols-3 gap-3">
            <article className="bg-surface border border-line rounded-2xl p-4">
              <p className="text-xs text-muted">Zapisane plany</p>
              <p className="mt-1 text-xl font-bold text-white">{plans.length}</p>
            </article>
            <article className="bg-surface border border-line rounded-2xl p-4">
              <p className="text-xs text-muted">Łącznie serii</p>
              <p className="mt-1 text-xl font-bold text-white">{totalSets}</p>
            </article>
            <article className="bg-surface border border-line rounded-2xl p-4">
              <p className="text-xs text-muted">Łączny tonaż</p>
              <p className="mt-1 text-xl font-bold text-mint">
                {formatTonnage(totalVolume)}
              </p>
            </article>
          </div>

          <div className="mt-5 space-y-4">
            {plans.map((plan) => {
              const exercises = groupExercises(plan.items);
              const planVolume = calculatePlanVolume(plan.items);

              return (
                <article key={plan.id} className="bg-surface border border-line rounded-2xl p-5">
                  <div className="flex justify-between gap-3 items-start">
                    <div>
                      <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                      <p className="mt-1 text-xs text-muted">
                        {formatDate(plan.createdAt)} · {exercises.length} ćw. ·{" "}
                        {plan.items.length} serii ·{" "}
                        <span className="text-mint font-medium">
                          {formatTonnage(planVolume)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {onEditPlan && (
                        <button
                          type="button"
                          onClick={() => onEditPlan(plan)}
                          className="text-xs font-semibold text-mist hover:text-white hover:underline"
                        >
                          Edytuj
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError("");
                          setPendingDelete(plan);
                        }}
                        className="text-xs font-semibold text-red-300 hover:underline"
                      >
                        Usuń
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 space-y-3">
                    {exercises.map((exercise) => {
                      const art = getExerciseArt(exercise.name);

                      return (
                        <div key={`${plan.id}-${exercise.order}`}>
                          <div className="flex items-center gap-2.5">
                            {art && (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-inset p-1">
                                <img
                                  src={art}
                                  alt={exercise.name}
                                  className="max-h-full max-w-full object-contain invert opacity-90"
                                />
                              </div>
                            )}
                            <p className="text-sm font-semibold text-white">{exercise.name}</p>
                          </div>
                          <ul className="mt-2 space-y-2">
                            {exercise.sets.map((set) => (
                              <li
                                key={set.id}
                                className="bg-inset border border-line rounded-xl px-3 py-2 text-sm text-mist"
                              >
                                Seria {set.setNumber}: {set.weight} kg × {set.targetReps} powtórzeń
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6"
          onClick={() => {
            if (!deleting) setPendingDelete(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-plan-title"
            className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="delete-plan-title" className="text-xl font-bold text-white">
              Usunąć zapisany plan?
            </h3>
            <p className="mt-3 text-sm text-mist">{pendingDelete.name}</p>
            {deleteError && <p className="mt-3 text-sm text-red-300">{deleteError}</p>}
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
                className="rounded-xl px-4 py-2 text-sm text-muted hover:text-white disabled:opacity-60"
              >
                Anuluj
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60"
              >
                {deleting ? "Usuwanie..." : "Usuń"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

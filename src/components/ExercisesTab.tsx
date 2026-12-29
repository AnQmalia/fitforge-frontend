import { useState, useEffect, useMemo } from "react";
import { getExerciseArt } from "../exerciseArt";
import {
  createExercise,
  deleteExercise,
  getExercises,
  getMuscleGroups,
  updateExercise,
  type Exercise,
  type MuscleGroup,
} from "../api/exercisesApi";
import chestIcon from "../assets/muscles/chest.svg";
import backIcon from "../assets/muscles/back.svg";
import bicepsIcon from "../assets/muscles/biceps.svg";
import tricepsIcon from "../assets/muscles/triceps.svg";
import quadricepsIcon from "../assets/muscles/quadriceps.svg";
import hamstringsIcon from "../assets/muscles/hamstrings.svg";
import shouldersIcon from "../assets/muscles/shoulders.svg";
import hipsIcon from "../assets/muscles/hips.svg";
import absIcon from "../assets/muscles/abs.svg";
import calvesIcon from "../assets/muscles/calves.svg";
import forearmsIcon from "../assets/muscles/forearms.svg";

const muscleIcons: Record<string, string> = {
  "Klatka piersiowa": chestIcon,
  Plecy: backIcon,
  Biceps: bicepsIcon,
  Triceps: tricepsIcon,
  "Czworogłowe uda": quadricepsIcon,
  "Dwugłowe uda": hamstringsIcon,
  Barki: shouldersIcon,
  Biodra: hipsIcon,
  Brzuch: absIcon,
  Łydki: calvesIcon,
  Przedramiona: forearmsIcon,
};

const muscleOrder = [
  "Cardio",
  "Łydki",
  "Czworogłowe uda",
  "Dwugłowe uda",
  "Biodra",
  "Brzuch",
  "Plecy",
  "Klatka piersiowa",
  "Barki",
  "Biceps",
  "Triceps",
  "Przedramiona",
];

function orderGroups(groups: MuscleGroup[]) {
  return groups
    .filter((group) => group.name !== "Nogi")
    .sort((a, b) => {
      const aIndex = muscleOrder.indexOf(a.name);
      const bIndex = muscleOrder.indexOf(b.name);
      return (aIndex === -1 ? muscleOrder.length : aIndex) -
        (bIndex === -1 ? muscleOrder.length : bIndex);
    });
}

function HeartPulseIcon({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <path
        d="M24 39.5c-.4 0-12.8-7.2-16.4-14.4C4.8 20.2 7.2 13.6 13.4 12.8c3.4-.4 6.2 1.2 8.2 4.2 1.1 1.6 1.6 2.2 2.4 2.2s1.3-.6 2.4-2.2c2-3 4.8-4.6 8.2-4.2 6.2.8 8.6 7.4 5.8 12.3C36.8 32.3 24.4 39.5 24 39.5z"
        fill="#E74C3C"
      />
      <path
        d="M7 24.5h7.2l2.6-5.2 4.4 9.2 2.8-4h16"
        fill="none"
        stroke="#1c1c1c"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const emptyForm = {
  name: "",
  muscleGroupId: "",
  secondaryMuscleGroupIds: [] as number[],
  equipmentNeeded: "",
  description: "",
};

const FAVORITES_KEY = "fitforge-favorites";
const PAGE_SIZE = 10;

const fallbackExercises: Exercise[] = [
  {
    id: 1,
    name: "Wyciskanie sztangi na ławce poziomej",
    muscleGroup: { id: 1, name: "Klatka piersiowa" },
    equipmentNeeded: "Sztanga, ławka",
  },
  {
    id: 2,
    name: "Przysiady ze sztangą na plecach",
    muscleGroup: { id: 9, name: "Czworogłowe uda" },
    equipmentNeeded: "Sztanga, stojaki",
  },
  {
    id: 3,
    name: "Martwy ciąg klasyczny",
    muscleGroup: { id: 3, name: "Plecy" },
    equipmentNeeded: "Sztanga",
  },
  {
    id: 4,
    name: "Podciąganie na drążku nachwytem",
    muscleGroup: { id: 3, name: "Plecy" },
    equipmentNeeded: "Drążek",
  },
  {
    id: 5,
    name: "Wyciskanie żołnierskie",
    muscleGroup: { id: 4, name: "Barki" },
    equipmentNeeded: "Sztanga",
  },
  {
    id: 6,
    name: "Uginanie przedramion z hantlami",
    muscleGroup: { id: 5, name: "Biceps" },
    equipmentNeeded: "Hantle",
  },
];

function exerciseCountLabel(count: number) {
  if (count === 1) return "1 ćwiczenie";
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} ćwiczenia`;
  }
  return `${count} ćwiczeń`;
}

function visiblePageNumbers(current: number, total: number) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const pages = new Set([1, total, current - 1, current, current + 1]);
  return [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
}

function readFavorites(): number[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((id) => typeof id === "number")
      : [];
  } catch {
    return [];
  }
}

export default function ExercisesTab() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [muscleGroups, setMuscleGroups] = useState<MuscleGroup[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [selected, setSelected] = useState<Exercise | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<number[]>(readFavorites);
  const [pendingDelete, setPendingDelete] = useState<Exercise | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!selected && !formOpen && !pendingDelete) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelected(null);
        setFormOpen(false);
        setEditingId(null);
        setPendingDelete(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, formOpen, pendingDelete]);

  useEffect(() => {
    const fetchExercises = async () => {
      try {
        const [data, loadedGroups] = await Promise.all([
          getExercises(),
          getMuscleGroups().catch(() => []),
        ]);

        setExercises(data);

        if (loadedGroups.length > 0) {
          setMuscleGroups(loadedGroups);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Błąd połączenia z serwerem.");
        setExercises(fallbackExercises);
      } finally {
        setLoading(false);
      }
    };

    fetchExercises();
  }, []);

  const groups = useMemo(() => {
    if (muscleGroups.length > 0) return orderGroups(muscleGroups);

    const byId = new Map<number, MuscleGroup>();
    for (const exercise of exercises) {
      if (exercise.muscleGroup) byId.set(exercise.muscleGroup.id, exercise.muscleGroup);
      for (const secondary of exercise.secondaryMuscleGroups ?? []) {
        byId.set(secondary.id, secondary);
      }
    }
    return orderGroups(Array.from(byId.values()));
  }, [muscleGroups, exercises]);

  const filteredExercises = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("pl");

    return exercises.filter((exercise) => {
      const matchesName =
        needle.length === 0 ||
        exercise.name.toLocaleLowerCase("pl").includes(needle);
      const exerciseGroupIds = [
        ...(exercise.muscleGroup ? [exercise.muscleGroup.id] : []),
        ...(exercise.secondaryMuscleGroups ?? []).map((group) => group.id),
      ];
      const matchesGroup =
        selectedGroupIds.length === 0 ||
        exerciseGroupIds.some((id) => selectedGroupIds.includes(id));
      const matchesFavorite =
        !favoritesOnly || favoriteIds.includes(exercise.id);

      return matchesName && matchesGroup && matchesFavorite;
    });
  }, [exercises, query, selectedGroupIds, favoritesOnly, favoriteIds]);

  const totalPages = Math.max(1, Math.ceil(filteredExercises.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  const visibleExercises = filteredExercises.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const toggleGroup = (id: number) => {
    setPage(1);
    setSelectedGroupIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  const toggleFavorite = (id: number) => {
    setFavoriteIds((current) => {
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      return next;
    });
  };

  const openForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormError("");
    setFormOpen(true);
  };

  const openEditForm = (exercise: Exercise) => {
    setEditingId(exercise.id);
    setForm({
      name: exercise.name,
      muscleGroupId: exercise.muscleGroup ? String(exercise.muscleGroup.id) : "",
      secondaryMuscleGroupIds: (exercise.secondaryMuscleGroups ?? []).map(
        (group) => group.id,
      ),
      equipmentNeeded: exercise.equipmentNeeded ?? "",
      description: exercise.description ?? "",
    });
    setFormError("");
    setFormOpen(true);
  };

  const toggleFormSecondaryGroup = (id: number) => {
    setForm((current) => ({
      ...current,
      secondaryMuscleGroupIds: current.secondaryMuscleGroupIds.includes(id)
        ? current.secondaryMuscleGroupIds.filter((item) => item !== id)
        : [...current.secondaryMuscleGroupIds, id],
    }));
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditingId(null);
    setFormError("");
  };

  const saveExercise = async () => {
    const name = form.name.trim();
    if (!name) {
      setFormError("Podaj nazwę ćwiczenia.");
      return;
    }
    if (!form.muscleGroupId) {
      setFormError("Wybierz partię mięśniową.");
      return;
    }

    setSaving(true);
    setFormError("");

    const isEditing = editingId !== null;
    const payload = {
      name,
      muscleGroupId: Number(form.muscleGroupId),
      secondaryMuscleGroupIds: form.secondaryMuscleGroupIds,
      equipmentNeeded: form.equipmentNeeded.trim(),
      description: form.description.trim(),
    };

    try {
      const saved = isEditing
        ? await updateExercise(editingId, payload)
        : await createExercise(payload);

      if (isEditing) {
        setExercises((current) =>
          current.map((item) => (item.id === saved.id ? saved : item)),
        );
        setSelected((current) => (current?.id === saved.id ? saved : current));
      } else {
        setExercises((current) => [...current, saved]);
        setQuery("");
        setSelectedGroupIds([]);
        setFavoritesOnly(false);
        setPage(Math.ceil((exercises.length + 1) / PAGE_SIZE));
      }
      setFormOpen(false);
      setEditingId(null);
      setForm(emptyForm);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Błąd połączenia z serwerem.");
    } finally {
      setSaving(false);
    }
  };

  const requestDelete = (exercise: Exercise) => {
    setDeleteError("");
    setPendingDelete(exercise);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;

    setDeleting(true);
    setDeleteError("");

    try {
      await deleteExercise(pendingDelete.id);

      const id = pendingDelete.id;
      setExercises((current) => current.filter((item) => item.id !== id));
      setFavoriteIds((current) => {
        const next = current.filter((item) => item !== id);
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
        return next;
      });
      setSelected((current) => (current?.id === id ? null : current));
      setPendingDelete(null);
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : "Błąd połączenia z serwerem.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4">
      {!loading && (
        <div className="mb-6 space-y-3">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Szukaj ćwiczenia po nazwie"
              aria-label="Szukaj ćwiczenia po nazwie"
              className="w-80 rounded-full border border-line bg-inset px-5 py-2.5 text-base text-white placeholder:text-muted outline-none focus:border-mint sm:w-96"
            />
            {!error ? (
              <button
                type="button"
                onClick={openForm}
                className="justify-self-end rounded-full bg-mint-strong px-4 py-2 text-sm font-semibold text-canvas hover:bg-mint transition-colors"
              >
                Dodaj ćwiczenie
              </button>
            ) : (
              <div />
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Ulubione"
              aria-pressed={favoritesOnly}
              onClick={() => {
                setPage(1);
                setFavoritesOnly((current) => !current);
              }}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border transition-colors ${
                favoritesOnly
                  ? "border-amber-400 bg-amber-950/40 text-amber-200"
                  : "border-line bg-surface text-mist hover:border-mint/50"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="h-5 w-5"
                fill={favoritesOnly ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6.5 4.75h11a1 1 0 0 1 1 1v14.1a.6.6 0 0 1-.94.5L12 16.4l-5.56 4a.6.6 0 0 1-.94-.5V5.75a1 1 0 0 1 1-1Z"
                />
              </svg>
            </button>

            <div className="flex min-w-0 flex-1 flex-wrap justify-center gap-2">
              {filtersOpen &&
                groups.map((group) => {
                  const active = selectedGroupIds.includes(group.id);
                  const icon = muscleIcons[group.name];
                  const isPulse = group.name === "Cardio";
                  return (
                    <button
                      key={group.id}
                      type="button"
                      aria-label={group.name}
                      title={group.name}
                      aria-pressed={active}
                      onClick={() => toggleGroup(group.id)}
                      className={
                        icon || isPulse
                          ? `flex h-12 w-12 items-center justify-center overflow-hidden rounded-md border transition-colors ${
                              active
                                ? "border-mint bg-surface"
                                : "border-line bg-inset hover:border-mint/50"
                            }`
                          : `rounded-md border px-3 py-1.5 text-sm transition-colors ${
                              active
                                ? "border-mint bg-mint/15 text-mint"
                                : "border-line bg-inset text-mist hover:border-mint/50"
                            }`
                      }
                    >
                      {isPulse ? (
                        <HeartPulseIcon />
                      ) : icon ? (
                        <img src={icon} alt="" className="h-11 w-11" />
                      ) : (
                        group.name
                      )}
                    </button>
                  );
                })}
            </div>

            <button
              type="button"
              aria-label="Filtry"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border transition-colors ${
                filtersOpen || selectedGroupIds.length > 0
                  ? "border-mint bg-mint/15 text-mint"
                  : "border-line bg-surface text-mist hover:border-mint/50"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
                <circle cx="9" cy="7" r="2.1" fill="currentColor" stroke="none" />
                <circle cx="15" cy="12" r="2.1" fill="currentColor" stroke="none" />
                <circle cx="8" cy="17" r="2.1" fill="currentColor" stroke="none" />
              </svg>
            </button>
          </div>
        </div>
      )}
      {loading && (
        <div className="text-center text-muted py-12 text-lg">
          Pobieranie ćwiczeń...
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 bg-surface border border-mint/30 text-mint rounded-xl text-center text-sm">
          Serwer backendu nie zwrócił danych (lub jest wyłączony).
        </div>
      )}

      {!loading && visibleExercises.length === 0 && (
        <p className="py-8 text-center text-sm text-muted">
          Brak ćwiczeń dla tych filtrów.
        </p>
      )}

      {!loading && visibleExercises.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleExercises.map((exercise) => {
            const art = getExerciseArt(exercise.name);
            const groupName = exercise.muscleGroup?.name;
            const groupIcon = groupName ? muscleIcons[groupName] : undefined;
            const isCardio = groupName === "Cardio";

            return (
              <div
                key={exercise.id}
                className="bg-surface border border-line rounded-2xl p-6 hover:border-mint/60 transition-colors flex flex-col justify-between group"
              >
                <div>
                  {(art || groupIcon || isCardio) && (
                    <div className="relative mb-4 flex h-44 items-center justify-center overflow-hidden rounded-xl border border-line bg-inset p-3">
                      {art ? (
                        <img
                          src={art}
                          alt={exercise.name}
                          loading="lazy"
                          className="max-h-36 max-w-full object-contain invert opacity-90"
                        />
                      ) : isCardio ? (
                        <HeartPulseIcon className="h-20 w-20" />
                      ) : groupIcon ? (
                        <img
                          src={groupIcon}
                          alt={groupName ?? ""}
                          className="h-20 w-20 object-contain"
                        />
                      ) : null}

                      {art && (groupIcon || isCardio) && (
                        <div
                          title={groupName}
                          className="absolute right-2 bottom-2 flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface/90 p-0.5"
                        >
                          {isCardio ? (
                            <HeartPulseIcon className="h-8 w-8" />
                          ) : (
                            <img
                              src={groupIcon}
                              alt=""
                              className="h-9 w-9 object-contain"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex justify-between items-start gap-2 mb-3">
                    <h3 className="text-lg font-bold text-white group-hover:text-mint transition-colors">
                      {exercise.name}
                    </h3>
                    <button
                      type="button"
                      aria-pressed={favoriteIds.includes(exercise.id)}
                      aria-label={
                        favoriteIds.includes(exercise.id)
                          ? "Usuń z ulubionych"
                          : "Dodaj do ulubionych"
                      }
                      onClick={() => toggleFavorite(exercise.id)}
                      className={`text-lg leading-none ${
                        favoriteIds.includes(exercise.id)
                          ? "text-amber-300"
                          : "text-muted hover:text-amber-200"
                      }`}
                    >
                      {favoriteIds.includes(exercise.id) ? "★" : "☆"}
                    </button>
                  </div>

                  <div className="space-y-2 text-sm text-mist">
                    {(exercise.muscleGroup?.name ||
                      (exercise.secondaryMuscleGroups?.length ?? 0) > 0) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-muted">
                          {(exercise.secondaryMuscleGroups?.length ?? 0) > 0
                            ? "Partie:"
                            : "Partia:"}
                        </span>
                        {exercise.muscleGroup?.name && (
                          <span className="font-medium text-mint bg-mint/10 px-2 py-0.5 rounded border border-mint/25">
                            {exercise.muscleGroup.name}
                          </span>
                        )}
                        {(exercise.secondaryMuscleGroups ?? []).map((group) => (
                          <span
                            key={group.id}
                            title="Partia pomocnicza"
                            className="text-xs text-mist bg-inset px-2 py-0.5 rounded border border-line"
                          >
                            {group.name}
                          </span>
                        ))}
                      </div>
                    )}
                    {exercise.equipmentNeeded && (
                      <p className="text-muted">
                        <span className="text-muted font-medium">Sprzęt:</span>{" "}
                        {exercise.equipmentNeeded}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-line flex justify-between items-center text-xs text-muted">
                  <button
                    type="button"
                    onClick={() => setSelected(exercise)}
                    className="text-mint font-semibold hover:underline"
                  >
                    Szczegóły &rarr;
                  </button>
                  {!error && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openEditForm(exercise)}
                        className="font-semibold text-mist hover:text-white hover:underline"
                      >
                        Edytuj
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDelete(exercise)}
                        className="font-semibold text-red-300 hover:underline"
                      >
                        Usuń
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && filteredExercises.length > 0 && (
        <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
          <p className="text-sm text-muted">
            {exerciseCountLabel(filteredExercises.length)}
            {totalPages > 1 ? ` · strona ${currentPage} z ${totalPages}` : ""}
          </p>
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setPage(Math.max(1, currentPage - 1))}
                disabled={currentPage <= 1}
                className="rounded-full border border-line bg-surface px-4 py-2 text-sm text-mist hover:border-mint/50 disabled:opacity-40"
              >
                Poprzednia
              </button>
              {visiblePageNumbers(currentPage, totalPages).map((pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  onClick={() => setPage(pageNumber)}
                  aria-current={pageNumber === currentPage ? "page" : undefined}
                  className={`h-10 min-w-10 rounded-full border px-3 text-sm transition-colors ${
                    pageNumber === currentPage
                      ? "border-mint bg-mint/15 text-mint"
                      : "border-line bg-surface text-mist hover:border-mint/50"
                  }`}
                >
                  {pageNumber}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage >= totalPages}
                className="rounded-full border border-line bg-surface px-4 py-2 text-sm text-mist hover:border-mint/50 disabled:opacity-40"
              >
                Następna
              </button>
            </div>
          )}
        </div>
      )}

      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6"
          onClick={closeForm}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-exercise-title"
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-surface border border-line rounded-2xl p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex justify-between items-start gap-4">
              <h3 id="add-exercise-title" className="text-xl font-bold text-white">
                {editingId !== null ? "Edytuj ćwiczenie" : "Nowe ćwiczenie"}
              </h3>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="text-muted hover:text-white text-sm disabled:opacity-60"
              >
                Zamknij
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <label className="block text-sm text-mist">
                Nazwa
                <input
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, name: event.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-line bg-inset px-3 py-2 text-white outline-none focus:border-mint"
                />
              </label>

              <label className="block text-sm text-mist">
                Partia główna
                <select
                  value={form.muscleGroupId}
                  onChange={(event) => {
                    const nextPrimaryId = Number(event.target.value);
                    setForm((current) => ({
                      ...current,
                      muscleGroupId: event.target.value,
                      secondaryMuscleGroupIds: current.secondaryMuscleGroupIds.filter(
                        (id) => id !== nextPrimaryId,
                      ),
                    }));
                  }}
                  className="mt-1 w-full rounded-xl border border-line bg-inset px-3 py-2 text-white outline-none focus:border-mint"
                >
                  <option value="">Wybierz</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="block text-sm text-mist">
                <span>Partie pomocnicze (opcjonalnie)</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {groups
                    .filter((group) => String(group.id) !== form.muscleGroupId)
                    .map((group) => {
                      const active = form.secondaryMuscleGroupIds.includes(group.id);
                      return (
                        <button
                          key={group.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleFormSecondaryGroup(group.id)}
                          className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                            active
                              ? "border-mint bg-mint/15 text-mint"
                              : "border-line bg-inset text-mist hover:border-mint/50"
                          }`}
                        >
                          {group.name}
                        </button>
                      );
                    })}
                </div>
              </div>

              <label className="block text-sm text-mist">
                Sprzęt
                <input
                  value={form.equipmentNeeded}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      equipmentNeeded: event.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-line bg-inset px-3 py-2 text-white outline-none focus:border-mint"
                />
              </label>

              <label className="block text-sm text-mist">
                Opis
                <textarea
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  rows={3}
                  className="mt-1 w-full rounded-xl border border-line bg-inset px-3 py-2 text-white outline-none focus:border-mint"
                />
              </label>

              {formError && (
                <p className="text-sm text-red-300">{formError}</p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-xl px-4 py-2 text-sm text-muted hover:text-white disabled:opacity-60"
                >
                  Anuluj
                </button>
                <button
                  type="button"
                  onClick={saveExercise}
                  disabled={saving}
                  className="rounded-xl bg-mint-strong px-4 py-2 text-sm font-semibold text-canvas hover:bg-mint disabled:opacity-60 transition-colors"
                >
                  {saving ? "Zapisywanie..." : "Zapisz"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-6"
          onClick={() => {
            if (!deleting) setPendingDelete(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-exercise-title"
            className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="delete-exercise-title" className="text-xl font-bold text-white">
              Usunąć ćwiczenie?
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

      {selected && (() => {
        const selectedArt = getExerciseArt(selected.name);
        const selectedGroup = selected.muscleGroup?.name;
        const selectedGroupIcon = selectedGroup ? muscleIcons[selectedGroup] : undefined;
        const selectedIsCardio = selectedGroup === "Cardio";
        const selectedSecondary = selected.secondaryMuscleGroups ?? [];
        const allChipGroups = [
          ...(selected.muscleGroup ? [{ ...selected.muscleGroup, primary: true }] : []),
          ...selectedSecondary.map((group) => ({ ...group, primary: false })),
        ];

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6"
            onClick={() => setSelected(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="exercise-details-title"
              className="w-full max-w-lg bg-surface border border-line rounded-2xl p-6 shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex justify-between items-start gap-4">
                <h3
                  id="exercise-details-title"
                  className="text-xl font-bold text-white"
                >
                  {selected.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-muted hover:text-white text-sm"
                >
                  Zamknij
                </button>
              </div>

              {(selectedArt || selectedGroupIcon || selectedIsCardio) && (
                <div className="relative mt-4 flex h-56 items-center justify-center overflow-hidden rounded-xl border border-line bg-inset p-4">
                  {selectedArt ? (
                    <img
                      src={selectedArt}
                      alt={selected.name}
                      className="max-h-48 max-w-full object-contain invert opacity-90"
                    />
                  ) : selectedIsCardio ? (
                    <HeartPulseIcon className="h-24 w-24" />
                  ) : selectedGroupIcon ? (
                    <img
                      src={selectedGroupIcon}
                      alt={selectedGroup ?? ""}
                      className="h-24 w-24 object-contain"
                    />
                  ) : null}

                  {selectedArt && allChipGroups.length > 0 && (
                    <div className="absolute right-3 bottom-3 flex items-center gap-1.5">
                      {allChipGroups.map((group) => {
                        const chipIcon = muscleIcons[group.name];
                        const chipIsCardio = group.name === "Cardio";
                        if (!chipIcon && !chipIsCardio) return null;
                        return (
                          <div
                            key={`${group.primary ? "p" : "s"}-${group.id}`}
                            title={
                              group.primary
                                ? `${group.name} (główna)`
                                : `${group.name} (pomocnicza)`
                            }
                            className={`flex items-center justify-center rounded-lg border bg-surface/90 p-1 ${
                              group.primary
                                ? "h-12 w-12 border-mint/60"
                                : "h-10 w-10 border-line opacity-85"
                            }`}
                          >
                            {chipIsCardio ? (
                              <HeartPulseIcon
                                className={group.primary ? "h-10 w-10" : "h-8 w-8"}
                              />
                            ) : (
                              <img
                                src={chipIcon}
                                alt=""
                                className={
                                  group.primary
                                    ? "h-10 w-10 object-contain"
                                    : "h-8 w-8 object-contain"
                                }
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 space-y-2 text-sm text-mist">
                {selected.muscleGroup?.name && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-muted">Partia główna:</span>
                    <span className="font-medium text-mint bg-mint/10 px-2 py-0.5 rounded border border-mint/25">
                      {selected.muscleGroup.name}
                    </span>
                  </div>
                )}
                {selectedSecondary.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-muted">Partie pomocnicze:</span>
                    {selectedSecondary.map((group) => (
                      <span
                        key={group.id}
                        className="text-xs text-mist bg-inset px-2 py-0.5 rounded border border-line"
                      >
                        {group.name}
                      </span>
                    ))}
                  </div>
                )}
                {selected.equipmentNeeded && (
                  <p>
                    <span className="text-muted">Sprzęt: </span>
                    {selected.equipmentNeeded}
                  </p>
                )}
                <p className="pt-2 text-mist leading-relaxed">
                  {selected.description || "Opis ćwiczenia."}
                </p>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

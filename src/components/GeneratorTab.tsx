import { useEffect, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  generateWorkoutPlan,
  type GeneratedWorkoutPlanResponse,
} from "../api/aiWorkoutApi";

const STORAGE_KEY = "fitforge-survey";
const PLAN_STORAGE_KEY = "fitforge-generated-plan";

const GENDERS = ["Kobieta", "Mężczyzna", "Inna"] as const;
const EXPERIENCE_LEVELS = [
  "Początkujący",
  "Średniozaawansowany",
  "Zaawansowany",
] as const;
const GOALS = [
  "Schudnąć",
  "Zbudować masę mięśniową",
  "Zwiększyć siłę",
  "Poprawić kondycję",
  "Utrzymać formę",
] as const;
const EQUIPMENT_OPTIONS = [
  "Pełna siłownia",
  "Hantle i ławka",
  "Sztanga i hantle",
  "Drążek i mata",
  "Brak sprzętu (w domu)",
] as const;

const surveySchema = z.object({
  age: z
    .string()
    .refine((value) => {
      const age = Number(value);
      return value !== "" && Number.isInteger(age) && age >= 14 && age <= 100;
    }, "Podaj wiek od 14 do 100 lat."),
  gender: z.enum(GENDERS, { error: "Wybierz płeć." }),
  weight: z
    .string()
    .refine((value) => {
      const weight = Number(value);
      return value !== "" && !Number.isNaN(weight) && weight >= 30 && weight <= 300;
    }, "Podaj wagę od 30 do 300 kg."),
  height: z
    .string()
    .refine((value) => {
      const height = Number(value);
      return (
        value !== "" &&
        Number.isInteger(height) &&
        height >= 100 &&
        height <= 250
      );
    }, "Podaj wzrost od 100 do 250 cm."),
  experience: z.enum(EXPERIENCE_LEVELS, {
    error: "Wybierz poziom doświadczenia.",
  }),
  goal: z.enum(GOALS, { error: "Wybierz cel." }),
  equipment: z.enum(EQUIPMENT_OPTIONS, { error: "Wybierz dostępny sprzęt." }),
});

type Survey = z.infer<typeof surveySchema>;
type GeneratedPlan = GeneratedWorkoutPlanResponse;

const emptySurvey: Survey = {
  age: "",
  gender: "" as Survey["gender"],
  weight: "",
  height: "",
  experience: "" as Survey["experience"],
  goal: "" as Survey["goal"],
  equipment: "" as Survey["equipment"],
};

function loadSurvey(): Survey | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Survey>;
    return { ...emptySurvey, ...parsed };
  } catch {
    return null;
  }
}

function loadGeneratedPlan(): GeneratedPlan | null {
  try {
    const raw = localStorage.getItem(PLAN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GeneratedPlan>;
    if (!parsed.planContent) return null;
    return {
      planContent: parsed.planContent,
      source: parsed.source,
    };
  } catch {
    return null;
  }
}

export default function GeneratorTab() {
  const [saved, setSaved] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<GeneratedPlan | null>(
    loadGeneratedPlan,
  );
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Survey>({
    resolver: zodResolver(surveySchema),
    defaultValues: emptySurvey,
  });

  useEffect(() => {
    const stored = loadSurvey();
    if (stored) {
      reset(stored);
      setSaved(true);
    }
  }, [reset]);

  const markUnsaved = () => setSaved(false);

  const generatePlan = async (currentSurvey: Survey) => {
    setGenerating(true);
    setGenerateError("");

    try {
      const nextPlan = await generateWorkoutPlan({
        fitnessGoal: currentSurvey.goal,
        experienceLevel: currentSurvey.experience,
        equipmentAvailable: currentSurvey.equipment,
      });

      setGeneratedPlan(nextPlan);
      localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(nextPlan));
    } catch (err: unknown) {
      setGenerateError(
        err instanceof Error
          ? err.message
          : "Błąd połączenia z serwerem przy generowaniu planu.",
      );
    } finally {
      setGenerating(false);
    }
  };

  const onSubmit = handleSubmit(async (survey) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(survey));
    setSaved(true);
    await generatePlan(survey);
  });

  return (
    <div className="w-full max-w-2xl space-y-6">
      <form
        onSubmit={onSubmit}
        className="w-full bg-surface border border-line rounded-2xl p-8"
        noValidate
      >
        <h2 className="text-2xl font-bold text-white">Ankieta</h2>
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Wiek" error={errors.age?.message}>
            <input
              type="number"
              min={14}
              max={100}
              inputMode="numeric"
              placeholder="np. 25"
              className={inputClass(Boolean(errors.age))}
              {...register("age", { onChange: markUnsaved })}
            />
          </Field>

          <Field label="Płeć" error={errors.gender?.message}>
            <select
              className={inputClass(Boolean(errors.gender))}
              {...register("gender", { onChange: markUnsaved })}
            >
              <option value="">Wybierz</option>
              {GENDERS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Waga (kg)" error={errors.weight?.message}>
            <input
              type="number"
              min={30}
              max={300}
              step="0.1"
              inputMode="decimal"
              placeholder="np. 72"
              className={inputClass(Boolean(errors.weight))}
              {...register("weight", { onChange: markUnsaved })}
            />
          </Field>

          <Field label="Wzrost (cm)" error={errors.height?.message}>
            <input
              type="number"
              min={100}
              max={250}
              inputMode="numeric"
              placeholder="np. 178"
              className={inputClass(Boolean(errors.height))}
              {...register("height", { onChange: markUnsaved })}
            />
          </Field>
        </div>

        <div className="mt-4 space-y-4">
          <Field label="Poziom doświadczenia" error={errors.experience?.message}>
            <select
              className={inputClass(Boolean(errors.experience))}
              {...register("experience", { onChange: markUnsaved })}
            >
              <option value="">Wybierz</option>
              {EXPERIENCE_LEVELS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Co chcesz osiągnąć?" error={errors.goal?.message}>
            <select
              className={inputClass(Boolean(errors.goal))}
              {...register("goal", { onChange: markUnsaved })}
            >
              <option value="">Wybierz</option>
              {GOALS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Dostępny sprzęt" error={errors.equipment?.message}>
            <select
              className={inputClass(Boolean(errors.equipment))}
              {...register("equipment", { onChange: markUnsaved })}
            >
              <option value="">Wybierz</option>
              {EQUIPMENT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {saved && (
          <p className="mt-5 text-sm text-mint bg-mint/10 border border-mint/30 rounded-xl px-4 py-3">
            Ankieta zapisana. Możesz zmienić odpowiedzi i zapisać je ponownie.
          </p>
        )}

        <button
          type="submit"
          disabled={generating}
          className="mt-6 w-full py-3 rounded-2xl font-bold bg-mint-strong text-canvas hover:bg-mint disabled:opacity-60 transition-colors"
        >
          {generating
            ? "Generowanie propozycji planu..."
            : "Zapisz ankietę i wygeneruj plan"}
        </button>
      </form>

      {generateError && (
        <div className="rounded-2xl border border-red-700/60 bg-red-950/40 p-5 text-sm text-red-200">
          {generateError}
        </div>
      )}

      {generatedPlan && (
        <section className="w-full rounded-2xl border border-line bg-surface p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl font-bold text-white">
              Propozycja planu treningowego
            </h3>
            {generatedPlan.source === "gemini" && (
              <span className="rounded-full border border-mint/30 bg-mint/10 px-3 py-1 text-xs font-medium text-mint">
                Google Gemini
              </span>
            )}
          </div>

          <div className="mt-4 whitespace-pre-wrap rounded-xl border border-line bg-inset p-5 text-sm leading-relaxed text-mist">
            {generatedPlan.planContent}
          </div>
        </section>
      )}
    </div>
  );
}

function inputClass(invalid: boolean) {
  return `w-full rounded-xl bg-inset border px-3 py-2.5 text-white placeholder:text-muted outline-none transition-colors ${
    invalid
      ? "border-red-500 focus:border-red-400"
      : "border-line focus:border-mint"
  }`;
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="block mb-1.5 text-sm font-medium text-mist">
        {label}
      </span>
      {children}
      {error && (
        <span className="block mt-1 text-xs text-red-400">{error}</span>
      )}
    </label>
  );
}

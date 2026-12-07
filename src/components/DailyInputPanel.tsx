import { RotateCcw } from 'lucide-react';
import { ParsedVoiceLog } from '../ai/geminiTwinClient';
import {
  DailyBiometricLog,
  DEMO_PROFILE,
  SLEEP_QUALITY_OPTIONS,
  SleepQuality,
  WORKOUT_INTENSITY_OPTIONS,
  WorkoutIntensity,
} from '../data/demoProfile';
import { VoiceLogIntake } from './VoiceLogIntake';

interface DailyInputPanelProps {
  days: DailyBiometricLog[];
  selectedDayIndex: number;
  onSelectDay: (index: number) => void;
  onUpdateDay: (index: number, updated: DailyBiometricLog) => void;
  onResetDay: (index: number) => void;
}

function clampNumber(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) {
    return min;
  }
  return Math.max(min, Math.min(max, value));
}

function getStressDescriptor(level: number): { label: string; toneClass: string } {
  if (level <= 3) {
    return { label: 'Low', toneClass: 'text-emerald-400' };
  }
  if (level <= 6) {
    return { label: 'Moderate', toneClass: 'text-cyan-300' };
  }
  if (level <= 8) {
    return { label: 'Elevated', toneClass: 'text-amber-300' };
  }
  return { label: 'High', toneClass: 'text-rose-400' };
}

export function DailyInputPanel({
  days,
  selectedDayIndex,
  onSelectDay,
  onUpdateDay,
  onResetDay,
}: DailyInputPanelProps) {
  const selectedDay = days[selectedDayIndex] ?? days[0];
  const stressInfo = getStressDescriptor(selectedDay.stressLevel);

  const updateField = <K extends keyof DailyBiometricLog>(
    field: K,
    value: DailyBiometricLog[K]
  ) => {
    onUpdateDay(selectedDayIndex, {
      ...selectedDay,
      [field]: value,
    });
  };

  const updateMealField = (
    field: keyof DailyBiometricLog['meals'],
    value: number
  ) => {
    onUpdateDay(selectedDayIndex, {
      ...selectedDay,
      meals: {
        ...selectedDay.meals,
        [field]: value,
      },
    });
  };

  const handleConfirmVoiceLog = (parsed: ParsedVoiceLog) => {
    onUpdateDay(selectedDayIndex, {
      ...selectedDay,
      sleepHours: parsed.sleepHours ?? selectedDay.sleepHours,
      meals: {
        calories: parsed.meals.calories ?? selectedDay.meals.calories,
        proteinG: parsed.meals.proteinG ?? selectedDay.meals.proteinG,
        sugarG: parsed.meals.sugarG ?? selectedDay.meals.sugarG,
      },
      hydrationLiters: parsed.hydrationLiters ?? selectedDay.hydrationLiters,
      steps: parsed.steps ?? selectedDay.steps,
      workoutMinutes: parsed.workoutMinutes ?? selectedDay.workoutMinutes,
      screenHours: parsed.screenHours ?? selectedDay.screenHours,
      stressLevel: parsed.stressLevel ?? selectedDay.stressLevel,
      focusHours: parsed.focusHours ?? selectedDay.focusHours,
    });
  };

  return (
    <section
      id="daily-log"
      aria-labelledby="daily-log-heading"
      className="rounded-lg border border-slate-800 bg-[#0B0F19]"
    >
      {/* Top Header + Profile Metadata + Reset */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
        <div className="min-w-0">
          <h2
            id="daily-log-heading"
            className="font-display text-lg font-semibold tracking-tight text-slate-100"
          >
            7-Day Biometric Input Panel
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span className="text-slate-200">{DEMO_PROFILE.name}</span>
            <span aria-hidden="true">·</span>
            <span>Day {selectedDay.dayNumber} ({selectedDay.dayLabel})</span>
            <span aria-hidden="true">·</span>
            <span className="text-cyan-300">{selectedDay.profileTag}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onResetDay(selectedDayIndex)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-800 bg-[#07090E] px-3.5 py-2 text-xs font-medium text-slate-300 whitespace-nowrap shrink-0 transition-colors hover:border-slate-700 hover:bg-slate-800/70 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[36px] md:px-3 md:py-1.5"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Reset Day</span>
        </button>
      </div>

      {/* 7-Day Selector Bar */}
      <div className="border-b border-slate-800 px-5 py-3">
        <div
          role="tablist"
          aria-label="Select day of 7-day profile"
          className="flex gap-1.5 overflow-x-auto pb-0.5 sm:grid sm:grid-cols-7 sm:overflow-visible sm:pb-0"
        >
          {days.map((day, index) => {
            const isSelected = index === selectedDayIndex;
            return (
              <button
                key={day.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectDay(index)}
                className={`flex min-h-[48px] min-w-[56px] shrink-0 flex-col items-center justify-center rounded-md px-2 py-2 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-w-0 cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-500/15 text-slate-100 ring-1 ring-inset ring-cyan-400/60'
                    : 'bg-[#07090E] text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                <span className="text-xs font-semibold whitespace-nowrap">
                  {day.dayShort}
                </span>
                <span
                  className={`mt-0.5 hidden font-mono text-[11px] truncate max-w-full sm:block ${
                    isSelected ? 'text-cyan-300' : 'text-slate-500'
                  }`}
                >
                  {day.profileTag.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Voice & Natural-Language Daily Log Input */}
      <VoiceLogIntake
        selectedDay={selectedDay}
        onConfirmParsedLog={handleConfirmVoiceLog}
      />

      {/* 4-Column Hairline-Divided Input Grid */}
      <div className="grid grid-cols-1 divide-y divide-slate-800 md:grid-cols-2 md:divide-y-0 xl:grid-cols-4 xl:divide-x">
        {/* Group 1: Sleep & Recovery */}
        <div className="flex flex-col gap-4 px-5 py-5 md:border-b md:border-r md:border-slate-800 xl:border-b-0 xl:border-r-0">
          <div className="text-xs font-semibold tracking-wide text-slate-300">
            01. Sleep & Recovery
          </div>

          <NumericField
            id="input-sleep-hours"
            label="Sleep Duration"
            value={selectedDay.sleepHours}
            unit="hrs"
            min={0}
            max={16}
            step={0.1}
            onChange={(val) => updateField('sleepHours', clampNumber(val, 0, 16))}
          />

          <div>
            <span className="mb-2 block text-xs text-slate-400">Sleep Quality</span>
            <div
              className="grid grid-cols-2 gap-1 rounded-md bg-[#07090E] p-1"
              role="radiogroup"
              aria-label="Sleep quality"
            >
              {SLEEP_QUALITY_OPTIONS.map((option: SleepQuality) => {
                const active = selectedDay.sleepQuality === option;
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => updateField('sleepQuality', option)}
                    className={`min-h-[44px] rounded px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[34px] ${
                      active
                        ? 'bg-slate-800 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Group 2: Meals & Hydration */}
        <div className="flex flex-col gap-4 px-5 py-5 md:border-b md:border-slate-800 xl:border-b-0">
          <div className="text-xs font-semibold tracking-wide text-slate-300">
            02. Meals & Hydration
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumericField
              id="input-calories"
              label="Calories"
              value={selectedDay.meals.calories}
              unit="kcal"
              min={500}
              max={6000}
              step={10}
              onChange={(val) => updateMealField('calories', clampNumber(val, 500, 6000))}
            />
            <NumericField
              id="input-protein"
              label="Protein"
              value={selectedDay.meals.proteinG}
              unit="g"
              min={0}
              max={400}
              step={1}
              onChange={(val) => updateMealField('proteinG', clampNumber(val, 0, 400))}
            />
            <NumericField
              id="input-sugar"
              label="Sugar"
              value={selectedDay.meals.sugarG}
              unit="g"
              min={0}
              max={300}
              step={1}
              onChange={(val) => updateMealField('sugarG', clampNumber(val, 0, 300))}
            />
            <NumericField
              id="input-hydration"
              label="Hydration"
              value={selectedDay.hydrationLiters}
              unit="L"
              min={0}
              max={8}
              step={0.1}
              onChange={(val) => updateField('hydrationLiters', clampNumber(val, 0, 8))}
            />
          </div>
        </div>

        {/* Group 3: Movement & Training */}
        <div className="flex flex-col gap-4 px-5 py-5 md:border-r md:border-slate-800 xl:border-r-0">
          <div className="text-xs font-semibold tracking-wide text-slate-300">
            03. Activity & Workout
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumericField
              id="input-steps"
              label="Daily Steps"
              value={selectedDay.steps}
              unit="steps"
              min={0}
              max={50000}
              step={100}
              onChange={(val) => updateField('steps', clampNumber(val, 0, 50000))}
            />
            <NumericField
              id="input-workout-min"
              label="Workout"
              value={selectedDay.workoutMinutes}
              unit="min"
              min={0}
              max={300}
              step={5}
              onChange={(val) => updateField('workoutMinutes', clampNumber(val, 0, 300))}
            />
          </div>

          <div>
            <span className="mb-2 block text-xs text-slate-400">Workout Intensity</span>
            <div
              className="grid grid-cols-2 gap-1 rounded-md bg-[#07090E] p-1"
              role="radiogroup"
              aria-label="Workout intensity"
            >
              {WORKOUT_INTENSITY_OPTIONS.map((option: WorkoutIntensity) => {
                const active = selectedDay.workoutIntensity === option;
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => updateField('workoutIntensity', option)}
                    className={`min-h-[44px] rounded px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[34px] ${
                      active
                        ? 'bg-slate-800 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Group 4: Sedentary Load, Stress & Focus */}
        <div className="flex flex-col gap-4 px-5 py-5">
          <div className="text-xs font-semibold tracking-wide text-slate-300">
            04. Load, Stress & Focus
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <NumericField
              id="input-sitting"
              label="Sitting"
              value={selectedDay.sittingHours}
              unit="hrs"
              min={0}
              max={24}
              step={0.2}
              onChange={(val) => updateField('sittingHours', clampNumber(val, 0, 24))}
            />
            <NumericField
              id="input-screen"
              label="Screen"
              value={selectedDay.screenHours}
              unit="hrs"
              min={0}
              max={24}
              step={0.2}
              onChange={(val) => updateField('screenHours', clampNumber(val, 0, 24))}
            />
            <NumericField
              id="input-focus"
              label="Focus"
              value={selectedDay.focusHours}
              unit="hrs"
              min={0}
              max={16}
              step={0.2}
              onChange={(val) => updateField('focusHours', clampNumber(val, 0, 16))}
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <label htmlFor="input-stress" className="text-xs text-slate-400">
                Stress Level
              </label>
              <div className="flex items-baseline gap-2 font-mono tabular-nums">
                <span className={`text-xs font-medium ${stressInfo.toneClass}`}>
                  {stressInfo.label}
                </span>
                <span className="text-sm font-semibold text-slate-100">
                  {selectedDay.stressLevel}
                  <span className="text-xs font-normal text-slate-500"> / 10</span>
                </span>
              </div>
            </div>
            <input
              id="input-stress"
              type="range"
              min={1}
              max={10}
              step={1}
              value={selectedDay.stressLevel}
              onChange={(e) =>
                updateField('stressLevel', clampNumber(Number(e.target.value), 1, 10))
              }
              className="h-2 w-full cursor-pointer appearance-none rounded-sm bg-slate-800 accent-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums text-slate-500">
              <span>1 Calm</span>
              <span>5 Moderate</span>
              <span>10 Peak</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface NumericFieldProps {
  id: string;
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

function NumericField({
  id,
  label,
  value,
  unit,
  min,
  max,
  step,
  onChange,
}: NumericFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs text-slate-400 whitespace-nowrap">
        {label}
      </label>
      <div className="flex items-center rounded-md border border-slate-800 bg-[#07090E] px-2.5 focus-within:border-cyan-400/70 focus-within:ring-1 focus-within:ring-cyan-400/40">
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="min-h-[44px] w-full bg-transparent font-mono text-sm font-medium tabular-nums text-slate-100 focus:outline-none md:min-h-[36px]"
        />
        <span className="ml-1.5 shrink-0 font-mono text-[11px] text-slate-500">
          {unit}
        </span>
      </div>
    </div>
  );
}

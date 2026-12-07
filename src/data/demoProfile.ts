export enum SleepQuality {
  Poor = 'Poor',
  Fair = 'Fair',
  Good = 'Good',
  Restorative = 'Restorative',
}

export enum WorkoutIntensity {
  Rest = 'Rest',
  Light = 'Light',
  Moderate = 'Moderate',
  High = 'High',
}

export interface DailyMeals {
  calories: number;
  proteinG: number;
  sugarG: number;
}

export interface DailyBiometricLog {
  id: string;
  dayShort: string;
  dayLabel: string;
  dayNumber: number;
  profileTag: string;
  sleepHours: number;
  sleepQuality: SleepQuality;
  meals: DailyMeals;
  hydrationLiters: number;
  steps: number;
  workoutMinutes: number;
  workoutIntensity: WorkoutIntensity;
  sittingHours: number;
  screenHours: number;
  stressLevel: number;
  focusHours: number;
}

export interface DemoUserProfile {
  name: string;
  age: number;
  heightCm: number;
  focusGoal: string;
  days: DailyBiometricLog[];
}

export const SLEEP_QUALITY_OPTIONS: SleepQuality[] = [
  SleepQuality.Poor,
  SleepQuality.Fair,
  SleepQuality.Good,
  SleepQuality.Restorative,
];

export const WORKOUT_INTENSITY_OPTIONS: WorkoutIntensity[] = [
  WorkoutIntensity.Rest,
  WorkoutIntensity.Light,
  WorkoutIntensity.Moderate,
  WorkoutIntensity.High,
];

export const DEMO_PROFILE: DemoUserProfile = {
  name: 'Aarav Mehta',
  age: 26,
  heightCm: 175,
  focusGoal: 'Hybrid endurance & metabolic recovery',
  days: [
    {
      id: 'day-1',
      dayShort: 'Mon',
      dayLabel: 'Monday',
      dayNumber: 1,
      profileTag: 'Balanced Baseline',
      sleepHours: 7.4,
      sleepQuality: SleepQuality.Good,
      meals: {
        calories: 2180,
        proteinG: 138,
        sugarG: 34,
      },
      hydrationLiters: 2.6,
      steps: 9420,
      workoutMinutes: 45,
      workoutIntensity: WorkoutIntensity.Moderate,
      sittingHours: 7.2,
      screenHours: 6.8,
      stressLevel: 4,
      focusHours: 6.2,
    },
    {
      id: 'day-2',
      dayShort: 'Tue',
      dayLabel: 'Tuesday',
      dayNumber: 2,
      profileTag: 'Heavy Workout Day',
      sleepHours: 7.9,
      sleepQuality: SleepQuality.Restorative,
      meals: {
        calories: 2640,
        proteinG: 172,
        sugarG: 42,
      },
      hydrationLiters: 3.4,
      steps: 14850,
      workoutMinutes: 85,
      workoutIntensity: WorkoutIntensity.High,
      sittingHours: 6.0,
      screenHours: 5.5,
      stressLevel: 5,
      focusHours: 5.8,
    },
    {
      id: 'day-3',
      dayShort: 'Wed',
      dayLabel: 'Wednesday',
      dayNumber: 3,
      profileTag: 'High Stress Day',
      sleepHours: 6.1,
      sleepQuality: SleepQuality.Fair,
      meals: {
        calories: 2390,
        proteinG: 108,
        sugarG: 68,
      },
      hydrationLiters: 1.9,
      steps: 5640,
      workoutMinutes: 15,
      workoutIntensity: WorkoutIntensity.Light,
      sittingHours: 10.4,
      screenHours: 10.8,
      stressLevel: 9,
      focusHours: 7.4,
    },
    {
      id: 'day-4',
      dayShort: 'Thu',
      dayLabel: 'Thursday',
      dayNumber: 4,
      profileTag: 'Bad-Sleep Day',
      sleepHours: 4.6,
      sleepQuality: SleepQuality.Poor,
      meals: {
        calories: 2050,
        proteinG: 96,
        sugarG: 74,
      },
      hydrationLiters: 1.7,
      steps: 4910,
      workoutMinutes: 0,
      workoutIntensity: WorkoutIntensity.Rest,
      sittingHours: 9.6,
      screenHours: 9.4,
      stressLevel: 7,
      focusHours: 3.5,
    },
    {
      id: 'day-5',
      dayShort: 'Fri',
      dayLabel: 'Friday',
      dayNumber: 5,
      profileTag: 'Active Recovery',
      sleepHours: 7.3,
      sleepQuality: SleepQuality.Good,
      meals: {
        calories: 2120,
        proteinG: 134,
        sugarG: 31,
      },
      hydrationLiters: 2.7,
      steps: 8960,
      workoutMinutes: 35,
      workoutIntensity: WorkoutIntensity.Light,
      sittingHours: 7.5,
      screenHours: 7.0,
      stressLevel: 4,
      focusHours: 6.0,
    },
    {
      id: 'day-6',
      dayShort: 'Sat',
      dayLabel: 'Saturday',
      dayNumber: 6,
      profileTag: 'Outdoor Endurance',
      sleepHours: 8.3,
      sleepQuality: SleepQuality.Restorative,
      meals: {
        calories: 2480,
        proteinG: 154,
        sugarG: 38,
      },
      hydrationLiters: 3.1,
      steps: 13240,
      workoutMinutes: 65,
      workoutIntensity: WorkoutIntensity.Moderate,
      sittingHours: 4.4,
      screenHours: 3.8,
      stressLevel: 2,
      focusHours: 3.2,
    },
    {
      id: 'day-7',
      dayShort: 'Sun',
      dayLabel: 'Sunday',
      dayNumber: 7,
      profileTag: 'Rest & Reset',
      sleepHours: 8.0,
      sleepQuality: SleepQuality.Good,
      meals: {
        calories: 2090,
        proteinG: 128,
        sugarG: 36,
      },
      hydrationLiters: 2.5,
      steps: 7320,
      workoutMinutes: 20,
      workoutIntensity: WorkoutIntensity.Light,
      sittingHours: 5.8,
      screenHours: 4.9,
      stressLevel: 3,
      focusHours: 4.0,
    },
  ],
};

export function cloneDemoDays(): DailyBiometricLog[] {
  return DEMO_PROFILE.days.map((day) => ({
    ...day,
    meals: { ...day.meals },
  }));
}

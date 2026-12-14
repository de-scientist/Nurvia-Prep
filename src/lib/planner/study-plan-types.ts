export type StudyPlanProgramme = "RN" | "LPN";

export type StudyPlanStatus = "active" | "paused" | "completed";

export type StudyActivityType = "learning" | "practice" | "revision" | "rest";

export type StudyActivityStatus = "pending" | "completed" | "missed" | "rescheduled";

export type WeekdayName =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export type PracticeFrequency = "daily" | "every-2-days" | "weekly" | "twice-weekly";
export type RevisionFrequency = "daily" | "every-2-days" | "weekly";

export interface StudyPlanActivity {
  id: string;
  title: string;
  activityType: StudyActivityType;
  subject: string;
  topics: string[];
  subtopics?: string[];
  durationMinutes: number;
  scheduledTime?: string | null;
  status: StudyActivityStatus;
  completedAtUtc?: string | null;
  notes?: string | null;
  examId?: string | null;
}

export interface StudyPlanDay {
  id: string;
  dateStr: string; // YYYY-MM-DD
  dayOfWeek: WeekdayName;
  weekNumber: number;
  isRestDay: boolean;
  restReason?: string | null;
  studyFocus: string;
  activities: StudyPlanActivity[];
}

export interface StudyPlanWeek {
  weekNumber: number;
  title: string;
  days: StudyPlanDay[];
}

export interface StudyPlanConfig {
  title: string;
  programme: StudyPlanProgramme;
  subjects: string[];
  topics: string[];
  subtopics?: string[];
  durationWeeks: number;
  startDate: string; // YYYY-MM-DD
  targetExamDate?: string | null;
  dailyStudyMinutes: number;
  preferredStudyDays: WeekdayName[];
  preferredStudyTime?: string | null;
  restDays: WeekdayName[];
  restDayNote?: string | null;
  practiceFrequency: PracticeFrequency;
  revisionFrequency: RevisionFrequency;
  learningPriorities: string[];
  focusAreas: string[];
}

export interface StudyPlanRecord {
  id: string;
  ownerKey: string;
  source: "manual" | "ai-assisted";
  status: StudyPlanStatus;
  config: StudyPlanConfig;
  weeks: StudyPlanWeek[];
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface StudyPlanProgressSummary {
  totalStudyActivities: number;
  completedActivities: number;
  pendingActivities: number;
  missedActivities: number;
  restDaysCount: number;
  completionPercentage: number;
}

export type ThemePreference = 'light' | 'dark';
export type ProgrammingLanguage = 'java' | 'python' | 'cpp';

export interface User {
  id: number;
  first_name?: string | null;
  last_name?: string | null;
  full_name: string;
  username: string;
  username_change_count?: number;
  username_changed_at?: string | null;
  gender?: 'M' | 'F' | 'Others' | string | null;
  email: string;
  phone: string | null;
  email_verified_at: string | null;
  phone_verified_at: string | null;
  status: 'active' | 'locked' | 'suspended';
  last_login_at: string | null;
  created_at: string;
}

export interface UserProfile {
  user_id: number;
  avatar_url: string | null;
  bio: string | null;
  target_role: string | null;
  target_companies: string | null;
  graduation_year: number | null;
  preferred_language: ProgrammingLanguage;
  daily_study_goal_minutes: number;
}

export interface UserSettings {
  user_id: number;
  theme: ThemePreference;
  timezone: string;
  first_day_of_week: number;
  default_calendar_view: 'day' | 'week' | 'month' | 'year' | 'agenda';
  daily_dsa_time: string;
  dsa_easy_count: number;
  dsa_moderate_count: number;
  dsa_hard_count: number;
  dsa_repeat_cooldown_days: number;
  exam_frequency_days: number;
  exam_duration_minutes: number;
  exam_default_language: ProgrammingLanguage;
  allow_webcam_monitoring: number;
  allow_mic_monitoring: number;
  notify_in_app: number;
  notify_email: number;
  notify_browser: number;
  notify_whatsapp: number;
}

export interface TaskItem {
  id: number;
  title: string;
  category: 'dsa' | 'cs' | 'revision' | 'placement' | 'habit' | 'custom';
  due_date: string;
  is_completed: number;
  completed_at: string | null;
  is_auto_generated: number;
}

export interface DashboardData {
  welcome: {
    full_name: string;
    date: string;
    timezone: string;
    streak: number;
    today_completion_pct: number;
    completed_tasks: number;
    total_tasks: number;
  };
  metrics: {
    total_dsa_solved: number;
    total_dsa_questions: number;
    total_dsa_attempting?: number;
    weekly_dsa_delta?: number;
    total_study_hours: number;
    total_study_minutes?: number;
    weekly_study_delta_pct?: number;
    current_dsa_streak: number;
    longest_dsa_streak?: number;
    seven_day_streak_dots?: Array<{
      date: string;
      label: string;
      completed: boolean;
    }>;
    upcoming_exam: {
      id: number;
      exam_number: number;
      title: string;
      cycle_end_date: string;
      duration_minutes: number;
      status: string;
      question_count?: number;
      difficulty_breakdown?: {
        easy: number;
        moderate: number;
        hard: number;
      };
    } | null;
    weekly_completion_rate: number;
    weekly_completed_tasks?: number;
    weekly_planned_tasks?: number;
    weekly_completion_delta_pct?: number;
    placement_readiness_score: number;
    readiness_breakdown: Record<string, number>;
  };
  today_checklist: TaskItem[];
  charts: {
    weekly_activity: Array<{
      date: string;
      label: string;
      study_hours: number;
      problems_solved: number;
    }>;
    difficulty_distribution: Array<{
      name: string;
      solved: number;
      total?: number;
    }>;
    topic_completion: Array<{
      name: string;
      total: number;
      solved: number;
    }>;
    current_month_streak?: {
      year: number;
      month: number;
      month_label: string;
      days: StreakDayCell[];
    };
  };
}

export interface StreakDayCell {
  date: string;
  completed: number;
  total: number;
  pct: number;
}

export interface YearlyStreakResponse {
  year: number;
  today: string;
  streak: number;
  summary: {
    active_days: number;
    full_days: number;
    avg_completion_pct: number;
  };
  days: StreakDayCell[];
}

export type QuestionDifficulty = 'easy' | 'moderate' | 'hard';
export type QuestionStatus =
  | 'not_started'
  | 'attempted'
  | 'solved'
  | 'needs_revision'
  | 'failed'
  | 'skipped';

export interface CourseStudyResource {
  label: string;
  url: string | null;
  notes: string | null;
}

export interface CourseDayItem {
  id: number;
  question_id: number | null;
  question_code: string;
  day_number: number;
  week_number: number;
  slot_order: number;
  target_tier: QuestionDifficulty;
  original_difficulty: string;
  normalized_difficulty: QuestionDifficulty;
  title: string;
  topic_name: string;
  source_platform: string;
  external_url: string;
  importance: number;
  mentor_notes: string | null;
  status: QuestionStatus;
  personal_notes: string | null;
  completed_at: string | null;
  scheduled_date: string | null;
}

export interface CourseDay {
  id: number;
  day_number: number;
  week_number: number;
  day_in_week: number;
  topic_focus: string;
  is_locked?: boolean;
  week_title?: string;
  week_topic?: string;
  study_resources?: CourseStudyResource[];
  items: CourseDayItem[];
}

export interface CourseWeekSummary {
  id: number;
  week_number: number;
  title: string;
  topic_label: string;
  start_day_number: number;
  end_day_number: number;
  question_count: number;
  solved_count: number;
  study_resources: CourseStudyResource[];
}

export interface DsaCourseOverview {
  track: {
    id: number;
    slug: string;
    title: string;
    description: string | null;
    source_filename: string | null;
    total_weeks: number;
    total_days: number;
    total_questions: number;
    prerequisites: Array<{ title: string; url: string | null; estimate: string | null }>;
    resources: Record<string, Array<{ label: string; url: string }>>;
  };
  journey: {
    started: boolean;
    started_date: string | null;
    today_date: string;
    current_day_number: number;
    max_unlocked_day?: number;
    active_day_number: number;
    active_week_number: number;
    progress_pct: number;
    counts: {
      total: number;
      solved: number;
      attempted: number;
      needs_revision: number;
    };
  };
  active_day: CourseDay | null;
  weeks: CourseWeekSummary[];
  active_week_days: CourseDay[];
}

export interface LibraryQuestion {
  id: number;
  question_code: string;
  title: string;
  difficulty: QuestionDifficulty;
  topic_name: string | null;
  importance: number | null;
  source_platform: string | null;
  external_url: string | null;
  status: QuestionStatus;
  scheduled_date: string | null;
  course_day_number: number | null;
  course_week_number: number | null;
  personal_notes: string | null;
  completed_at: string | null;
}


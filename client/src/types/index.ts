export type ThemePreference = 'light' | 'dark' | 'system';
export type ProgrammingLanguage = 'java' | 'python' | 'cpp';

export interface User {
  id: number;
  full_name: string;
  username: string;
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
    total_study_hours: number;
    current_dsa_streak: number;
    upcoming_exam: {
      id: number;
      exam_number: number;
      title: string;
      cycle_end_date: string;
      duration_minutes: number;
      status: string;
    } | null;
    weekly_completion_rate: number;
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
    }>;
    topic_completion: Array<{
      name: string;
      total: number;
      solved: number;
    }>;
  };
}


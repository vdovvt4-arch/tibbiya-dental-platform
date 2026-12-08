export interface QuizQuestion {
  id: string;
  subject: string;
  stage_id?: number | null;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface DuelPlayerSummary {
  id: string;
  full_name: string | null;
  stage_id: number | null;
  section: string | null;
  trophies?: number;
}

export interface DuelAnswerRow {
  id: string;
  duel_id: string;
  player_id: string;
  question_index: number;
  selected_index: number;
  is_correct: boolean;
  response_ms: number;
  points_earned: number;
}

export interface DuelRoom {
  id: string;
  code: string;
  stage_id: number | null;
  subject_name: string;
  host_id: string;
  guest_id: string | null;
  status: "waiting" | "active" | "finished" | "cancelled";
  question_ids: string[];
  seconds_per_question: number;
  host_score: number;
  guest_score: number;
  host_correct: number;
  guest_correct: number;
  host_time_ms: number;
  guest_time_ms: number;
  host_finished: boolean;
  guest_finished: boolean;
  winner_id: string | null;
  is_draw: boolean;
  trophies_awarded: boolean;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  host?: DuelPlayerSummary | null;
  guest?: DuelPlayerSummary | null;
}

export interface LeaderboardEntry {
  student_id: string;
  full_name: string;
  stage_id: number | null;
  section: string | null;
  trophies: number;
  wins: number;
  draws: number;
  losses: number;
  total_points: number;
  duels_played: number;
  best_streak: number;
  avg_response_ms: number;
}

export type StudentStatus = "working" | "thinking" | "needs_help" | "stuck" | "done";

export interface Room {
  code: string;
  created_at: string;
}

export interface Student {
  id: string;
  room_code: string;
  name: string;
  current_task: number;
  status: StudentStatus;
  last_action_at: string;
  joined_at: string;
}

export const TASKS: string[] = [
  "Задание 1: Решите 2 + 2",
  "Задание 2: Решите 5 × 6",
  "Задание 3: Найдите площадь квадрата со стороной 4",
  "Задание 4: Сколько будет 100 ÷ 5?",
  "Задание 5: Что больше: 3/4 или 2/3?",
  "Задание 6: Решите уравнение x + 7 = 12",
  "Задание 7: Найдите периметр прямоугольника 3×5",
  "Задание 8: 15% от 200 — это сколько?",
  "Задание 9: Чему равен квадрат числа 9?",
  "Задание 10: Финальное задание — придумайте свою задачу!",
];

export const IDLE_THINKING_MS = 5_000;
export const IDLE_NEEDS_HELP_MS = 20_000;

export const NAME_MAX_LENGTH = 40;

// Confusion-free alphabet (no 0/O, 1/I/L). Keep in sync with TeacherCreate.
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 5;
export const CODE_REGEX = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);

export const STATUS_LABEL: Record<StudentStatus, string> = {
  working: "работает",
  thinking: "думает",
  needs_help: "нужна помощь",
  stuck: "не получается",
  done: "закончил",
};

export const STATUS_COLOR: Record<StudentStatus, string> = {
  working: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  thinking: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  needs_help: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  stuck: "bg-red-500/20 text-red-300 border-red-500/40",
  done: "bg-sky-500/20 text-sky-300 border-sky-500/40",
};

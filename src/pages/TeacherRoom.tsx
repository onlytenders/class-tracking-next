import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { TASKS, type Student, type StudentStatus } from "../lib/types";
import StatusPill from "../components/StatusPill";

const STATUS_ORDER: Record<StudentStatus, number> = {
  needs_help: 0,
  stuck: 1,
  thinking: 2,
  working: 3,
  done: 4,
};

function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes < 60) return `${minutes}m ${seconds}s`;
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  return `${hours}h ${remMinutes}m`;
}

export default function TeacherRoom() {
  const { code } = useParams<{ code: string }>();
  const [students, setStudents] = useState<Student[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const [presenceReady, setPresenceReady] = useState(false);

  // Tick the "time since last action" every second
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Load existing students + subscribe to realtime
  useEffect(() => {
    if (!code) return;
    let cancelled = false;

    (async () => {
      const { data, error } = await supabase
        .from("students")
        .select("*")
        .eq("room_code", code)
        .order("joined_at");
      if (cancelled) return;
      if (error) {
        setLoadError(error.message);
        return;
      }
      setStudents((data ?? []) as Student[]);
    })();

    const channel = supabase
      .channel(`room:${code}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "students",
          filter: `room_code=eq.${code}`,
        },
        (payload) => {
          setStudents((prev) => {
            if (payload.eventType === "INSERT") {
              const next = payload.new as Student;
              if (prev.some((s) => s.id === next.id)) return prev;
              return [...prev, next];
            }
            if (payload.eventType === "UPDATE") {
              const next = payload.new as Student;
              return prev.map((s) => (s.id === next.id ? next : s));
            }
            if (payload.eventType === "DELETE") {
              const old = payload.old as Partial<Student>;
              return prev.filter((s) => s.id !== old.id);
            }
            return prev;
          });
        },
      )
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<{ student_id?: string }>();
        const ids = new Set<string>();
        for (const arr of Object.values(state)) {
          for (const p of arr) {
            if (p.student_id) ids.add(p.student_id);
          }
        }
        setOnlineIds(ids);
        setPresenceReady(true);
      })
      .subscribe();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [code]);

  const visible = useMemo(() => {
    // Until presence has reported in at least once, show everyone from DB
    // so the dashboard isn't briefly empty after page load.
    const filtered = presenceReady
      ? students.filter((s) => onlineIds.has(s.id))
      : students;
    return [...filtered].sort((a, b) => {
      const oa = STATUS_ORDER[a.status] ?? 99;
      const ob = STATUS_ORDER[b.status] ?? 99;
      if (oa !== ob) return oa - ob;
      return a.joined_at.localeCompare(b.joined_at);
    });
  }, [students, onlineIds, presenceReady]);

  const copyCode = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  const total = TASKS.length;

  return (
    <div className="min-h-full px-6 py-10 max-w-6xl mx-auto">
      <div className="flex flex-col items-center gap-4 mb-10">
        <div className="text-sm uppercase tracking-widest text-gray-400">
          Код комнаты
        </div>
        <div className="flex items-center gap-4">
          <div className="font-mono text-6xl sm:text-7xl tracking-widest text-indigo-300 select-all">
            {code}
          </div>
          <button
            onClick={copyCode}
            className="rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 transition px-3 py-2 text-sm text-gray-200"
            title="Скопировать код"
          >
            {copied ? "Скопировано" : "Скопировать"}
          </button>
        </div>
        <div className="text-sm text-gray-500">
          Ученики подключаются на /student и вводят этот код
        </div>
        {presenceReady && (
          <div className="text-xs text-gray-500">
            Онлайн: {visible.length}
          </div>
        )}
      </div>

      {loadError && (
        <div className="mb-6 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-200 text-sm">
          Не удалось загрузить учеников: {loadError}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center text-gray-400">
          Ждём учеников… дай им код выше
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((s) => {
            const elapsed = formatElapsed(
              now - new Date(s.last_action_at).getTime(),
            );
            const taskNumber = Math.min(s.current_task + 1, total);
            return (
              <div
                key={s.id}
                className="rounded-2xl bg-white/5 border border-white/10 p-5 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-lg font-semibold text-white truncate">
                    {s.name}
                  </div>
                  <StatusPill status={s.status} />
                </div>
                <div className="text-sm text-gray-400">
                  Задание {taskNumber} / {total}
                </div>
                <div className="text-xs text-gray-500">
                  Время с последнего действия: {elapsed}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

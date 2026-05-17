import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import {
  TASKS,
  IDLE_THINKING_MS,
  IDLE_NEEDS_HELP_MS,
  STATUS_LABEL,
  STATUS_COLOR,
  type StudentStatus,
} from "../lib/types";

export default function StudentRoom() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const codeUpper = (code ?? "").toUpperCase();

  // Resolve studentId once; used in handlers without re-running effects.
  const studentIdRef = useRef<string | null>(null);
  if (studentIdRef.current === null) {
    studentIdRef.current = sessionStorage.getItem(`student_id:${codeUpper}`);
  }

  const [loading, setLoading] = useState(true);
  const [currentTask, setCurrentTask] = useState(0);
  const [status, setStatus] = useState<StudentStatus>("working");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Bumped on every user-initiated action. Idle-timer callbacks compare
  // against this and bail if the user has acted since they were scheduled.
  const actionSeqRef = useRef(0);

  const statusRef = useRef<StudentStatus>("working");
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const thinkingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const needsHelpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearTimers() {
    if (thinkingTimerRef.current) {
      clearTimeout(thinkingTimerRef.current);
      thinkingTimerRef.current = null;
    }
    if (needsHelpTimerRef.current) {
      clearTimeout(needsHelpTimerRef.current);
      needsHelpTimerRef.current = null;
    }
  }

  // Idle-timer write: only fires if the user hasn't acted since we were scheduled.
  // Server-side .lt() ensures a stale write can't override a newer one even if
  // it loses the race over the wire.
  async function sendIdleStatus(newStatus: StudentStatus, mySeq: number) {
    const studentId = studentIdRef.current;
    if (!studentId) return;
    if (mySeq !== actionSeqRef.current) return;
    const actionAt = new Date().toISOString();
    setStatus(newStatus);
    const { error } = await supabase
      .from("students")
      .update({ status: newStatus, last_action_at: actionAt })
      .eq("id", studentId)
      .lt("last_action_at", actionAt);
    if (error) {
      console.warn("[idle] status update failed:", error.message);
    }
  }

  function startIdleTimers(fromStatus: StudentStatus) {
    clearTimers();
    if (fromStatus === "stuck" || fromStatus === "done") return;
    const mySeq = actionSeqRef.current;

    thinkingTimerRef.current = setTimeout(() => {
      if (statusRef.current === "working") {
        void sendIdleStatus("thinking", mySeq);
      }
    }, IDLE_THINKING_MS);

    needsHelpTimerRef.current = setTimeout(() => {
      if (statusRef.current !== "stuck" && statusRef.current !== "done") {
        void sendIdleStatus("needs_help", mySeq);
      }
    }, IDLE_NEEDS_HELP_MS);
  }

  useEffect(() => {
    const studentId = studentIdRef.current;
    if (!studentId) {
      navigate("/student", { replace: true });
      return;
    }

    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("students")
        .select("*")
        .eq("id", studentId)
        .single();

      if (cancelled) return;

      if (error || !data) {
        sessionStorage.removeItem(`student_id:${codeUpper}`);
        navigate("/student", { replace: true });
        return;
      }

      setCurrentTask(data.current_task ?? 0);
      const loadedStatus = (data.status ?? "working") as StudentStatus;
      setStatus(loadedStatus);
      setLoading(false);
      startIdleTimers(loadedStatus);
    })();

    return () => {
      cancelled = true;
      clearTimers();
    };
    // Intentionally empty: studentIdRef + codeUpper are stable for component lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Presence: announce ourselves to the room channel so the teacher's
  // dashboard knows we're online. On unmount (tab close, navigation),
  // Supabase emits a `leave` event after a short timeout and the teacher
  // hides us from the list.
  useEffect(() => {
    const studentId = studentIdRef.current;
    if (!studentId || !codeUpper) return;
    const channel = supabase.channel(`room:${codeUpper}`, {
      config: { presence: { key: studentId } },
    });
    channel.subscribe((channelStatus) => {
      if (channelStatus === "SUBSCRIBED") {
        void channel.track({ student_id: studentId });
      }
    });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [codeUpper]);

  async function handleGotIt() {
    const studentId = studentIdRef.current;
    if (!studentId) return;
    actionSeqRef.current += 1;
    setErrorMsg(null);

    const prevTask = currentTask;
    const prevStatus = status;
    const next = currentTask + 1;
    const isDone = next >= TASKS.length;
    const newStatus: StudentStatus = isDone ? "done" : "working";
    const nextTask = isDone ? currentTask : next;
    const actionAt = new Date().toISOString();

    setCurrentTask(nextTask);
    setStatus(newStatus);
    clearTimers();

    const { error } = await supabase
      .from("students")
      .update({
        current_task: nextTask,
        status: newStatus,
        last_action_at: actionAt,
      })
      .eq("id", studentId)
      .lt("last_action_at", actionAt);

    if (error) {
      setCurrentTask(prevTask);
      setStatus(prevStatus);
      setErrorMsg("Не удалось сохранить. Попробуйте ещё раз.");
      return;
    }

    if (!isDone) startIdleTimers("working");
  }

  async function handleStuck() {
    const studentId = studentIdRef.current;
    if (!studentId) return;
    actionSeqRef.current += 1;
    setErrorMsg(null);

    const prevStatus = status;
    const actionAt = new Date().toISOString();
    setStatus("stuck");
    clearTimers();

    const { error } = await supabase
      .from("students")
      .update({ status: "stuck", last_action_at: actionAt })
      .eq("id", studentId)
      .lt("last_action_at", actionAt);

    if (error) {
      setStatus(prevStatus);
      setErrorMsg("Не удалось сохранить. Попробуйте ещё раз.");
    }
  }

  if (!studentIdRef.current) return null;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b0d12] text-slate-100 flex items-center justify-center">
        <div className="text-slate-400">Загрузка...</div>
      </div>
    );
  }

  const isDone = status === "done";
  const showBadge =
    status === "thinking" || status === "needs_help" || status === "stuck";

  return (
    <div className="min-h-screen bg-[#0b0d12] text-slate-100 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-xl flex flex-col gap-6">
        <div className="text-center">
          <div className="text-sm uppercase tracking-widest text-slate-400 mb-1">
            Комната {codeUpper}
          </div>
          <h1 className="text-2xl font-bold">
            Задание {Math.min(currentTask + 1, TASKS.length)} из {TASKS.length}
          </h1>
          {showBadge && (
            <div className="mt-3 flex justify-center">
              <span
                className={`inline-block px-3 py-1 rounded-full border text-sm ${STATUS_COLOR[status]}`}
              >
                {STATUS_LABEL[status]}
              </span>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 px-4 py-3 text-center text-sm">
            {errorMsg}
          </div>
        )}

        {isDone ? (
          <div className="rounded-2xl bg-white/5 border border-white/10 p-8 text-2xl text-center">
            🎉 Все задания готовы!
          </div>
        ) : (
          <>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-8 text-xl text-center">
              {TASKS[currentTask]}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={handleGotIt}
                className="py-8 text-2xl rounded-2xl font-semibold bg-emerald-600 hover:bg-emerald-500 transition-colors"
              >
                Получается
              </button>
              <button
                onClick={handleStuck}
                className="py-8 text-2xl rounded-2xl font-semibold bg-rose-600 hover:bg-rose-500 transition-colors"
              >
                Не получается
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

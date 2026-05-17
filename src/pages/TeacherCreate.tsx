import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { CODE_ALPHABET, CODE_LENGTH } from "../lib/types";

function generateCode(length = CODE_LENGTH): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

export default function TeacherCreate() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const startedRef = useRef(false);

  const createRoom = useCallback(async () => {
    setError(null);
    let lastErr: unknown = null;
    for (let i = 0; i < 3; i++) {
      const code = generateCode();
      const { data, error } = await supabase
        .from("rooms")
        .insert({ code })
        .select()
        .single();
      if (!error && data) {
        navigate(`/teacher/${data.code}`, { replace: true });
        return;
      }
      lastErr = error;
      // 23505 = unique_violation in Postgres. Retry on that, fail fast otherwise.
      if (error && error.code !== "23505") {
        break;
      }
    }
    const msg =
      lastErr && typeof lastErr === "object" && "message" in lastErr
        ? String((lastErr as { message: unknown }).message)
        : "Не удалось создать комнату";
    setError(msg);
  }, [navigate]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void createRoom();
  }, [createRoom]);

  const retry = () => {
    startedRef.current = true;
    setAttempt((a) => a + 1);
    void createRoom();
  };

  return (
    <div className="min-h-full flex flex-col items-center justify-center gap-6 px-6">
      {error ? (
        <>
          <div className="text-rose-300 text-center max-w-md">
            <div className="text-lg font-semibold mb-2">Ошибка</div>
            <div className="text-sm text-rose-300/80">{error}</div>
          </div>
          <button
            onClick={retry}
            className="rounded-2xl px-6 py-3 bg-indigo-600 hover:bg-indigo-500 transition text-white font-medium"
          >
            Попробовать снова
          </button>
        </>
      ) : (
        <>
          <div className="h-10 w-10 rounded-full border-2 border-white/20 border-t-white animate-spin" />
          <div className="text-gray-300">
            Создаём комнату{attempt > 0 ? "…" : "…"}
          </div>
        </>
      )}
    </div>
  );
}

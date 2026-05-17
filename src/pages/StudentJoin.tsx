import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { CODE_LENGTH, CODE_REGEX, NAME_MAX_LENGTH } from "../lib/types";

export default function StudentJoin() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const codeUpper = code.trim().toUpperCase();
    const nameTrimmed = name.trim().slice(0, NAME_MAX_LENGTH);

    if (!CODE_REGEX.test(codeUpper)) {
      setError(`Код должен быть ${CODE_LENGTH} символов (буквы и цифры без 0/O/1/I/L)`);
      return;
    }
    if (!nameTrimmed) {
      setError("Введите имя");
      return;
    }

    setSubmitting(true);
    try {
      const { data: room, error: roomErr } = await supabase
        .from("rooms")
        .select("code")
        .eq("code", codeUpper)
        .single();

      if (roomErr || !room) {
        setError("Комната не найдена");
        setSubmitting(false);
        return;
      }

      const nowIso = new Date().toISOString();
      const { data: student, error: insertErr } = await supabase
        .from("students")
        .insert({
          room_code: codeUpper,
          name: nameTrimmed,
          current_task: 0,
          status: "working",
          last_action_at: nowIso,
        })
        .select()
        .single();

      if (insertErr || !student) {
        setError("Не удалось войти в комнату. Попробуйте ещё раз.");
        setSubmitting(false);
        return;
      }

      sessionStorage.setItem(`student_id:${codeUpper}`, student.id);
      navigate(`/student/${codeUpper}`);
    } catch {
      setError("Что-то пошло не так. Попробуйте ещё раз.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0b0d12] text-slate-100 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <h1 className="text-3xl font-bold text-center mb-8">Войти в класс</h1>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm mb-2 text-slate-300">Код комнаты</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, CODE_LENGTH))}
              placeholder="ABCDE"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              maxLength={CODE_LENGTH}
              className="w-full px-4 py-4 rounded-2xl bg-white/5 border border-white/10 text-2xl tracking-widest text-center uppercase focus:outline-none focus:border-white/30"
            />
          </div>
          <div>
            <label className="block text-sm mb-2 text-slate-300">Имя</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, NAME_MAX_LENGTH))}
              placeholder="Ваше имя"
              maxLength={NAME_MAX_LENGTH}
              className="w-full px-4 py-4 rounded-2xl bg-white/5 border border-white/10 text-xl focus:outline-none focus:border-white/30"
            />
          </div>
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 px-4 py-3 text-center">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-8 text-2xl rounded-2xl font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? "Входим..." : "Войти"}
          </button>
        </form>
      </div>
    </div>
  );
}

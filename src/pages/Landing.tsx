import { Link } from "react-router-dom";

export default function Landing() {
  return (
    <div className="min-h-full flex flex-col items-center justify-center gap-8 px-6">
      <h1 className="text-4xl font-semibold text-white text-center">
        Class Tracking
      </h1>
      <p className="text-gray-400 text-center max-w-md">
        Учитель создаёт комнату, ученики подключаются по коду. Учитель видит,
        кто на каком задании и кому нужна помощь.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 w-full max-w-xl mt-4">
        <Link
          to="/teacher"
          className="rounded-2xl p-8 text-center bg-indigo-600 hover:bg-indigo-500 transition text-white font-medium text-lg shadow-lg"
        >
          Я учитель
          <div className="mt-2 text-sm font-normal text-indigo-100/80">
            Создать комнату
          </div>
        </Link>
        <Link
          to="/student"
          className="rounded-2xl p-8 text-center bg-emerald-600 hover:bg-emerald-500 transition text-white font-medium text-lg shadow-lg"
        >
          Я ученик
          <div className="mt-2 text-sm font-normal text-emerald-100/80">
            Подключиться по коду
          </div>
        </Link>
      </div>
    </div>
  );
}

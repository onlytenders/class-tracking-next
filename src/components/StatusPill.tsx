import { STATUS_COLOR, STATUS_LABEL, type StudentStatus } from "../lib/types";

interface StatusPillProps {
  status: StudentStatus;
}

export default function StatusPill({ status }: StatusPillProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${STATUS_COLOR[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

import type { TaskStatus, TaskType } from "@/types/crm";

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  call_customer: "Call customer",
  send_quotation: "Send quotation",
  schedule_meeting: "Schedule meeting",
  site_visit: "Site visit",
  product_demo: "Product demonstration",
  send_email: "Send email",
  follow_up: "Follow-up",
  contract_signing: "Contract signing",
};

export type TaskBucket = "overdue" | "today" | "upcoming" | "completed";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Returns YYYY-MM-DD in IST (Asia/Kolkata) for a given Date/ISO string.
 */
export function getIstDateKey(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Computes UTC start/end timestamps corresponding to the IST day containing `now`.
 */
export function getIstDayBounds(now: Date = new Date()): {
  istKey: string;
  startUtc: Date;
  endUtc: Date;
} {
  const istKey = getIstDateKey(now);
  const [y, m, d] = istKey.split("-").map(Number);
  const startUtcMs = Date.UTC(y, m - 1, d, 0, 0, 0, 0) - IST_OFFSET_MS;
  const endUtcMs = Date.UTC(y, m - 1, d, 23, 59, 59, 999) - IST_OFFSET_MS;
  return {
    istKey,
    startUtc: new Date(startUtcMs),
    endUtc: new Date(endUtcMs),
  };
}

/**
 * Classifies a task into Overdue, Today, Upcoming, or Completed relative to IST.
 */
export function classifyTaskBucket(
  task: { dueAt: string; status: TaskStatus },
  now: Date = new Date()
): TaskBucket {
  if (task.status === "completed" || task.status === "cancelled") {
    return "completed";
  }

  const due = new Date(task.dueAt);
  const { istKey: todayIstKey } = getIstDayBounds(now);
  const dueIstKey = getIstDateKey(due);

  if (due.getTime() < now.getTime()) {
    return "overdue";
  }

  if (dueIstKey === todayIstKey) {
    return "today";
  }

  return "upcoming";
}

export function isEligibleFor24hReminder(
  lead: {
    stage: string;
    lastContactedAt: string | null;
    createdAt: string;
    escalated24hAt: string | null;
  },
  now: Date = new Date()
): boolean {
  if (lead.stage === "won" || lead.stage === "lost") return false;
  if (lead.lastContactedAt) return false;
  if (lead.escalated24hAt) return false;
  const ageMs = now.getTime() - new Date(lead.createdAt).getTime();
  return ageMs >= 24 * 60 * 60 * 1000;
}

export function isEligibleFor48hEscalation(
  lead: {
    stage: string;
    lastContactedAt: string | null;
    createdAt: string;
    escalated48hAt: string | null;
  },
  now: Date = new Date()
): boolean {
  if (lead.stage === "won" || lead.stage === "lost") return false;
  if (lead.lastContactedAt) return false;
  if (lead.escalated48hAt) return false;
  const ageMs = now.getTime() - new Date(lead.createdAt).getTime();
  return ageMs >= 48 * 60 * 60 * 1000;
}

export function isEligibleForDueTaskReminder(
  task: {
    status: TaskStatus;
    dueAt: string;
    remindedAt: string | null;
  },
  now: Date = new Date()
): boolean {
  if (task.status !== "pending") return false;
  if (task.remindedAt) return false;
  const { endUtc } = getIstDayBounds(now);
  return new Date(task.dueAt).getTime() <= endUtc.getTime();
}

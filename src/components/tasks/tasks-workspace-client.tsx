"use client";

import React, { useActionState, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock,
  Play,
  Plus,
  X,
} from "lucide-react";
import {
  cancelTaskAction,
  completeTaskAction,
  createTaskAction,
  markAllNotificationsReadAction,
  runOrgAutomationSweepAction,
  type TaskActionState,
} from "@/app/actions/tasks";
import type { AssigneeOption } from "@/components/leads/leads-workspace";
import { formatIST } from "@/lib/format";
import {
  classifyTaskBucket,
  getIstDateKey,
  TASK_TYPE_LABELS,
  type TaskBucket,
} from "@/lib/tasks/schedule";
import type { TaskStatus, TaskType } from "@/types/crm";

export interface TaskRowItem {
  id: string;
  title: string;
  taskType: TaskType;
  description: string | null;
  dueAt: string;
  status: TaskStatus;
  assigneeName: string;
  leadId: string | null;
  leadName: string | null;
  contactId: string | null;
  contactName: string | null;
  dealId: string | null;
  dealTitle: string | null;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface LinkableEntityOption {
  id: string;
  label: string;
}

const initialTaskState: TaskActionState = {};

export function TasksWorkspaceClient({
  tasks,
  notifications,
  assignees,
  leads,
  contacts,
  deals,
  canAssign,
  canRunAutomation,
  openNewModalInitially,
  initialTaskId,
}: {
  tasks: TaskRowItem[];
  notifications: NotificationItem[];
  assignees: AssigneeOption[];
  leads: LinkableEntityOption[];
  contacts: LinkableEntityOption[];
  deals: LinkableEntityOption[];
  canAssign: boolean;
  canRunAutomation: boolean;
  openNewModalInitially?: boolean;
  initialTaskId?: string;
}) {
  const initialSelectedTask = useMemo(
    () => (initialTaskId ? tasks.find((t) => t.id === initialTaskId) ?? null : null),
    [initialTaskId, tasks]
  );
  const [activeTab, setActiveTab] = useState<TaskBucket | "calendar">(() =>
    initialSelectedTask
      ? classifyTaskBucket(
          { dueAt: initialSelectedTask.dueAt, status: initialSelectedTask.status },
          new Date()
        )
      : "today"
  );
  const [showNewModal, setShowNewModal] = useState(
    Boolean(openNewModalInitially)
  );
  const [selectedTask, setSelectedTask] = useState<TaskRowItem | null>(
    initialSelectedTask
  );
  const [selectedFallbackAlert, setSelectedFallbackAlert] =
    useState<NotificationItem | null>(null);
  const [highlightedTaskId, setHighlightedTaskId] = useState<string | null>(
    initialSelectedTask?.id ?? null
  );
  const [actionMsg, setActionMsg] = useState<TaskActionState>({});
  const [isPending, startTransition] = useTransition();

  const [createState, createFormAction, createPending] = useActionState(
    createTaskAction,
    initialTaskState
  );

  // Default IST datetime string for quick input (today + 1 hour)
  const defaultDueLocal = useMemo(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000 + 5.5 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  }, []);

  const bucketed = useMemo(() => {
    const map: Record<TaskBucket, TaskRowItem[]> = {
      overdue: [],
      today: [],
      upcoming: [],
      completed: [],
    };
    const now = new Date();
    for (const t of tasks) {
      map[classifyTaskBucket({ dueAt: t.dueAt, status: t.status }, now)].push(
        t
      );
    }
    return map;
  }, [tasks]);

  // Calendar Grid (current month in IST)
  const calendarModel = useMemo(() => {
    const todayKey = getIstDateKey(new Date());
    const [yearStr, monthStr] = todayKey.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr); // 1-12
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();

    const byDate = new Map<string, TaskRowItem[]>();
    for (const t of tasks) {
      if (t.status !== "pending") continue;
      const key = getIstDateKey(t.dueAt);
      const list = byDate.get(key) ?? [];
      list.push(t);
      byDate.set(key, list);
    }

    const cells: { day: number | null; key: string; tasks: TaskRowItem[] }[] =
      [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, key: `pad-${i}`, tasks: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${yearStr}-${monthStr}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, key, tasks: byDate.get(key) ?? [] });
    }

    const monthName = new Date(Date.UTC(year, month - 1, 1)).toLocaleString(
      "en-IN",
      { month: "long", year: "numeric", timeZone: "UTC" }
    );

    return { monthName, todayKey, cells };
  }, [tasks]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleComplete = (taskId: string) => {
    setActionMsg({});
    startTransition(async () => {
      const res = await completeTaskAction(taskId);
      setActionMsg(res);
    });
  };

  const handleCancel = (taskId: string) => {
    setActionMsg({});
    startTransition(async () => {
      const res = await cancelTaskAction(taskId);
      setActionMsg(res);
    });
  };

  const handleRunSweep = () => {
    setActionMsg({});
    startTransition(async () => {
      const res = await runOrgAutomationSweepAction();
      setActionMsg(res);
    });
  };

  const handleMarkRead = () => {
    setActionMsg({});
    startTransition(async () => {
      const res = await markAllNotificationsReadAction();
      setActionMsg(res);
    });
  };

  const resolveTaskForAlert = (n: NotificationItem): TaskRowItem | null => {
    if (n.link) {
      const qIndex = n.link.indexOf("?");
      if (qIndex !== -1) {
        const params = new URLSearchParams(n.link.slice(qIndex + 1));
        const taskId = params.get("taskId");
        if (taskId) {
          const byId = tasks.find((t) => t.id === taskId);
          if (byId) return byId;
        }
      }
    }
    const colonIdx = n.title.indexOf(": ");
    const candidateTitle = (
      colonIdx !== -1 ? n.title.slice(colonIdx + 2) : n.title
    )
      .trim()
      .toLowerCase();
    return (
      tasks.find((t) => t.title.trim().toLowerCase() === candidateTitle) ?? null
    );
  };

  const handleViewAlert = (n: NotificationItem) => {
    const matchedTask = resolveTaskForAlert(n);
    if (matchedTask) {
      const bucket = classifyTaskBucket(
        { dueAt: matchedTask.dueAt, status: matchedTask.status },
        new Date()
      );
      setActiveTab(bucket);
      setHighlightedTaskId(matchedTask.id);
      setSelectedTask(matchedTask);
      setSelectedFallbackAlert(null);
      return;
    }
    setSelectedTask(null);
    setSelectedFallbackAlert(n);
  };

  const visibleTasks =
    activeTab === "calendar" ? [] : bucketed[activeTab as TaskBucket];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Follow-Ups, Tasks &amp; Calendar
          </h1>
          <p className="text-xs text-muted-foreground">
            Every open lead needs a scheduled next action. Overdue alerts and
            24h/48h escalations run automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canRunAutomation && (
            <button
              type="button"
              disabled={isPending}
              onClick={handleRunSweep}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-secondary disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5 text-primary" />
              Run Automation Check
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Schedule Task
          </button>
        </div>
      </div>

      {actionMsg.error && (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-4 py-2.5 text-xs font-medium text-danger">
          {actionMsg.error}
        </div>
      )}
      {actionMsg.success && (
        <div className="rounded-lg border border-success/30 bg-success-soft px-4 py-2.5 text-xs font-medium text-success">
          {actionMsg.success}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <TabButton
          active={activeTab === "overdue"}
          onClick={() => setActiveTab("overdue")}
          label="Overdue"
          count={bucketed.overdue.length}
          tone="danger"
        />
        <TabButton
          active={activeTab === "today"}
          onClick={() => setActiveTab("today")}
          label="Today"
          count={bucketed.today.length}
          tone="primary"
        />
        <TabButton
          active={activeTab === "upcoming"}
          onClick={() => setActiveTab("upcoming")}
          label="Upcoming"
          count={bucketed.upcoming.length}
        />
        <TabButton
          active={activeTab === "completed"}
          onClick={() => setActiveTab("completed")}
          label="Completed"
          count={bucketed.completed.length}
        />
        <button
          type="button"
          onClick={() => setActiveTab("calendar")}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            activeTab === "calendar"
              ? "bg-primary text-white"
              : "border border-border bg-card text-muted-foreground hover:text-foreground"
          }`}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          Calendar
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Task List / Calendar */}
        <div className="lg:col-span-8">
          {activeTab === "calendar" ? (
            <section className="rounded-card border border-border bg-card p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-foreground">
                  {calendarModel.monthName} (IST)
                </h2>
                <span className="text-xs text-muted-foreground">
                  Pending follow-ups &amp; site visits
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-muted-foreground">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {calendarModel.cells.map((cell) => (
                  <div
                    key={cell.key}
                    className={`min-h-20 rounded-lg border p-1.5 text-[11px] ${
                      cell.day === null
                        ? "border-transparent bg-transparent"
                        : cell.key === calendarModel.todayKey
                          ? "border-primary bg-primary-soft/30"
                          : "border-border bg-background"
                    }`}
                  >
                    {cell.day !== null && (
                      <>
                        <div className="font-bold text-foreground">
                          {cell.day}
                        </div>
                        <div className="mt-1 space-y-1">
                          {cell.tasks.slice(0, 2).map((t) => (
                            <div
                              key={t.id}
                              title={`${TASK_TYPE_LABELS[t.taskType]}: ${t.title}`}
                              className="truncate rounded bg-primary px-1 py-0.5 text-[10px] font-medium text-white"
                            >
                              {t.title}
                            </div>
                          ))}
                          {cell.tasks.length > 2 && (
                            <div className="text-[10px] font-semibold text-primary">
                              +{cell.tasks.length - 2} more
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ) : visibleTasks.length === 0 ? (
            <div className="rounded-card border border-dashed border-border bg-card p-10 text-center shadow-sm">
              <h2 className="text-base font-bold text-foreground">
                No {activeTab} tasks
              </h2>
              <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
                Schedule calls, site visits, quotations, and follow-ups so no
                enquiry goes cold.
              </p>
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Schedule Follow-Up
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleTasks.map((t) => {
                const isOverdue = activeTab === "overdue";
                const isHighlighted = highlightedTaskId === t.id;
                return (
                  <div
                    key={t.id}
                    className={`flex flex-col justify-between gap-3 rounded-card border bg-card p-4 shadow-sm sm:flex-row sm:items-center ${
                      isHighlighted
                        ? "border-primary ring-2 ring-primary/20"
                        : isOverdue
                          ? "border-danger/40"
                          : "border-border"
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-primary-soft px-2 py-0.5 text-[10px] font-bold text-primary">
                          {TASK_TYPE_LABELS[t.taskType]}
                        </span>
                        {isOverdue && (
                          <span className="inline-flex items-center gap-1 rounded bg-danger-soft px-2 py-0.5 text-[10px] font-bold text-danger">
                            <AlertTriangle className="h-3 w-3" />
                            Overdue
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {formatIST(t.dueAt, { includeTime: true })} IST
                        </span>
                      </div>

                      <div className="text-sm font-bold text-foreground">
                        {t.title}
                      </div>

                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>Owner: {t.assigneeName}</span>
                        {t.leadId && (
                          <Link
                            href={`/leads/${t.leadId}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            Lead: {t.leadName}
                          </Link>
                        )}
                        {t.contactId && (
                          <Link
                            href={`/contacts/${t.contactId}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            Customer: {t.contactName}
                          </Link>
                        )}
                        {t.dealTitle && <span>Deal: {t.dealTitle}</span>}
                      </div>
                    </div>

                    {t.status === "pending" && (
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleComplete(t.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-success px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Done
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleCancel(t.id)}
                          className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-secondary"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Notifications & Automation Alerts Sidebar */}
        <aside
          id="notifications"
          className="rounded-card border border-border bg-card p-5 shadow-sm lg:col-span-4"
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold text-foreground">
                Alerts ({unreadCount} unread)
              </h2>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleMarkRead}
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No notifications yet. Reminders and 24h/48h escalations appear
              here.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {notifications.map((n) => (
                <li
                  key={n.id}
                  className={`rounded-lg border p-3 text-xs ${
                    n.isRead
                      ? "border-border bg-background text-muted-foreground"
                      : "border-primary/30 bg-primary-soft/30 text-foreground"
                  }`}
                >
                  <div className="font-semibold">{n.title}</div>
                  {n.body && <div className="mt-0.5 text-[11px]">{n.body}</div>}
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>{formatIST(n.createdAt, { includeTime: true })}</span>
                    {n.link?.startsWith("/tasks") ? (
                      <button
                        type="button"
                        onClick={() => handleViewAlert(n)}
                        className="font-semibold text-primary hover:underline"
                      >
                        View →
                      </button>
                    ) : n.link ? (
                      <Link
                        href={n.link}
                        className="font-semibold text-primary hover:underline"
                      >
                        View →
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleViewAlert(n)}
                        className="font-semibold text-primary hover:underline"
                      >
                        View →
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      {/* TASK / ALERT DETAIL MODAL */}
      {(selectedTask || selectedFallbackAlert) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <div className="w-full max-w-md rounded-card border border-border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-primary-soft px-2 py-0.5 text-[10px] font-bold text-primary">
                    {selectedTask
                      ? TASK_TYPE_LABELS[selectedTask.taskType]
                      : "Alert Details"}
                  </span>
                  {selectedTask && (
                    <span className="rounded bg-secondary px-2 py-0.5 text-[10px] font-semibold capitalize text-foreground">
                      {selectedTask.status}
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-base font-bold text-foreground">
                  {selectedTask ? selectedTask.title : selectedFallbackAlert?.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close details"
                onClick={() => {
                  setSelectedTask(null);
                  setSelectedFallbackAlert(null);
                }}
                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedTask ? (
              <div className="space-y-3 text-xs">
                <div className="rounded-lg bg-secondary/60 p-3 space-y-1.5">
                  <div>
                    <span className="font-semibold text-foreground">Due: </span>
                    <span className="text-muted-foreground">
                      {formatIST(selectedTask.dueAt, { includeTime: true })} IST
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-foreground">Owner: </span>
                    <span className="text-muted-foreground">
                      {selectedTask.assigneeName}
                    </span>
                  </div>
                  {selectedTask.description && (
                    <div>
                      <span className="font-semibold text-foreground">
                        Notes:{" "}
                      </span>
                      <span className="text-muted-foreground">
                        {selectedTask.description}
                      </span>
                    </div>
                  )}
                </div>

                {(selectedTask.leadId ||
                  selectedTask.contactId ||
                  selectedTask.dealTitle) && (
                  <div className="flex flex-wrap gap-2">
                    {selectedTask.leadId && (
                      <Link
                        href={`/leads/${selectedTask.leadId}`}
                        className="rounded-lg border border-border bg-background px-3 py-1.5 font-semibold text-primary hover:bg-secondary"
                      >
                        Open Lead: {selectedTask.leadName || "View"}
                      </Link>
                    )}
                    {selectedTask.contactId && (
                      <Link
                        href={`/contacts/${selectedTask.contactId}`}
                        className="rounded-lg border border-border bg-background px-3 py-1.5 font-semibold text-primary hover:bg-secondary"
                      >
                        Open Customer: {selectedTask.contactName || "View"}
                      </Link>
                    )}
                    {selectedTask.dealTitle && (
                      <Link
                        href="/deals"
                        className="rounded-lg border border-border bg-background px-3 py-1.5 font-semibold text-primary hover:bg-secondary"
                      >
                        Deal: {selectedTask.dealTitle}
                      </Link>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  {selectedTask.status === "pending" && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        handleComplete(selectedTask.id);
                        setSelectedTask(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-success px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Done
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTask(null);
                      setSelectedFallbackAlert(null);
                    }}
                    className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {selectedFallbackAlert?.body && (
                  <p className="rounded-lg bg-secondary/60 p-3 text-muted-foreground">
                    {selectedFallbackAlert.body}
                  </p>
                )}
                <p className="text-[11px] text-muted-foreground">
                  Created{" "}
                  {selectedFallbackAlert
                    ? formatIST(selectedFallbackAlert.createdAt, {
                        includeTime: true,
                      })
                    : ""}{" "}
                  IST
                </p>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedFallbackAlert(null)}
                    className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* NEW TASK MODAL */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <div className="w-full max-w-lg rounded-card border border-border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">
                Schedule Follow-Up / Site Visit
              </h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded p-1 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {createState.error && (
              <div className="mb-3 rounded bg-danger-soft px-3 py-2 text-xs text-danger">
                {createState.error}
              </div>
            )}
            {createState.success && (
              <div className="mb-3 rounded bg-success-soft px-3 py-2 text-xs text-success">
                {createState.success}
              </div>
            )}

            <form action={createFormAction} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Task Title *
                </label>
                <input
                  name="title"
                  required
                  placeholder="Call Rahul about 2 BHK site visit"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Task Type *
                  </label>
                  <select
                    name="taskType"
                    defaultValue="follow_up"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                  >
                    {Object.entries(TASK_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Due Date &amp; Time (IST) *
                  </label>
                  <input
                    name="dueAt"
                    type="datetime-local"
                    required
                    defaultValue={defaultDueLocal}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Link Lead
                  </label>
                  <select
                    name="leadId"
                    defaultValue=""
                    className="w-full rounded-lg border border-border bg-background px-2 py-2 text-xs"
                  >
                    <option value="">None</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Link Customer
                  </label>
                  <select
                    name="contactId"
                    defaultValue=""
                    className="w-full rounded-lg border border-border bg-background px-2 py-2 text-xs"
                  >
                    <option value="">None</option>
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Link Deal
                  </label>
                  <select
                    name="dealId"
                    defaultValue=""
                    className="w-full rounded-lg border border-border bg-background px-2 py-2 text-xs"
                  >
                    <option value="">None</option>
                    {deals.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {canAssign && (
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Assign To
                  </label>
                  <select
                    name="assigneeId"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                  >
                    {assignees.map((a) => (
                      <option key={a.userId} value={a.userId}>
                        {a.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={createPending}
                  className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {createPending ? "Scheduling..." : "Save Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  label,
  count,
  tone = "default",
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  tone?: "default" | "danger" | "primary";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
        active
          ? "bg-primary text-white"
          : "border border-border bg-card text-muted-foreground hover:text-foreground"
      }`}
    >
      <span>{label}</span>
      <span
        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
          active
            ? "bg-white/20 text-white"
            : tone === "danger" && count > 0
              ? "bg-danger-soft text-danger"
              : tone === "primary" && count > 0
                ? "bg-primary-soft text-primary"
                : "bg-secondary text-muted-foreground"
        }`}
      >
        {count}
      </span>
    </button>
  );
}

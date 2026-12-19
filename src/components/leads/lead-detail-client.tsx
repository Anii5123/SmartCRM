"use client";

import React, { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarPlus,
  CheckCircle2,
  Flame,
  Mail,
  MessageCircle,
  Phone,
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import {
  convertLeadToCustomerAction,
  deleteLeadAction,
  logLeadActivityAction,
  updateLeadAction,
} from "@/app/actions/leads";
import {
  createTaskAction,
  sendCrmEmailAction,
  type TaskActionState,
} from "@/app/actions/tasks";
import type { AssigneeOption } from "@/components/leads/leads-workspace";
import { formatINR, formatIST } from "@/lib/format";
import {
  buildWhatsAppUrl,
  LEAD_PRIORITY_STYLES,
  LEAD_SIDE_OUTCOME_LABELS,
  LEAD_STAGE_LABELS,
} from "@/lib/leads/constants";
import { TASK_TYPE_LABELS } from "@/lib/tasks/schedule";
import type { LeadPriority, LeadSideOutcome, LeadStage } from "@/types/crm";

export interface LeadDetailData {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  source: string;
  stage: LeadStage;
  sideOutcome: LeadSideOutcome | null;
  priority: LeadPriority;
  assignedTo: string | null;
  budgetInr: number | null;
  preferredLocation: string | null;
  requirement: string | null;
  score: number;
  scoreBreakdown: Record<string, number>;
  consentGiven: boolean;
  consentTimestamp: string | null;
  convertedContactId: string | null;
  createdAt: string;
}

export interface TimelineItem {
  id: string;
  activityType: string;
  summary: string;
  authorName: string;
  createdAt: string;
}

export function LeadDetailClient({
  lead,
  activities,
  assignees,
  canAssign,
  isOwner,
}: {
  lead: LeadDetailData;
  activities: TimelineItem[];
  assignees: AssigneeOption[];
  canAssign: boolean;
  isOwner: boolean;
}) {
  const router = useRouter();
  const [activityType, setActivityType] = useState<
    "call" | "whatsapp" | "email" | "meeting" | "note"
  >("call");
  const [summary, setSummary] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createDealOnConvert, setCreateDealOnConvert] = useState(true);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [isPending, startTransition] = useTransition();
  const [taskState, taskFormAction, taskPending] = useActionState<
    TaskActionState,
    FormData
  >(createTaskAction, {});

  const defaultDueIst = new Date(
    Date.now() + 24 * 60 * 60 * 1000 + 5.5 * 60 * 60 * 1000
  )
    .toISOString()
    .slice(0, 16);

  const waUrl = buildWhatsAppUrl(lead.phone);
  const priStyle = LEAD_PRIORITY_STYLES[lead.priority];

  const handleFieldUpdate = (patch: {
    stage?: LeadStage;
    sideOutcome?: LeadSideOutcome | null;
    priority?: LeadPriority;
    assignedTo?: string | null;
  }) => {
    setErrorMsg(null);
    setStatusMsg(null);
    startTransition(async () => {
      const res = await updateLeadAction({ leadId: lead.id, ...patch });
      if (res.error) setErrorMsg(res.error);
      if (res.success) setStatusMsg(res.success);
    });
  };

  const handleLogActivity = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    startTransition(async () => {
      const res = await logLeadActivityAction({
        leadId: lead.id,
        activityType,
        summary,
      });
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSummary("");
        setStatusMsg("Interaction logged.");
      }
    });
  };

  const handleConvert = () => {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await convertLeadToCustomerAction({
        leadId: lead.id,
        createInitialDeal: createDealOnConvert,
      });
      if (res.error) {
        setErrorMsg(res.error);
      } else if (res.contactId) {
        router.push(`/contacts/${res.contactId}`);
      }
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const res = await deleteLeadAction(lead.id);
      if (res?.error) setErrorMsg(res.error);
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/leads"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Leads
        </Link>

        {isOwner && (
          <button
            type="button"
            disabled={isPending}
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger-soft"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Lead
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-lg border border-success/30 bg-success-soft px-3.5 py-2.5 text-xs font-medium text-success">
          {statusMsg}
        </div>
      )}

      {/* 3-Column Lead Detail Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Lead Profile */}
        <section className="space-y-4 rounded-card border border-border bg-card p-5 shadow-sm lg:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-foreground">{lead.name}</h1>
              <p className="text-xs text-muted-foreground">
                Source: {lead.source} · Added {formatIST(lead.createdAt)}
              </p>
            </div>
            <span
              className={`rounded px-2 py-0.5 text-xs font-semibold ${priStyle.className}`}
            >
              {priStyle.label}
            </span>
          </div>

          <div className="flex gap-2">
            {lead.phone && (
              <a
                href={`tel:${lead.phone}`}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-background py-2 text-xs font-semibold text-foreground hover:bg-secondary"
              >
                <Phone className="h-3.5 w-3.5 text-primary" />
                Call
              </a>
            )}
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-success-soft py-2 text-xs font-semibold text-success"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            )}
            {lead.email && (
              <button
                type="button"
                onClick={() => setShowEmailForm((v) => !v)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-background py-2 text-xs font-semibold text-foreground hover:bg-secondary"
              >
                <Mail className="h-3.5 w-3.5 text-primary" />
                Email
              </button>
            )}
          </div>

          {showEmailForm && lead.email && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setErrorMsg(null);
                setStatusMsg(null);
                startTransition(async () => {
                  const res = await sendCrmEmailAction({
                    toEmail: lead.email!,
                    subject: emailSubject,
                    body: emailBody,
                    leadId: lead.id,
                  });
                  if (res.error) setErrorMsg(res.error);
                  if (res.success) {
                    setStatusMsg(res.success);
                    setEmailSubject("");
                    setEmailBody("");
                    setShowEmailForm(false);
                  }
                });
              }}
              className="space-y-2 rounded-lg border border-border bg-background p-3 text-xs"
            >
              <div className="font-semibold text-foreground">
                Send Email to {lead.email}
              </div>
              <input
                required
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                placeholder="Subject"
                className="w-full rounded border border-border bg-card px-2.5 py-1.5 text-xs"
              />
              <textarea
                rows={3}
                required
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                placeholder="Write your email message..."
                className="w-full rounded border border-border bg-card px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={isPending}
                className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-white"
              >
                {isPending ? "Sending..." : "Send Email"}
              </button>
            </form>
          )}

          <dl className="space-y-2.5 border-t border-border pt-4 text-xs">
            <div>
              <dt className="text-muted-foreground">Phone</dt>
              <dd className="font-semibold text-foreground">
                {lead.phone || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Email</dt>
              <dd className="font-semibold text-foreground">
                {lead.email || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Requirement</dt>
              <dd className="font-semibold text-foreground">
                {lead.requirement || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Preferred Location</dt>
              <dd className="font-semibold text-foreground">
                {lead.preferredLocation || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Budget</dt>
              <dd className="font-semibold text-foreground">
                {lead.budgetInr ? formatINR(lead.budgetInr) : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">DPDP Consent</dt>
              <dd className="font-semibold text-foreground">
                {lead.consentGiven
                  ? `Captured (${lead.consentTimestamp ? formatIST(lead.consentTimestamp) : "Yes"})`
                  : "Manual / Internal Entry"}
              </dd>
            </div>
          </dl>

          {/* Lifecycle Controls */}
          <div className="space-y-3 border-t border-border pt-4 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-foreground">
                Sales Stage
              </label>
              <select
                value={lead.stage}
                disabled={isPending}
                onChange={(e) =>
                  handleFieldUpdate({ stage: e.target.value as LeadStage })
                }
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium"
              >
                {Object.entries(LEAD_STAGE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-foreground">
                Side Outcome (Separate from Stage)
              </label>
              <select
                value={lead.sideOutcome ?? ""}
                disabled={isPending}
                onChange={(e) =>
                  handleFieldUpdate({
                    sideOutcome: (e.target.value || null) as
                      | LeadSideOutcome
                      | null,
                  })
                }
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium"
              >
                <option value="">None (Active Funnel)</option>
                {Object.entries(LEAD_SIDE_OUTCOME_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-foreground">
                Priority
              </label>
              <select
                value={lead.priority}
                disabled={isPending}
                onChange={(e) =>
                  handleFieldUpdate({
                    priority: e.target.value as LeadPriority,
                  })
                }
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            {canAssign && (
              <div>
                <label className="mb-1 block font-semibold text-foreground">
                  Assigned Salesperson
                </label>
                <select
                  value={lead.assignedTo ?? ""}
                  disabled={isPending}
                  onChange={(e) =>
                    handleFieldUpdate({
                      assignedTo: e.target.value || null,
                    })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium"
                >
                  <option value="">Unassigned</option>
                  {assignees.map((a) => (
                    <option key={a.userId} value={a.userId}>
                      {a.fullName}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Schedule Follow-Up / Site Visit */}
          <div className="rounded-card border border-border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <CalendarPlus className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold text-foreground">
                Schedule Follow-Up
              </h2>
            </div>

            {taskState.error && (
              <div className="mb-2 rounded bg-danger-soft px-2.5 py-1.5 text-[11px] text-danger">
                {taskState.error}
              </div>
            )}
            {taskState.success && (
              <div className="mb-2 rounded bg-success-soft px-2.5 py-1.5 text-[11px] text-success">
                {taskState.success}
              </div>
            )}

            <form action={taskFormAction} className="space-y-2.5 text-xs">
              <input type="hidden" name="leadId" value={lead.id} />
              <input
                name="title"
                required
                defaultValue={`Follow up with ${lead.name}`}
                className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
              />
              <select
                name="taskType"
                defaultValue="follow_up"
                className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
              >
                {Object.entries(TASK_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <input
                name="dueAt"
                type="datetime-local"
                required
                defaultValue={defaultDueIst}
                className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={taskPending}
                className="w-full rounded-lg border border-border bg-background py-2 text-xs font-semibold text-primary hover:bg-primary-soft"
              >
                {taskPending ? "Scheduling..." : "Add to Tasks"}
              </button>
            </form>
          </div>
        </section>

        {/* CENTER COLUMN: Activity Timeline & Quick Log */}
        <section className="space-y-4 rounded-card border border-border bg-card p-5 shadow-sm lg:col-span-5">
          <h2 className="text-base font-bold text-foreground">
            Activity &amp; Communication Timeline
          </h2>

          <form
            onSubmit={handleLogActivity}
            className="space-y-2.5 rounded-lg border border-border bg-background p-3.5"
          >
            <div className="flex flex-wrap gap-1.5">
              {(["call", "whatsapp", "email", "meeting", "note"] as const).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setActivityType(t)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize ${
                      activityType === t
                        ? "bg-primary text-white"
                        : "bg-card text-muted-foreground border border-border"
                    }`}
                  >
                    {t}
                  </button>
                )
              )}
            </div>
            <textarea
              rows={3}
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={`Log ${activityType} interaction details or notes...`}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {isPending ? "Saving..." : "Log Activity"}
              </button>
            </div>
          </form>

          {activities.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No interactions logged yet. Record your first call or WhatsApp
              note above.
            </p>
          ) : (
            <ul className="space-y-3">
              {activities.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-border bg-background p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-primary-soft px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                      {item.activityType}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {formatIST(item.createdAt, { includeTime: true })}
                    </span>
                  </div>
                  <p className="mt-2 text-foreground">{item.summary}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    by {item.authorName}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* RIGHT COLUMN: Score & Convert to 360° Customer */}
        <section className="space-y-4 lg:col-span-3">
          <div className="rounded-card border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-foreground">
                Lead Score
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-bold text-primary">
                <Flame className="h-3.5 w-3.5" />
                {lead.score}/100
              </span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Calculated deterministically from budget, purchase interest,
              responsiveness, timeline, and location.
            </p>
            <div className="mt-3 rounded-lg border border-border bg-background p-3 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                Gemini AI Assistant Panel
              </div>
              <p className="mt-1">
                AI score explanations, message drafts, and call summaries
                activate in Phase 5.
              </p>
            </div>
          </div>

          <div className="rounded-card border border-border bg-card p-5 shadow-sm">
            <h2 className="text-sm font-bold text-foreground">
              Customer Conversion
            </h2>

            {lead.convertedContactId ? (
              <div className="mt-3 space-y-3">
                <div className="flex items-center gap-2 rounded-lg bg-success-soft px-3 py-2 text-xs font-semibold text-success">
                  <CheckCircle2 className="h-4 w-4" />
                  Converted to 360° Customer
                </div>
                <Link
                  href={`/contacts/${lead.convertedContactId}`}
                  className="block w-full rounded-lg bg-primary px-4 py-2 text-center text-xs font-semibold text-white hover:bg-primary-hover"
                >
                  Open 360° Customer Profile →
                </Link>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <p className="text-xs text-muted-foreground">
                  Converting creates a 360° Customer Profile, keeps full
                  enquiry &amp; timeline history, and optionally opens a Deal in
                  your pipeline.
                </p>
                <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={createDealOnConvert}
                    onChange={(e) => setCreateDealOnConvert(e.target.checked)}
                  />
                  Also create an initial Deal
                </label>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleConvert}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  <UserCheck className="h-4 w-4" />
                  {isPending ? "Converting..." : "Convert to Customer"}
                </button>
              </div>
            )}
          </div>

          {/* Schedule Follow-Up / Site Visit */}
          <div className="rounded-card border border-border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <CalendarPlus className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold text-foreground">
                Schedule Follow-Up
              </h2>
            </div>

            {taskState.error && (
              <div className="mb-2 rounded bg-danger-soft px-2.5 py-1.5 text-[11px] text-danger">
                {taskState.error}
              </div>
            )}
            {taskState.success && (
              <div className="mb-2 rounded bg-success-soft px-2.5 py-1.5 text-[11px] text-success">
                {taskState.success}
              </div>
            )}

            <form action={taskFormAction} className="space-y-2.5 text-xs">
              <input type="hidden" name="leadId" value={lead.id} />
              <input
                name="title"
                required
                defaultValue={`Follow up with ${lead.name}`}
                className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
              />
              <select
                name="taskType"
                defaultValue="follow_up"
                className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
              >
                {Object.entries(TASK_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <input
                name="dueAt"
                type="datetime-local"
                required
                defaultValue={defaultDueIst}
                className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={taskPending}
                className="w-full rounded-lg border border-border bg-background py-2 text-xs font-semibold text-primary hover:bg-primary-soft"
              >
                {taskPending ? "Scheduling..." : "Add to Tasks"}
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}

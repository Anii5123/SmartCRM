"use client";

import React, { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  FileText,
  MessageCircle,
  Paperclip,
  Phone,
  Upload,
} from "lucide-react";
import {
  getAttachmentSignedUrlAction,
  logContactInteractionAction,
  uploadContactAttachmentAction,
  type ContactActionState,
} from "@/app/actions/contacts";
import { formatINR, formatIST } from "@/lib/format";
import { buildWhatsAppUrl } from "@/lib/leads/constants";

export interface Contact360Data {
  id: string;
  customerCode: string;
  name: string;
  phone: string | null;
  email: string | null;
  location: string | null;
  status: string;
  totalPurchasesInr: number;
  assigneeName: string | null;
  enquiries: {
    id: string;
    requirement: string | null;
    source: string;
    budgetInr: number | null;
    createdAt: string;
  }[];
  deals: {
    id: string;
    title: string;
    expectedValueInr: number;
    realizedValueInr: number;
    stageName: string;
  }[];
  activities: {
    id: string;
    activityType: string;
    summary: string;
    authorName: string;
    createdAt: string;
  }[];
  attachments: {
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: string;
  }[];
}

const initialUploadState: ContactActionState = {};

export function ContactProfileClient({
  contact,
  hideRevenue,
}: {
  contact: Contact360Data;
  hideRevenue: boolean;
}) {
  const [activityType, setActivityType] = useState<
    "call" | "whatsapp" | "email" | "meeting" | "note"
  >("call");
  const [summary, setSummary] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [uploadState, uploadAction, uploadPending] = useActionState(
    uploadContactAttachmentAction,
    initialUploadState
  );

  const waUrl = buildWhatsAppUrl(contact.phone);

  const handleLog = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    startTransition(async () => {
      const res = await logContactInteractionAction({
        contactId: contact.id,
        activityType,
        summary,
      });
      if (res.error) setErr(res.error);
      if (res.success) {
        setSummary("");
        setMsg(res.success);
      }
    });
  };

  const handleDownload = (attachmentId: string) => {
    setErr(null);
    startTransition(async () => {
      const res = await getAttachmentSignedUrlAction(attachmentId);
      if (res.error) {
        setErr(res.error);
      } else if (res.url) {
        window.open(res.url, "_blank", "noopener,noreferrer");
      }
    });
  };

  return (
    <div className="space-y-6">
      <Link
        href="/contacts"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Customers
      </Link>

      {/* Header Profile Card */}
      <div className="flex flex-col justify-between gap-4 rounded-card border border-border bg-card p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-primary-soft px-2 py-0.5 font-mono text-xs font-bold text-primary">
              {contact.customerCode}
            </span>
            <span className="rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold capitalize text-success">
              {contact.status}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-foreground">
            {contact.name}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {contact.phone || "No phone"} · {contact.email || "No email"} ·{" "}
            {contact.location || "Location N/A"} · Owner:{" "}
            <strong>{contact.assigneeName || "Unassigned"}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!hideRevenue && (
            <div className="rounded-lg bg-secondary px-3.5 py-2 text-right">
              <div className="text-[10px] font-semibold uppercase text-muted-foreground">
                Total Purchases
              </div>
              <div className="text-base font-bold text-foreground">
                {formatINR(contact.totalPurchasesInr)}
              </div>
            </div>
          )}
          {contact.phone && (
            <a
              href={`tel:${contact.phone}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-secondary"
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-success-soft px-3 py-2 text-xs font-semibold text-success"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
          )}
        </div>
      </div>

      {(err || uploadState.error) && (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
          {err || uploadState.error}
        </div>
      )}
      {(msg || uploadState.success) && (
        <div className="rounded-lg border border-success/30 bg-success-soft px-3.5 py-2.5 text-xs font-medium text-success">
          {msg || uploadState.success}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Enquiries, Deals & Private Documents */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-card border border-border bg-card p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-foreground">
              Previous Enquiries ({contact.enquiries.length})
            </h2>
            {contact.enquiries.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No linked enquiries.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {contact.enquiries.map((eq) => (
                  <li
                    key={eq.id}
                    className="rounded-lg border border-border bg-background p-3"
                  >
                    <div className="flex items-center justify-between font-semibold text-foreground">
                      <span>{eq.requirement || "Property Enquiry"}</span>
                      <span>{eq.budgetInr ? formatINR(eq.budgetInr) : "—"}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-muted-foreground">
                      Source: {eq.source} · {formatIST(eq.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {!hideRevenue && (
            <section className="rounded-card border border-border bg-card p-5 shadow-sm">
              <h2 className="mb-3 text-sm font-bold text-foreground">
                Deals &amp; Opportunities ({contact.deals.length})
              </h2>
              {contact.deals.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No deals linked yet.
                </p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {contact.deals.map((d) => (
                    <li
                      key={d.id}
                      className="flex items-center justify-between rounded-lg border border-border bg-background p-3"
                    >
                      <div>
                        <div className="font-semibold text-foreground">
                          {d.title}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Stage: {d.stageName}
                        </div>
                      </div>
                      <div className="font-bold text-primary">
                        {formatINR(d.expectedValueInr)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section className="rounded-card border border-border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <Paperclip className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold text-foreground">
                Documents &amp; Attachments ({contact.attachments.length})
              </h2>
            </div>

            <form action={uploadAction} className="mb-4 space-y-2">
              <input type="hidden" name="contactId" value={contact.id} />
              <input
                name="file"
                type="file"
                required
                className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={uploadPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploadPending ? "Uploading..." : "Upload Private Document"}
              </button>
              <p className="text-[11px] text-muted-foreground">
                Private storage · 60-second expiring download links · max 10 MB.
              </p>
            </form>

            {contact.attachments.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No documents uploaded yet.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {contact.attachments.map((att) => (
                  <li
                    key={att.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-foreground">
                          {att.fileName}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {Math.round(att.sizeBytes / 1024)} KB ·{" "}
                          {formatIST(att.createdAt)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDownload(att.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-border bg-card px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary-soft"
                    >
                      <Download className="h-3 w-3" />
                      Open
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right: Unified Communication Timeline */}
        <section className="space-y-4 rounded-card border border-border bg-card p-5 shadow-sm lg:col-span-7">
          <h2 className="text-base font-bold text-foreground">
            Communication &amp; Notes Timeline
          </h2>

          <form
            onSubmit={handleLog}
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
                        : "border border-border bg-card text-muted-foreground"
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
              placeholder={`Add ${activityType} log or internal reminder note...`}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {isPending ? "Saving..." : "Save to Timeline"}
              </button>
            </div>
          </form>

          {contact.activities.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No interactions logged yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {contact.activities.map((act) => (
                <li
                  key={act.id}
                  className="rounded-lg border border-border bg-background p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-primary-soft px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                      {act.activityType}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {formatIST(act.createdAt, { includeTime: true })}
                    </span>
                  </div>
                  <p className="mt-2 text-foreground">{act.summary}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    by {act.authorName}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

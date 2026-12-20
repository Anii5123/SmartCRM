"use client";

import React, { useActionState, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  Flame,
  MessageCircle,
  Phone,
  Plus,
  Search,
  UserPlus,
  X,
} from "lucide-react";
import {
  bulkAssignLeadsAction,
  createLeadAction,
  importLeadsCsvAction,
  type CsvImportState,
  type LeadActionState,
} from "@/app/actions/leads";
import { formatINR, formatIST } from "@/lib/format";
import {
  buildWhatsAppUrl,
  LEAD_PRIORITY_STYLES,
  LEAD_SIDE_OUTCOME_LABELS,
  LEAD_SOURCES,
  LEAD_STAGE_LABELS,
} from "@/lib/leads/constants";
import type { LeadPriority, LeadSideOutcome, LeadStage } from "@/types/crm";

export interface LeadRow {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  source: string;
  stage: LeadStage;
  sideOutcome: LeadSideOutcome | null;
  priority: LeadPriority;
  assignedTo: string | null;
  assigneeName: string | null;
  budgetInr: number | null;
  preferredLocation: string | null;
  requirement: string | null;
  score: number;
  convertedContactId: string | null;
  createdAt: string;
}

export interface AssigneeOption {
  userId: string;
  fullName: string;
  role: string;
}

const FILTER_CHIPS = [
  { id: "all", label: "All Leads" },
  { id: "new", label: "New" },
  { id: "contacted", label: "Contacted" },
  { id: "qualified", label: "Qualified" },
  { id: "hot", label: "Hot (70+)" },
  { id: "unassigned", label: "Unassigned" },
  { id: "side", label: "Side Outcomes" },
] as const;

type FilterChip = (typeof FILTER_CHIPS)[number]["id"];

const initialLeadState: LeadActionState = {};
const initialCsvState: CsvImportState = {};

export function LeadsWorkspace({
  leads,
  assignees,
  canAssign,
  openNewModalInitially,
  initialSearch = "",
  enquiryFormPath,
}: {
  leads: LeadRow[];
  assignees: AssigneeOption[];
  canAssign: boolean;
  openNewModalInitially?: boolean;
  initialSearch?: string;
  enquiryFormPath: string;
}) {
  const [search, setSearch] = useState(initialSearch);
  const [activeFilter, setActiveFilter] = useState<FilterChip>("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  React.useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);
  const [bulkAssignee, setBulkAssignee] = useState(assignees[0]?.userId ?? "");
  const [previewLead, setPreviewLead] = useState<LeadRow | null>(null);
  const [showAddModal, setShowAddModal] = useState(
    Boolean(openNewModalInitially)
  );
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);
  const [isBulkPending, startBulkTransition] = useTransition();

  const [createState, createAction, createPending] = useActionState(
    createLeadAction,
    initialLeadState
  );
  const [csvState, csvAction, csvPending] = useActionState(
    importLeadsCsvAction,
    initialCsvState
  );

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (activeFilter === "new" && lead.stage !== "new") return false;
      if (activeFilter === "contacted" && lead.stage !== "contacted")
        return false;
      if (activeFilter === "qualified" && lead.stage !== "qualified")
        return false;
      if (activeFilter === "hot" && lead.score < 70) return false;
      if (activeFilter === "unassigned" && lead.assignedTo !== null)
        return false;
      if (activeFilter === "side" && lead.sideOutcome === null) return false;

      if (!q) return true;
      return (
        lead.name.toLowerCase().includes(q) ||
        (lead.phone ?? "").toLowerCase().includes(q) ||
        (lead.email ?? "").toLowerCase().includes(q) ||
        (lead.preferredLocation ?? "").toLowerCase().includes(q) ||
        (lead.requirement ?? "").toLowerCase().includes(q)
      );
    });
  }, [leads, search, activeFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkAssign = () => {
    if (!bulkAssignee || selectedIds.length === 0) return;
    setBulkMsg(null);
    startBulkTransition(async () => {
      const res = await bulkAssignLeadsAction(selectedIds, bulkAssignee);
      if (res.error) setBulkMsg(res.error);
      if (res.success) {
        setBulkMsg(res.success);
        setSelectedIds([]);
      }
    });
  };

  const downloadBadRowsCsv = () => {
    if (!csvState.summary?.badRows.length) return;
    const header = "row_number,reason,raw_line\n";
    const body = csvState.summary.badRows
      .map(
        (r) =>
          `${r.rowNumber},"${r.reason.replace(/"/g, '""')}","${r.raw.replace(/"/g, '""')}"`
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "smartcrm_csv_errors.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Action Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Leads
          </h1>
          <p className="text-xs text-muted-foreground">
            Capture enquiries in under 30 seconds, deduplicate, assign, and
            convert to 360° customers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={enquiryFormPath}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Enquiry Form
          </Link>
          <button
            type="button"
            onClick={() => setShowCsvModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Lead
          </button>
        </div>
      </div>

      {/* Search & Filter Chips */}
      <div className="flex flex-col gap-3 rounded-card border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex max-w-md flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, email, location, requirement..."
              className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </div>

          {canAssign && selectedIds.length > 0 && (
            <div className="flex items-center gap-2 rounded-lg bg-primary-soft px-3 py-1.5">
              <UserPlus className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-semibold text-primary">
                {selectedIds.length} selected
              </span>
              <select
                value={bulkAssignee}
                onChange={(e) => setBulkAssignee(e.target.value)}
                className="rounded border border-border bg-card px-2 py-1 text-xs text-foreground"
              >
                {assignees.map((a) => (
                  <option key={a.userId} value={a.userId}>
                    {a.fullName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleBulkAssign}
                disabled={isBulkPending}
                className="rounded bg-primary px-2.5 py-1 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                {isBulkPending ? "Assigning..." : "Assign"}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setActiveFilter(chip.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                activeFilter === chip.id
                  ? "bg-primary text-white"
                  : "bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {bulkMsg && (
          <div className="rounded-lg bg-success-soft px-3 py-2 text-xs font-medium text-success">
            {bulkMsg}
          </div>
        )}
      </div>

      {/* Empty State */}
      {filteredLeads.length === 0 ? (
        <div className="rounded-card border border-dashed border-border bg-card p-10 text-center shadow-sm">
          <h2 className="text-base font-bold text-foreground">
            No leads match this view yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
            Leads captured manually, via CSV import, or through your public
            website enquiry form appear here for follow-up and qualification.
          </p>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Add First Lead
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Lead Cards */}
          <div className="space-y-3 md:hidden">
            {filteredLeads.map((lead) => {
              const waUrl = buildWhatsAppUrl(lead.phone);
              const priStyle = LEAD_PRIORITY_STYLES[lead.priority];
              return (
                <div
                  key={lead.id}
                  className="rounded-card border border-border bg-card p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/leads/${lead.id}`}
                        className="text-sm font-bold text-foreground hover:text-primary"
                      >
                        {lead.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {lead.requirement || "Enquiry"} ·{" "}
                        {lead.preferredLocation || "Location N/A"}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary">
                      <Flame className="h-3 w-3" />
                      {lead.score}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <span className={`rounded px-2 py-0.5 ${priStyle.className}`}>
                      {priStyle.label} Priority
                    </span>
                    <span className="rounded bg-secondary px-2 py-0.5 text-foreground">
                      {LEAD_STAGE_LABELS[lead.stage]}
                    </span>
                    {lead.budgetInr ? (
                      <span className="rounded bg-success-soft px-2 py-0.5 text-success">
                        {formatINR(lead.budgetInr)}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    {lead.phone && (
                      <a
                        href={`tel:${lead.phone}`}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-border bg-background py-1.5 text-xs font-semibold text-foreground"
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
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-success-soft py-1.5 text-xs font-semibold text-success"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    )}
                    <Link
                      href={`/leads/${lead.id}`}
                      className="inline-flex flex-1 items-center justify-center rounded-lg bg-primary py-1.5 text-xs font-semibold text-white"
                    >
                      Open
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table + Side Preview Drawer */}
          <div className="hidden gap-4 md:flex">
            <div className="min-w-0 flex-1 overflow-hidden rounded-card border border-border bg-card shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-background text-xs font-semibold text-muted-foreground">
                      {canAssign && <th className="w-10 px-4 py-3" />}
                      <th className="px-4 py-3">Lead</th>
                      <th className="px-4 py-3">Score</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Stage</th>
                      <th className="px-4 py-3">Budget</th>
                      <th className="px-4 py-3">Owner</th>
                      <th className="px-4 py-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredLeads.map((lead) => {
                      const priStyle = LEAD_PRIORITY_STYLES[lead.priority];
                      return (
                        <tr
                          key={lead.id}
                          onClick={() => setPreviewLead(lead)}
                          className={`cursor-pointer transition hover:bg-background/80 ${
                            previewLead?.id === lead.id ? "bg-primary-soft/30" : ""
                          }`}
                        >
                          {canAssign && (
                            <td
                              className="px-4 py-3"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={selectedIds.includes(lead.id)}
                                onChange={() => toggleSelect(lead.id)}
                                aria-label={`Select ${lead.name}`}
                              />
                            </td>
                          )}
                          <td className="px-4 py-3">
                            <div className="font-semibold text-foreground">
                              {lead.name}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {lead.phone || lead.email} ·{" "}
                              {lead.preferredLocation || lead.source}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                                lead.score >= 70
                                  ? "bg-danger-soft text-danger"
                                  : lead.score >= 40
                                    ? "bg-warning-soft text-warning"
                                    : "bg-secondary text-muted-foreground"
                              }`}
                            >
                              {lead.score}/100
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded px-2 py-0.5 text-xs font-semibold ${priStyle.className}`}
                            >
                              {priStyle.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <div className="font-semibold text-foreground">
                              {LEAD_STAGE_LABELS[lead.stage]}
                            </div>
                            {lead.sideOutcome && (
                              <div className="text-[11px] text-muted-foreground">
                                {LEAD_SIDE_OUTCOME_LABELS[lead.sideOutcome]}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-foreground">
                            {lead.budgetInr ? formatINR(lead.budgetInr) : "—"}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {lead.assigneeName || "Unassigned"}
                          </td>
                          <td
                            className="px-4 py-3 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Link
                              href={`/leads/${lead.id}`}
                              className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary-soft"
                            >
                              Open →
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Side Preview Drawer */}
            {previewLead && (
              <aside className="w-80 shrink-0 rounded-card border border-border bg-card p-5 shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-base font-bold text-foreground">
                      {previewLead.name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Created {formatIST(previewLead.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewLead(null)}
                    className="rounded p-1 text-muted-foreground hover:bg-secondary"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <dl className="mt-4 space-y-2.5 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Phone</dt>
                    <dd className="font-semibold text-foreground">
                      {previewLead.phone || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="font-semibold text-foreground">
                      {previewLead.email || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Requirement</dt>
                    <dd className="font-semibold text-foreground">
                      {previewLead.requirement || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Preferred Location</dt>
                    <dd className="font-semibold text-foreground">
                      {previewLead.preferredLocation || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Budget</dt>
                    <dd className="font-semibold text-foreground">
                      {previewLead.budgetInr
                        ? formatINR(previewLead.budgetInr)
                        : "—"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-col gap-2">
                  <Link
                    href={`/leads/${previewLead.id}`}
                    className="w-full rounded-lg bg-primary px-4 py-2 text-center text-xs font-semibold text-white hover:bg-primary-hover"
                  >
                    Open Full 3-Column Lead View
                  </Link>
                  {previewLead.convertedContactId && (
                    <Link
                      href={`/contacts/${previewLead.convertedContactId}`}
                      className="w-full rounded-lg border border-border bg-background px-4 py-2 text-center text-xs font-semibold text-foreground hover:bg-secondary"
                    >
                      View 360° Customer Profile
                    </Link>
                  )}
                </div>
              </aside>
            )}
          </div>
        </>
      )}

      {/* Quick Add Lead Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <div className="w-full max-w-lg rounded-card border border-border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">
                Quick Add Lead (&lt;30s)
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded p-1 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {createState.error && (
              <div className="mb-3 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
                {createState.error}
                {createState.duplicateLeadId && (
                  <Link
                    href={`/leads/${createState.duplicateLeadId}`}
                    className="ml-2 underline"
                  >
                    Open existing lead
                  </Link>
                )}
              </div>
            )}
            {createState.success && (
              <div className="mb-3 rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-xs font-medium text-success">
                {createState.success}
              </div>
            )}

            <form action={createAction} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">
                  Full Name *
                </label>
                <input
                  name="name"
                  required
                  placeholder="Rahul Sharma"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Phone Number
                </label>
                <input
                  name="phone"
                  placeholder="9876543210"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Email Address
                </label>
                <input
                  name="email"
                  type="email"
                  placeholder="rahul@example.com"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Requirement
                </label>
                <input
                  name="requirement"
                  placeholder="2 BHK Apartment"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Budget (INR)
                </label>
                <input
                  name="budgetInr"
                  type="number"
                  min={0}
                  placeholder="6000000"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Preferred Location
                </label>
                <input
                  name="preferredLocation"
                  placeholder="Pune"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Source &amp; Priority
                </label>
                <div className="flex gap-2">
                  <select
                    name="source"
                    defaultValue="manual"
                    className="w-1/2 rounded-lg border border-border bg-background px-2 py-2 text-xs"
                  >
                    {LEAD_SOURCES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <select
                    name="priority"
                    defaultValue="medium"
                    className="w-1/2 rounded-lg border border-border bg-background px-2 py-2 text-xs"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              {canAssign && (
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold">
                    Assign To (leave blank for automatic rotation)
                  </label>
                  <select
                    name="assignedTo"
                    defaultValue=""
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Auto-assign (Round-Robin)</option>
                    {assignees.map((a) => (
                      <option key={a.userId} value={a.userId}>
                        {a.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={createPending}
                  className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {createPending ? "Saving..." : "Save Lead"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <div className="w-full max-w-lg rounded-card border border-border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">
                Import Leads from CSV
              </h2>
              <button
                type="button"
                onClick={() => setShowCsvModal(false)}
                className="rounded p-1 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mb-3 text-xs text-muted-foreground">
              Supported columns: <code>name</code>, <code>phone</code>,{" "}
              <code>email</code>, <code>source</code>, <code>priority</code>,{" "}
              <code>budget</code> (supports <code>60L</code> / <code>1.2Cr</code>
              ), <code>location</code>, <code>requirement</code>.
            </p>

            {csvState.error && (
              <div className="mb-3 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
                {csvState.error}
              </div>
            )}

            {csvState.summary && (
              <div className="mb-4 rounded-lg border border-border bg-background p-3 text-xs">
                <div className="font-bold text-foreground">Import Summary</div>
                <ul className="mt-1 space-y-1">
                  <li className="text-success">
                    Imported: <strong>{csvState.summary.importedCount}</strong>
                  </li>
                  <li className="text-warning">
                    Skipped duplicates:{" "}
                    <strong>{csvState.summary.duplicateCount}</strong>
                  </li>
                  <li className="text-danger">
                    Invalid rows: <strong>{csvState.summary.badCount}</strong>
                  </li>
                </ul>
                {csvState.summary.badCount > 0 && (
                  <button
                    type="button"
                    onClick={downloadBadRowsCsv}
                    className="mt-2 inline-flex items-center gap-1 rounded bg-danger-soft px-2.5 py-1 text-[11px] font-semibold text-danger"
                  >
                    <Download className="h-3 w-3" />
                    Download Error Report CSV
                  </button>
                )}
              </div>
            )}

            <form action={csvAction} className="space-y-4">
              <input
                name="file"
                type="file"
                accept=".csv,text/csv"
                required
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCsvModal(false)}
                  className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={csvPending}
                  className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {csvPending ? "Importing..." : "Upload & Import"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

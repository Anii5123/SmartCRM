"use client";

import React, { useActionState, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  Building,
  CheckCircle2,
  GripVertical,
  IndianRupee,
  Kanban,
  Plus,
  RotateCcw,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import {
  createDealAction,
  createProductAction,
  deleteDealAction,
  moveDealStageAction,
  seedSampleProductsAction,
  updateProductStatusAction,
  type DealActionState,
} from "@/app/actions/deals";
import type { AssigneeOption } from "@/components/leads/leads-workspace";
import {
  computePipelineSummary,
  LOSS_REASON_PRESETS,
  type StageInfo,
} from "@/lib/deals/metrics";
import { formatINR, formatIST } from "@/lib/format";

export interface DealCardItem {
  id: string;
  title: string;
  contactId: string;
  contactName: string;
  productId: string | null;
  productLabel: string | null;
  stageId: string;
  expectedValueInr: number;
  realizedValueInr: number;
  probability: number;
  assignedTo: string | null;
  assigneeName: string | null;
  expectedCloseDate: string | null;
  lossReason: string | null;
}

export interface ProductItem {
  id: string;
  projectName: string;
  unitType: string;
  location: string | null;
  priceInr: number;
  status: "available" | "reserved" | "sold" | "archived";
}

export interface ContactOption {
  id: string;
  name: string;
  customerCode: string | null;
}

const initialState: DealActionState = {};

export function DealsPipelineClient({
  initialDeals,
  stages,
  products,
  contacts,
  assignees,
  canManageCatalog,
  isOwner,
}: {
  initialDeals: DealCardItem[];
  stages: StageInfo[];
  products: ProductItem[];
  contacts: ContactOption[];
  assignees: AssigneeOption[];
  canManageCatalog: boolean;
  isOwner: boolean;
}) {
  const [deals, setDeals] = useState<DealCardItem[]>(initialDeals);
  const [activeTab, setActiveTab] = useState<"kanban" | "catalog">("kanban");
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [showNewDealModal, setShowNewDealModal] = useState(false);
  const [selectedProductForDeal, setSelectedProductForDeal] = useState("");
  const [dealValueInput, setDealValueInput] = useState("");

  // Mandatory Loss Reason Modal
  const [pendingLossMove, setPendingLossMove] = useState<{
    deal: DealCardItem;
    targetStage: StageInfo;
  } | null>(null);
  const [lossReasonInput, setLossReasonInput] = useState("");

  // Undo Banner after stage transition
  const [undoState, setUndoState] = useState<{
    dealId: string;
    dealTitle: string;
    previousStageId: string;
    targetStageName: string;
  } | null>(null);

  const [feedback, setFeedback] = useState<{
    error?: string;
    success?: string;
  }>({});
  const [isPending, startTransition] = useTransition();

  const [createDealState, createDealFormAction, createDealPending] =
    useActionState(createDealAction, initialState);
  const [createProductState, createProductFormAction, createProductPending] =
    useActionState(createProductAction, initialState);

  const summary = useMemo(
    () => computePipelineSummary(deals, stages),
    [deals, stages]
  );

  const executeMove = (
    deal: DealCardItem,
    targetStage: StageInfo,
    lossReason?: string
  ) => {
    const previousStageId = deal.stageId;
    if (previousStageId === targetStage.id) return;

    // Optimistic UI update
    setDeals((prev) =>
      prev.map((d) =>
        d.id === deal.id
          ? {
              ...d,
              stageId: targetStage.id,
              probability: targetStage.isWon
                ? 100
                : targetStage.isLost
                  ? 0
                  : targetStage.defaultProbability,
              realizedValueInr: targetStage.isWon ? d.expectedValueInr : 0,
              lossReason: targetStage.isLost ? lossReason ?? null : null,
            }
          : d
      )
    );

    setFeedback({});
    startTransition(async () => {
      const res = await moveDealStageAction({
        dealId: deal.id,
        targetStageId: targetStage.id,
        lossReason,
      });

      if (res.error) {
        // Revert optimistic update on failure
        setDeals((prev) =>
          prev.map((d) =>
            d.id === deal.id ? { ...d, stageId: previousStageId } : d
          )
        );
        setFeedback({ error: res.error });
      } else {
        setUndoState({
          dealId: deal.id,
          dealTitle: deal.title,
          previousStageId,
          targetStageName: targetStage.name,
        });
      }
    });
  };

  const requestMove = (dealId: string, targetStageId: string) => {
    const deal = deals.find((d) => d.id === dealId);
    const targetStage = stages.find((s) => s.id === targetStageId);
    if (!deal || !targetStage || deal.stageId === targetStage.id) return;

    if (targetStage.isLost) {
      setLossReasonInput("");
      setPendingLossMove({ deal, targetStage });
      return;
    }

    executeMove(deal, targetStage);
  };

  const handleConfirmLoss = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingLossMove) return;
    if (lossReasonInput.trim().length < 3) return;
    const { deal, targetStage } = pendingLossMove;
    setPendingLossMove(null);
    executeMove(deal, targetStage, lossReasonInput.trim());
  };

  const handleUndo = () => {
    if (!undoState) return;
    const deal = deals.find((d) => d.id === undoState.dealId);
    const prevStage = stages.find((s) => s.id === undoState.previousStageId);
    setUndoState(null);
    if (deal && prevStage && !prevStage.isLost) {
      executeMove(deal, prevStage);
    }
  };

  const handleSeedProducts = () => {
    setFeedback({});
    startTransition(async () => {
      const res = await seedSampleProductsAction();
      setFeedback(res);
    });
  };

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Sales Pipeline &amp; Deals
          </h1>
          <p className="text-xs text-muted-foreground">
            Drag deals across stages with instant Undo, mandatory loss reasons,
            and strict expected vs. realized revenue separation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                activeTab === "kanban"
                  ? "bg-primary text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Kanban Board
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("catalog")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                activeTab === "catalog"
                  ? "bg-primary text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Building className="h-3.5 w-3.5" />
              Property Catalog ({products.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowNewDealModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            New Deal
          </button>
        </div>
      </div>

      {/* Revenue Integrity Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-card border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>Expected Pipeline ({summary.openDealsCount} Open)</span>
            <TrendingUp className="h-4 w-4 text-warning" />
          </div>
          <div className="mt-1.5 text-xl font-bold text-foreground">
            {formatINR(summary.expectedPipelineInr)}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            Weighted forecast: {formatINR(summary.weightedPipelineInr)}
          </div>
        </div>

        <div className="rounded-card border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>Realized Revenue ({summary.wonDealsCount} Won)</span>
            <IndianRupee className="h-4 w-4 text-success" />
          </div>
          <div className="mt-1.5 text-xl font-bold text-success">
            {formatINR(summary.realizedRevenueInr)}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            Closed Won deals only (never mixed with pipeline)
          </div>
        </div>

        <div className="rounded-card border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>Closed Lost ({summary.lostDealsCount})</span>
            <CheckCircle2 className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 text-xl font-bold text-foreground">
            {summary.openDealsCount + summary.wonDealsCount + summary.lostDealsCount}{" "}
            Total Deals
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            100% of Lost deals require a logged reason
          </div>
        </div>
      </div>

      {/* Undo & Feedback Toasts */}
      {undoState && (
        <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary-soft px-4 py-2.5 text-xs font-semibold text-primary">
          <span>
            Moved &ldquo;{undoState.dealTitle}&rdquo; to{" "}
            {undoState.targetStageName}.
          </span>
          <button
            type="button"
            onClick={handleUndo}
            className="inline-flex items-center gap-1 rounded bg-primary px-2.5 py-1 text-[11px] text-white hover:bg-primary-hover"
          >
            <RotateCcw className="h-3 w-3" />
            Undo
          </button>
        </div>
      )}

      {feedback.error && (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-4 py-2.5 text-xs font-medium text-danger">
          {feedback.error}
        </div>
      )}
      {feedback.success && (
        <div className="rounded-lg border border-success/30 bg-success-soft px-4 py-2.5 text-xs font-medium text-success">
          {feedback.success}
        </div>
      )}

      {/* TAB 1: KANBAN PIPELINE */}
      {activeTab === "kanban" ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {stages.map((stage) => {
            const stageDeals = deals.filter((d) => d.stageId === stage.id);
            const columnTotal = stageDeals.reduce(
              (sum, d) =>
                sum +
                (stage.isWon
                  ? d.realizedValueInr || d.expectedValueInr
                  : d.expectedValueInr),
              0
            );

            return (
              <div
                key={stage.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedDealId) {
                    requestMove(draggedDealId, stage.id);
                    setDraggedDealId(null);
                  }
                }}
                className="flex w-72 shrink-0 flex-col rounded-card border border-border bg-secondary/70 p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-xs font-bold ${
                          stage.isWon
                            ? "text-success"
                            : stage.isLost
                              ? "text-danger"
                              : "text-foreground"
                        }`}
                      >
                        {stage.name}
                      </span>
                      <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                        {stageDeals.length}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold text-muted-foreground">
                      {formatINR(columnTotal)}
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-muted-foreground">
                    {stage.defaultProbability}%
                  </span>
                </div>

                <div className="flex-1 space-y-2.5">
                  {stageDeals.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border bg-card/50 p-4 text-center text-[11px] text-muted-foreground">
                      Drop deal here
                    </div>
                  ) : (
                    stageDeals.map((deal) => (
                      <div
                        key={deal.id}
                        draggable
                        onDragStart={() => setDraggedDealId(deal.id)}
                        className="cursor-grab rounded-lg border border-border bg-card p-3 shadow-sm transition hover:border-primary/40 active:cursor-grabbing"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-foreground">
                              {deal.title}
                            </div>
                            <Link
                              href={`/contacts/${deal.contactId}`}
                              className="text-[11px] font-medium text-primary hover:underline"
                            >
                              {deal.contactName}
                            </Link>
                          </div>
                          <GripVertical className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </div>

                        {deal.productLabel && (
                          <div className="mt-1.5 truncate text-[11px] text-muted-foreground">
                            {deal.productLabel}
                          </div>
                        )}

                        <div className="mt-2 flex items-center justify-between text-xs">
                          <span className="font-bold text-foreground">
                            {formatINR(
                              stage.isWon
                                ? deal.realizedValueInr || deal.expectedValueInr
                                : deal.expectedValueInr
                            )}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {deal.assigneeName || "Unassigned"}
                          </span>
                        </div>

                        {deal.expectedCloseDate && (
                          <div className="mt-1 text-[10px] text-muted-foreground">
                            Close: {formatIST(deal.expectedCloseDate)}
                          </div>
                        )}

                        {deal.lossReason && (
                          <div className="mt-1.5 rounded bg-danger-soft px-2 py-1 text-[10px] font-medium text-danger">
                            Lost: {deal.lossReason}
                          </div>
                        )}

                        {/* Mobile / Accessible Stage Switcher + Owner Delete */}
                        <div className="mt-2.5 flex items-center gap-1.5 border-t border-border pt-2">
                          <select
                            aria-label={`Move ${deal.title} stage`}
                            value={deal.stageId}
                            disabled={isPending}
                            onChange={(e) =>
                              requestMove(deal.id, e.target.value)
                            }
                            className="flex-1 rounded border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground"
                          >
                            {stages.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>

                          {isOwner && (
                            <button
                              type="button"
                              title="Delete Deal"
                              onClick={() => {
                                startTransition(async () => {
                                  const res = await deleteDealAction(deal.id);
                                  if (res.success) {
                                    setDeals((prev) =>
                                      prev.filter((d) => d.id !== deal.id)
                                    );
                                  }
                                  setFeedback(res);
                                });
                              }}
                              className="rounded border border-border p-1 text-muted-foreground hover:bg-danger-soft hover:text-danger"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TAB 2: REAL ESTATE PROPERTY CATALOG */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {canManageCatalog && (
            <section className="rounded-card border border-border bg-card p-5 shadow-sm">
              <h2 className="mb-3 text-base font-bold text-foreground">
                Add Property / Unit
              </h2>
              {createProductState.error && (
                <div className="mb-3 rounded bg-danger-soft px-3 py-2 text-xs text-danger">
                  {createProductState.error}
                </div>
              )}
              {createProductState.success && (
                <div className="mb-3 rounded bg-success-soft px-3 py-2 text-xs text-success">
                  {createProductState.success}
                </div>
              )}
              <form action={createProductFormAction} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Project Name *
                  </label>
                  <input
                    name="projectName"
                    required
                    placeholder="Skyline Residency"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Unit Type *
                  </label>
                  <input
                    name="unitType"
                    required
                    placeholder="2 BHK Apartment"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Location
                  </label>
                  <input
                    name="location"
                    placeholder="Baner, Pune"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Price (INR) *
                  </label>
                  <input
                    name="priceInr"
                    type="number"
                    required
                    min={1}
                    placeholder="6000000"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={createProductPending}
                  className="w-full rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {createProductPending ? "Adding..." : "Add to Catalog"}
                </button>
              </form>
            </section>
          )}

          <section
            className={`rounded-card border border-border bg-card p-5 shadow-sm ${
              canManageCatalog ? "lg:col-span-2" : "lg:col-span-3"
            }`}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-foreground">
                Real Estate Inventory ({products.length})
              </h2>
              {canManageCatalog && products.length === 0 && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleSeedProducts}
                  className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary-soft"
                >
                  Seed 3 Sample Units
                </button>
              )}
            </div>

            {products.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No property units added yet. Add a project unit or click Seed 3
                Sample Units.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-background text-xs font-semibold text-muted-foreground">
                      <th className="px-4 py-2.5">Project</th>
                      <th className="px-4 py-2.5">Unit Type</th>
                      <th className="px-4 py-2.5">Location</th>
                      <th className="px-4 py-2.5">Price</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-semibold text-foreground">
                          {p.projectName}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {p.unitType}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {p.location || "—"}
                        </td>
                        <td className="px-4 py-3 font-bold text-foreground">
                          {formatINR(p.priceInr)}
                        </td>
                        <td className="px-4 py-3">
                          {canManageCatalog ? (
                            <select
                              value={p.status}
                              disabled={isPending}
                              onChange={(e) => {
                                const next = e.target
                                  .value as ProductItem["status"];
                                startTransition(async () => {
                                  const res = await updateProductStatusAction(
                                    p.id,
                                    next
                                  );
                                  setFeedback(res);
                                });
                              }}
                              className="rounded border border-border bg-background px-2 py-1 text-xs capitalize"
                            >
                              <option value="available">Available</option>
                              <option value="reserved">Reserved</option>
                              <option value="sold">Sold</option>
                              <option value="archived">Archived</option>
                            </select>
                          ) : (
                            <span className="capitalize">{p.status}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* NEW DEAL MODAL */}
      {showNewDealModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <div className="w-full max-w-lg rounded-card border border-border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">
                Create Sales Deal
              </h2>
              <button
                type="button"
                onClick={() => setShowNewDealModal(false)}
                className="rounded p-1 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {contacts.length === 0 ? (
              <div className="space-y-3 text-xs text-muted-foreground">
                <p>
                  Every deal belongs to a 360° Customer. Convert a Lead first to
                  create a customer before adding a deal.
                </p>
                <Link
                  href="/leads"
                  className="inline-block rounded-lg bg-primary px-4 py-2 font-semibold text-white"
                >
                  Go to Leads
                </Link>
              </div>
            ) : (
              <form action={createDealFormAction} className="space-y-3">
                {createDealState.error && (
                  <div className="rounded bg-danger-soft px-3 py-2 text-xs text-danger">
                    {createDealState.error}
                  </div>
                )}
                {createDealState.success && (
                  <div className="rounded bg-success-soft px-3 py-2 text-xs text-success">
                    {createDealState.success}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Deal Title *
                  </label>
                  <input
                    name="title"
                    required
                    placeholder="Apartment A — Skyline Residency"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Customer *
                    </label>
                    <select
                      name="contactId"
                      required
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                    >
                      {contacts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.customerCode ? `(${c.customerCode})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Property Unit (Optional)
                    </label>
                    <select
                      name="productId"
                      value={selectedProductForDeal}
                      onChange={(e) => {
                        const pid = e.target.value;
                        setSelectedProductForDeal(pid);
                        const match = products.find((p) => p.id === pid);
                        if (match) setDealValueInput(String(match.priceInr));
                      }}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                    >
                      <option value="">Custom / Unlinked</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.projectName} · {p.unitType} ({formatINR(p.priceInr)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Expected Value (INR) *
                    </label>
                    <input
                      name="expectedValueInr"
                      type="number"
                      required
                      min={0}
                      value={dealValueInput}
                      onChange={(e) => setDealValueInput(e.target.value)}
                      placeholder="6000000"
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Initial Stage *
                    </label>
                    <select
                      name="stageId"
                      defaultValue={stages[0]?.id}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                    >
                      {stages
                        .filter((s) => !s.isLost)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Expected Close Date
                    </label>
                    <input
                      name="expectedCloseDate"
                      type="date"
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Salesperson
                    </label>
                    <select
                      name="assignedTo"
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                    >
                      {assignees.map((a) => (
                        <option key={a.userId} value={a.userId}>
                          {a.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewDealModal(false)}
                    className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={createDealPending}
                    className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                  >
                    {createDealPending ? "Creating..." : "Create Deal"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MANDATORY LOSS REASON MODAL */}
      {pendingLossMove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <div className="w-full max-w-md rounded-card border border-border bg-card p-6 shadow-lg">
            <h2 className="text-base font-bold text-foreground">
              Loss Reason Required
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Moving <strong>{pendingLossMove.deal.title}</strong> to{" "}
              <strong>{pendingLossMove.targetStage.name}</strong> requires
              recording why the deal was lost.
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {LOSS_REASON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setLossReasonInput(preset)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    lossReasonInput === preset
                      ? "bg-danger text-white"
                      : "bg-secondary text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <form onSubmit={handleConfirmLoss} className="mt-4 space-y-3">
              <textarea
                rows={3}
                required
                minLength={3}
                value={lossReasonInput}
                onChange={(e) => setLossReasonInput(e.target.value)}
                placeholder="Enter specific loss reason..."
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingLossMove(null)}
                  className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-danger px-4 py-2 text-xs font-semibold text-white"
                >
                  Confirm Lost Deal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

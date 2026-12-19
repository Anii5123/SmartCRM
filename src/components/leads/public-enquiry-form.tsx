"use client";

import React, { useState } from "react";
import { CheckCircle2 } from "lucide-react";

export function PublicEnquiryForm({
  orgSlug,
  orgName,
}: {
  orgSlug: string;
  orgName: string;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [requirement, setRequirement] = useState("");
  const [preferredLocation, setPreferredLocation] = useState("");
  const [budgetInr, setBudgetInr] = useState("");
  const [consentGiven, setConsentGiven] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/api/enquiries/${orgSlug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          email,
          requirement,
          preferredLocation,
          budgetInr: budgetInr ? Number(budgetInr) : undefined,
          consentGiven,
        }),
      });
      const json = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to submit enquiry.");
      } else {
        setSuccessMsg(
          json.message ?? "Thank you! Our team will contact you shortly."
        );
        setName("");
        setPhone("");
        setEmail("");
        setRequirement("");
        setPreferredLocation("");
        setBudgetInr("");
        setConsentGiven(false);
      }
    } catch {
      setError("Network error while submitting enquiry.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-lg rounded-card border border-border bg-card p-6 shadow-sm sm:p-8">
      <div className="mb-5">
        <span className="inline-block rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
          {orgName}
        </span>
        <h1 className="mt-2 text-2xl font-bold text-foreground">
          Property Enquiry Form
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Share your requirements and our advisor will reach out promptly.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
          {error}
        </div>
      )}

      {successMsg ? (
        <div className="rounded-lg border border-success/30 bg-success-soft p-4 text-xs text-success">
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="h-4 w-4" />
            Enquiry Recorded
          </div>
          <p className="mt-1">{successMsg}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Full Name *
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Rahul Sharma"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                Phone Number *
              </label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rahul@example.com"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                Requirement
              </label>
              <input
                value={requirement}
                onChange={(e) => setRequirement(e.target.value)}
                placeholder="2 BHK Apartment"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                Budget (INR)
              </label>
              <input
                type="number"
                min={0}
                value={budgetInr}
                onChange={(e) => setBudgetInr(e.target.value)}
                placeholder="6000000"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              Preferred Location
            </label>
            <input
              value={preferredLocation}
              onChange={(e) => setPreferredLocation(e.target.value)}
              placeholder="Pune"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-start gap-2 rounded-lg border border-border bg-background p-3 text-xs text-muted-foreground">
            <input
              type="checkbox"
              required
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <strong>DPDP Privacy Notice &amp; Consent:</strong> I consent to{" "}
              <strong>{orgName}</strong> collecting and processing my contact
              details to respond to this property enquiry. Read our{" "}
              <a
                href="/privacy"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-primary underline"
              >
                Privacy Policy
              </a>
              .
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit Enquiry"}
          </button>
        </form>
      )}
    </div>
  );
}

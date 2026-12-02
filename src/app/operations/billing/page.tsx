"use client";

import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SAAS_PLANS, PlanTier, calculateSubscriptionCost } from "@/lib/stripe/plans";
import {
  CreditCard, CheckCircle2, Minus, Plus, DownloadCloud
} from "lucide-react";
import { toast } from "sonner";

export default function OperationsBillingPage() {
  const [currentTier, setCurrentTier] = useState<PlanTier>("professional");
  const [seatCount, setSeatCount] = useState<number>(8);
  const [activeClinicians] = useState<number>(6);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("annual");
  const [stateCode, setStateCode] = useState<string>("27");
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const plan = SAAS_PLANS[currentTier];
  const monthlyCost = calculateSubscriptionCost(currentTier, seatCount, billingCycle);
  const inrEstimate = monthlyCost * 84;
  const gstInr = Math.round(inrEstimate * 0.18);

  const handleRazorpayCheckout = async (targetTier: PlanTier) => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/razorpay/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier: targetTier,
          seats: seatCount,
          billingCycle,
          customerStateCode: stateCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Razorpay checkout failed");

      const totalGst = data.gstBreakdown?.totalAmount || (inrEstimate + gstInr);
      toast.success(
        `Razorpay Subscription ${data.subscription?.subscriptionId} ready (₹${totalGst.toLocaleString("en-IN")} incl. 18% GST SAC 998313)`
      );
      setCurrentTier(targetTier);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Razorpay error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckout = async (targetTier: PlanTier) => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier: targetTier,
          seats: seatCount,
          billingCycle,
          orgId: "org_praxis_demo",
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Checkout failed");

      if (data.url) {
        window.location.assign(data.url);
      } else {
        toast.success(`Plan updated to ${SAAS_PLANS[targetTier].name} in sandbox mode`);
        setCurrentTier(targetTier);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error initiating checkout";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleManagePortal = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/stripe/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          returnUrl: window.location.href,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Portal access failed");

      if (data.url) {
        window.location.href = data.url;
      } else {
        toast.info(data.message || "Customer portal redirect simulated in sandbox mode");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error accessing billing portal";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadStatement = () => {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Praxis AI GST Statement</title><style>body{font-family:system-ui,sans-serif;padding:36px;color:#1F1B16;max-width:640px;margin:0 auto;}h1{font-size:18px;}table{width:100%;border-collapse:collapse;margin-top:20px;}th,td{padding:10px;border-bottom:1px solid #e5e7eb;text-align:left;font-size:13px;}</style></head><body><h1>Praxis AI · Clinic Billing Statement</h1><p style="font-size:13px;color:#5E554A;">Tier: ${plan.name} · Billing Cycle: ${billingCycle} · State Code: ${stateCode}</p><table><tr><th>Item</th><th>Value</th></tr><tr><td>Active Seats</td><td>${seatCount} clinician seats</td></tr><tr><td>USD Subtotal</td><td>$${monthlyCost.toLocaleString()}</td></tr><tr><td>Estimated INR Base</td><td>₹${inrEstimate.toLocaleString("en-IN")}</td></tr><tr><td>GST @ 18% (SAC 998313)</td><td>₹${gstInr.toLocaleString("en-IN")}</td></tr><tr><td><strong>Total INR incl. GST</strong></td><td><strong>₹${(inrEstimate + gstInr).toLocaleString("en-IN")}</strong></td></tr></table></body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `praxis-gst-statement-${Date.now()}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success("Downloaded GST tax breakdown statement.");
  };

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto font-sans">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-6 border-border">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-[24px] font-medium tracking-[-0.02em] text-foreground">
              Clinic subscription &amp; GST billing
            </h1>
            <Badge variant="outline" className="bg-[#16A34A]/10 text-[#15803D] dark:text-[#4ADE80] border-[#16A34A]/30 text-xs py-0.5">
              Active subscription
            </Badge>
          </div>
          <p className="text-[13px] text-muted-foreground mt-1">
            Manage clinician seats, Razorpay UPI / e-NACH mandates, and 18% GST invoicing (SAC 998313).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            onClick={handleDownloadStatement}
            className="h-9 text-xs border-border bg-card hover:bg-secondary text-foreground gap-1.5"
          >
            <DownloadCloud className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>GST Statement</span>
          </Button>
          <Button
            variant="outline"
            onClick={handleManagePortal}
            disabled={isLoading}
            className="h-9 text-xs border-border bg-card hover:bg-secondary text-foreground gap-1.5"
          >
            <CreditCard className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Payment methods</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-6 bg-card border border-border rounded-xl space-y-2">
          <p className="text-[11px] uppercase font-mono text-muted-foreground tracking-wider">Current plan</p>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[18px] font-medium text-foreground truncate">{plan.name}</h2>
            <span className="text-[15px] font-medium text-primary font-mono tabular-nums shrink-0">${monthlyCost}/mo</span>
          </div>
          <p className="text-[12px] text-muted-foreground leading-relaxed">{plan.tagline}</p>
        </Card>

        <Card className="p-6 bg-card border border-border rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase font-mono text-muted-foreground tracking-wider">Clinician seats</p>
            <span className="text-[12px] font-medium text-[#15803D] dark:text-[#4ADE80] tabular-nums">
              {Math.max(0, seatCount - activeClinicians)} available
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[18px] font-medium text-foreground tabular-nums">
              {activeClinicians} / {seatCount} active
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSeatCount((s) => Math.max(activeClinicians, s - 1))}
                aria-label="Decrease seat count"
                className="h-7 w-7 rounded-md border border-border bg-background hover:bg-secondary flex items-center justify-center text-foreground"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSeatCount((s) => Math.min(plan.maxSeats, s + 1))}
                aria-label="Increase seat count"
                className="h-7 w-7 rounded-md border border-border bg-background hover:bg-secondary flex items-center justify-center text-foreground"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <p className="text-[12px] text-muted-foreground">Seats provisioned for org_praxis_demo.</p>
        </Card>

        <Card className="p-6 bg-card border border-border rounded-xl space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase font-mono text-muted-foreground tracking-wider">GST &amp; residency</p>
            <select
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
              aria-label="Clinic GST State Code"
              className="h-7 rounded-md border border-border bg-background px-2 text-[11px] font-mono text-foreground"
            >
              <option value="27">MH (27) · CGST+SGST</option>
              <option value="07">DL (07) · IGST</option>
              <option value="29">KA (29) · IGST</option>
              <option value="33">TN (33) · IGST</option>
            </select>
          </div>
          <div className="flex items-baseline justify-between">
            <h2 className="text-[18px] font-medium text-[#15803D] dark:text-[#4ADE80] tabular-nums">
              ₹{(inrEstimate + gstInr).toLocaleString("en-IN")}
            </h2>
            <span className="text-[11px] text-muted-foreground font-mono">incl. 18% GST</span>
          </div>
          <p className="text-[12px] text-muted-foreground">SAC 998313 IT Software Services · Auto-renews</p>
        </Card>
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h3 className="text-[18px] font-medium text-foreground">Available practice tiers</h3>
          <div className="inline-flex items-center bg-secondary p-1 rounded-lg text-xs font-medium border border-border">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`px-3 py-1 rounded-md transition-colors ${billingCycle === "monthly" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"}`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("annual")}
              className={`px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 ${billingCycle === "annual" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"}`}
            >
              <span>Annual</span>
              <span className="text-[10px] font-mono text-primary">Save 20%</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(["starter", "professional", "enterprise"] as PlanTier[]).map((tierKey) => {
            const p = SAAS_PLANS[tierKey];
            const isCurrent = currentTier === tierKey;
            const unitPrice = billingCycle === "annual" ? p.pricePerSeatAnnual : p.pricePerSeatMonthly;
            return (
              <Card
                key={tierKey}
                className={`p-6 bg-card rounded-xl border flex flex-col justify-between transition-colors ${
                  isCurrent ? "border-primary ring-1 ring-primary/30" : "border-border"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-medium text-foreground text-[16px]">{p.name}</h4>
                    {isCurrent && (
                      <Badge className="bg-primary text-primary-foreground text-[11px] font-medium">Current</Badge>
                    )}
                  </div>
                  <p className="text-[12px] text-muted-foreground min-h-[36px] leading-relaxed">{p.tagline}</p>
                  <div className="text-[26px] font-medium text-foreground font-mono tabular-nums">
                    ${unitPrice}
                    <span className="text-[12px] font-normal font-sans text-muted-foreground"> / seat / month</span>
                  </div>
                  <ul className="space-y-2 text-[12px] text-muted-foreground pt-3 border-t border-border">
                    {p.features.slice(0, 5).map((f, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" strokeWidth={1.5} />
                        <span className="text-foreground">{f.name}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6 space-y-2">
                  <Button
                    className="w-full h-9 text-xs font-medium bg-primary hover:bg-primary/90 text-primary-foreground"
                    disabled={isCurrent || isLoading}
                    onClick={() => handleRazorpayCheckout(tierKey)}
                  >
                    {isCurrent ? "Active plan" : "Subscribe via Razorpay UPI / e-NACH"}
                  </Button>
                  <Button
                    className="w-full h-9 text-xs font-medium border-border bg-background hover:bg-secondary text-foreground"
                    variant="outline"
                    disabled={isCurrent || isLoading}
                    onClick={() => handleCheckout(tierKey)}
                  >
                    {isCurrent ? "Active plan" : "International card checkout (Stripe USD)"}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

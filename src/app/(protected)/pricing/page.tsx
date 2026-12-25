import { BookOpen, ShieldCheck, Sparkles } from "lucide-react";
import { ActionLink, PageHeading, Panel, Pill } from "@/components/studio/ui";
export default function PricingPage() {
  return (
    <>
      <PageHeading
        eyebrow="プラン · MEMBERSHIP"
        title="Make learning your own."
        description="Explore the planned membership experience. Prices, entitlements and checkout become available only after provider verification."
      />
      <div className="mf-two-col">
        <Panel className="mf-stack">
          <div className="mf-metric-icon">
            <BookOpen size={23} />
          </div>
          <Pill tone="green">Practice notebook</Pill>
          <h2 className="text-2xl font-bold">Start with the basics.</h2>
          <p className="text-sm text-[var(--muted)]">
            Use the original starter practice questions and the local writing
            pad without a payment flow.
          </p>
          <ActionLink href="/learn">Open learning shelf</ActionLink>
        </Panel>
        <Panel className="mf-stack">
          <div className="mf-metric-icon">
            <Sparkles size={23} />
          </div>
          <Pill tone="neutral">Membership planned</Pill>
          <h2 className="text-2xl font-bold">Premium learning</h2>
          <p className="text-sm text-[var(--muted)]">
            Advanced lessons, more AI tutor access and expanded practice are
            planned. No price or benefit is confirmed until the billing service
            is connected.
          </p>
          <div className="mf-notice neutral" role="status">
            <ShieldCheck size={16} className="inline mr-2" />
            Checkout is not enabled. No payments will be accepted from this
            screen.
          </div>
        </Panel>
      </div>
    </>
  );
}

import type { Metadata } from "next";
import { CATEGORIES } from "../../../../mnml.config";
import { SubmitForm } from "@/components/submit-form";

export const metadata: Metadata = { title: "Submit a product" };

export default function SubmitPage() {
  return (
    <div className="mx-auto max-w-xl pt-3 md:pt-6">
      <h1 className="text-[clamp(32px,5vw,48px)] leading-[1.05] font-semibold tracking-[-0.04em]">Submit a product</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        Built in Kenya, live, and usable today? Send it in. Every listing is checked by a person before it goes up, usually
        within a few days.
      </p>
      <SubmitForm categories={CATEGORIES} />
    </div>
  );
}

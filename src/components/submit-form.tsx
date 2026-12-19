"use client";

import { useActionState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { submitProduct, type SubmitState } from "@/app/actions";
import { cn } from "@/lib/utils";

export function SubmitForm({ categories }: { categories: readonly string[] }) {
  const [state, action, pending] = useActionState<SubmitState, FormData>(submitProduct, null);

  if (state?.ok) {
    return (
      <div className="mt-10 rounded-2xl border bg-card p-8 text-center">
        <HugeiconsIcon icon={CheckmarkCircle02Icon} size={32} className="mx-auto text-brand" />
        <p className="mt-3 text-lg font-semibold">Thanks, {state.name} is in the queue.</p>
        <p className="mt-1 text-sm text-muted-foreground">We&apos;ll review it and publish it if it fits.</p>
        <Link href="/" className="mt-5 inline-block text-sm underline underline-offset-2">
          Back to the catalog
        </Link>
      </div>
    );
  }

  const errors = state && !state.ok ? state.errors : {};
  const values = state && !state.ok ? state.values : {};

  return (
    <form action={action} className="mt-10 space-y-5" noValidate>
      <Field defaultValue={values.name} name="name" label="Product name" error={errors.name} required placeholder="Duka Ledger" />
      <Field defaultValue={values.website} name="website" label="Website" type="url" error={errors.website} required placeholder="https://" />
      <Field
        defaultValue={values.tagline}
        name="tagline"
        label="Tagline"
        error={errors.tagline}
        required
        maxLength={90}
        placeholder="Bookkeeping for dukas, right inside WhatsApp"
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Category</span>
          <select
            name="category"
            required
            defaultValue={values.category ?? ""}
            key={values.category}
            className={cn(inputCls, "appearance-none", errors.category && "border-vote")}
          >
            <option value="" disabled>
              Choose one
            </option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {errors.category && <span className="mt-1 block text-[13px] text-vote">{errors.category}</span>}
        </label>
        <Field defaultValue={values.city} name="city" label="City" placeholder="Nairobi" />
      </div>
      <div>
        <Field
          defaultValue={values.screenshots}
          name="screenshots"
          label="Screenshots link"
          hint="Optional"
          type="url"
          error={errors.screenshots}
          placeholder="https://drive.google.com/…"
        />
        {!errors.screenshots && (
          <p className="mt-1.5 text-[13px] text-faint">
            Share a Google Drive, Mega or Dropbox folder with 3–8 screenshots. Set it to &ldquo;anyone with the link can view&rdquo;.
          </p>
        )}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field defaultValue={values.maker} name="maker" label="Your name" hint="Optional" />
        <Field defaultValue={values.contact} name="contact" label="Email or X handle" hint="Optional, never shown" />
      </div>
      {/* Honeypot: hidden from people, irresistible to bots. */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      {errors.form && <p className="text-sm text-vote">{errors.form}</p>}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-foreground font-medium text-background transition-opacity hover:opacity-85 disabled:opacity-50"
      >
        {pending ? "Sending…" : "Submit for review"}
      </button>
    </form>
  );
}

const inputCls =
  "h-10 w-full rounded-[10px] border border-input bg-card px-3 text-[15px] outline-none placeholder:text-faint focus-visible:ring-2 focus-visible:ring-ring/40";

function Field({
  name,
  label,
  error,
  hint,
  ...rest
}: { name: string; label: string; error?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 flex justify-between text-sm font-medium">
        {label}
        {hint && <span className="font-normal text-faint">{hint}</span>}
      </span>
      <input name={name} {...rest} className={cn(inputCls, error && "border-vote")} aria-invalid={Boolean(error)} />
      {error && <span className="mt-1 block text-[13px] text-vote">{error}</span>}
    </label>
  );
}

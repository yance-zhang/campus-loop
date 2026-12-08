"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { signIn, signUp } from "@/lib/auth/services";

type AuthFormProps = { mode: "login" | "signup" };

const baseSchema = z.object({
  displayName: z.string().max(80, "Name must be 80 characters or fewer.").optional(),
  contactInfo: z.string().max(320, "Contact information must be 320 characters or fewer.").optional(),
  email: z.string().trim().email("Enter a valid email address.").max(320, "Email must be 320 characters or fewer."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

const signupSchema = baseSchema.superRefine((values, context) => {
  if (!values.displayName?.trim()) {
    context.addIssue({ code: "custom", path: ["displayName"], message: "Name is required." });
  }
});

type AuthValues = z.infer<typeof baseSchema>;

const inputClass = "h-10 w-full rounded-md border border-slate-200 px-3 text-sm outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-100";
const invalidInputClass = "border-rose-300 focus:border-rose-400 focus:ring-rose-100";

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isSignUp = mode === "signup";
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<AuthValues>({
    resolver: zodResolver(isSignUp ? signupSchema : baseSchema),
    defaultValues: { displayName: "", contactInfo: "", email: "", password: "" },
    mode: "onBlur",
  });

  async function submit(values: AuthValues) {
    setMessage("");
    setError("");

    try {
      if (isSignUp) {
        const { data, error: authError } = await signUp({
          email: values.email,
          password: values.password,
          displayName: values.displayName ?? "",
          contactInfo: values.contactInfo ?? "",
        });
        if (authError) throw authError;
        if (!data.session) {
          setMessage("Check your email to confirm your account.");
          return;
        }
      } else {
        const { error: authError } = await signIn({ email: values.email, password: values.password });
        if (authError) throw authError;
      }

      const nextPath = new URLSearchParams(window.location.search).get("next");
      const destination =
        nextPath?.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : "/";
      router.replace(destination);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Authentication failed.");
    }
  }

  return (
    <section className="w-full max-w-md rounded-md border border-sky-100 bg-white p-6 shadow-[0_8px_28px_rgba(15,75,120,0.05)] sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{isSignUp ? "Create an account" : "Sign in"}</h1>
      <form className="mt-6 space-y-4" noValidate onSubmit={handleSubmit(submit)}>
        {isSignUp && <>
          <div>
            <label htmlFor="display-name" className="mb-1.5 block text-sm font-medium text-slate-700">Name</label>
            <input id="display-name" autoComplete="name" maxLength={80} aria-invalid={Boolean(errors.displayName)} aria-describedby={errors.displayName ? "display-name-error" : undefined} {...register("displayName")} className={`${inputClass} ${errors.displayName ? invalidInputClass : ""}`} />
            {errors.displayName && <p id="display-name-error" className="mt-1 text-xs text-rose-700">{errors.displayName.message}</p>}
          </div>
          <div>
            <label htmlFor="contact-info" className="mb-1.5 block text-sm font-medium text-slate-700">Contact information</label>
            <input id="contact-info" autoComplete="tel" maxLength={320} aria-invalid={Boolean(errors.contactInfo)} aria-describedby={errors.contactInfo ? "contact-info-error" : undefined} {...register("contactInfo")} className={`${inputClass} ${errors.contactInfo ? invalidInputClass : ""}`} />
            {errors.contactInfo && <p id="contact-info-error" className="mt-1 text-xs text-rose-700">{errors.contactInfo.message}</p>}
          </div>
        </>}
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
          <input id="email" type="email" autoComplete="email" maxLength={320} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} {...register("email")} className={`${inputClass} ${errors.email ? invalidInputClass : ""}`} />
          {errors.email && <p id="email-error" className="mt-1 text-xs text-rose-700">{errors.email.message}</p>}
        </div>
        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">Password</label>
          <input id="password" type="password" autoComplete={isSignUp ? "new-password" : "current-password"} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? "password-error" : undefined} {...register("password")} className={`${inputClass} ${errors.password ? invalidInputClass : ""}`} />
          {errors.password && <p id="password-error" className="mt-1 text-xs text-rose-700">{errors.password.message}</p>}
        </div>

        {error && <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        {message && <p role="status" className="rounded-md border border-sky-100 bg-sky-50 px-3 py-2 text-sm text-sky-800">{message}</p>}

        <button type="submit" disabled={isSubmitting} className="h-10 w-full rounded-md bg-sky-600 px-4 text-sm font-medium text-white transition hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-300 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60">
          {isSubmitting ? "Please wait..." : isSignUp ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-600">
        {isSignUp ? "Already have an account? " : "New to CampusLoop? "}
        <Link href={isSignUp ? "/login" : "/signup"} className="font-medium text-sky-700 hover:text-sky-900">{isSignUp ? "Sign in" : "Create an account"}</Link>
      </p>
    </section>
  );
}

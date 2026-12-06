/*
 * Name: Yance
 * Date: December 6, 2026
 * Program: CampusLoop browser authentication services
 *
 * Input: Email and password values from sign-up or sign-in forms, plus profile details on registration.
 * Processing: Supabase Auth creates accounts, validates credentials, and ends the current session.
 * Output: Supabase Auth result objects for the page to display errors or continue after success.
 * The database trigger creates the matching profile from the registration metadata.
 */

import { createClient } from "@/lib/supabase/client";

export async function signUp(input: {
  email: string;
  password: string;
  displayName: string;
  contactInfo?: string;
}) {
  const supabase = createClient();
  return supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: {
        display_name: input.displayName.trim(),
        contact_info: input.contactInfo?.trim() ?? "",
      },
    },
  });
}

export async function signIn(input: { email: string; password: string }) {
  const supabase = createClient();
  return supabase.auth.signInWithPassword({
    email: input.email.trim(),
    password: input.password,
  });
}

export async function signOut() {
  const supabase = createClient();
  return supabase.auth.signOut();
}

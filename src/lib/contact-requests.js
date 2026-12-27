import { supabase } from "@/lib/supabase";

/**
 * Saves a message to the `contacts` table. Each new row is posted to the store's Telegram
 * contact thread (admin repo: supabase/functions/telegram-notification).
 * Used by the contact form, the footer newsletter sign-up and "Notify me" on sold-out scents.
 * @param {{ name: string, email: string, subject?: string, message: string }} request
 */
export async function sendContactRequest({ name, email, subject, message }) {
  const { error } = await supabase.from("contacts").insert([{ name, email, subject, message }]);
  if (error) throw error;
}

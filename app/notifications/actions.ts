"use server";

import { revalidatePath } from "next/cache";
import { requireStudent, uuid } from "@/lib/events";

export async function markNotificationRead(formData: FormData) {
  const id = String(formData.get("id") ?? "");

  if (!uuid.test(id)) {
    throw new Error("Invalid notification ID.");
  }

  const { supabase, user } = await requireStudent("/notifications");

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id)
    .is("read_at", null);

  if (error) {
    console.error("Mark notification read error:", error);
    throw new Error("Unable to update notification.");
  }

  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}

export async function markAllNotificationsRead() {
  const { supabase, user } = await requireStudent("/notifications");

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);

  if (error) {
    console.error("Mark all notifications read error:", error);
    throw new Error("Unable to update notifications.");
  }

  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}
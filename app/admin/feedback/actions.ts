
"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff, uuid } from "@/lib/events";
import { createAdminClient } from "@/lib/supabase/admin";

export async function updateFeedbackVisibility(formData: FormData) {
  const { role, user } = await requireStaff();

  if (role !== "admin") {
    redirect("/organizer");
  }

  const feedbackId = String(formData.get("feedbackId") ?? "").trim();
  const newStatus = String(formData.get("status") ?? "");

  if (
    !uuid.test(feedbackId) ||
    !["visible", "hidden"].includes(newStatus)
  ) {
    redirect("/admin/feedback?error=invalid");
  }

  const admin = createAdminClient();

  // Fetch existing review before changing its visibility.
  const { data: existing, error: fetchError } = await admin
    .from("event_feedback")
    .select("id,event_id,rating,status")
    .eq("id", feedbackId)
    .maybeSingle();

  if (fetchError || !existing) {
    console.error("Feedback lookup failed:", fetchError);
    redirect("/admin/feedback?error=failed");
  }

  // Avoid duplicate updates and unnecessary audit entries.
  if (existing.status === newStatus) {
    redirect("/admin/feedback?updated=1");
  }

  const { data: updated, error: updateError } = await admin
    .from("event_feedback")
    .update({
      status: newStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", feedbackId)
    .eq("status", existing.status)
    .select("id,event_id,rating,status")
    .maybeSingle();

  if (updateError || !updated) {
    console.error("Feedback moderation failed:", updateError);
    redirect("/admin/feedback?error=failed");
  }

  const action =
    newStatus === "hidden"
      ? "event_feedback_hidden"
      : "event_feedback_restored";

  const { error: auditError } = await admin
    .from("audit_logs")
    .insert({
      actor_id: user.id,
      actor_email: user.email ?? null,
      action,
      target_type: "event_feedback",
      target_id: updated.id,
      details: {
        event_id: updated.event_id,
        rating: updated.rating,
        previous_status: existing.status,
        new_status: updated.status,
      },
    });

  if (auditError) {
    console.error("Feedback moderation audit error:", auditError);
  }

  // Refresh all pages that display public or personal feedback.
  revalidatePath("/admin/feedback");
  revalidatePath("/dashboard");
  revalidatePath("/my-feedback");
  revalidatePath("/register");

  redirect("/admin/feedback?updated=1");
}

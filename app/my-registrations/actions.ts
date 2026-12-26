
"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStudent, uuid } from "@/lib/events";
import { createAdminClient } from "@/lib/supabase/admin";

export async function cancelRegistration(registrationId: string) {
  const { supabase, user } = await requireStudent("/my-registrations");

  if (!uuid.test(registrationId)) {
    redirect("/my-registrations?error=invalid");
  }

  const { data: registration, error: lookupError } = await supabase
    .from("registrations")
    .select("id,event_id,team_name,status,events(title)")
    .eq("id", registrationId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (lookupError || !registration) {
    redirect("/my-registrations?error=notfound");
  }

  if (registration.status !== "active") {
    redirect("/my-registrations?error=inactive");
  }

  const { error } = await supabase.rpc("cancel_event_registration", {
    p_registration: registrationId,
  });

  if (error) {
    const message = error.message.toUpperCase();

    if (
      message.includes("CANCELLATION_CLOSED") ||
      message.includes("EVENT_STARTED")
    ) {
      redirect("/my-registrations?error=started");
    }

    if (message.includes("ALREADY_CHECKED_IN")) {
      redirect("/my-registrations?error=checkedin");
    }

    if (
      message.includes("REGISTRATION_NOT_FOUND") ||
      message.includes("NOT_FOUND")
    ) {
      redirect("/my-registrations?error=notfound");
    }

    if (
      message.includes("REGISTRATION_NOT_ACTIVE") ||
      message.includes("NOT_ACTIVE")
    ) {
      redirect("/my-registrations?error=inactive");
    }

    if (message.includes("AUTH_REQUIRED")) {
      redirect("/login");
    }

    console.error("Cancellation error:", error);
    redirect("/my-registrations?error=failed");
  }

  const admin = createAdminClient();
  const event = registration.events as unknown as {
    title: string;
  } | null;

  const { error: notificationError } = await admin
    .from("notifications")
    .insert({
      user_id: user.id,
      title: "Registration cancelled",
      message: `Your registration for ${
        event?.title ?? "the event"
      } has been cancelled.`,
      type: "info",
      link: "/my-registrations",
    });

  if (notificationError) {
    console.error(
      "Cancellation notification error:",
      notificationError
    );
  }

  revalidatePath("/my-registrations");
  revalidatePath("/admin");
  revalidatePath("/admin/registrations");
  revalidatePath("/admin/waitlist");
  revalidatePath("/notifications");

  redirect("/my-registrations?cancelled=1");
}

export async function withdrawFromWaitlist(waitlistId: string) {
  const { user } = await requireStudent("/my-registrations");

  if (!uuid.test(waitlistId)) {
    redirect("/my-registrations?waitlistError=invalid");
  }

  const admin = createAdminClient();

  const { data: entry, error: lookupError } = await admin
    .from("event_waitlist")
    .select("id,event_id,team_name,status,events(title)")
    .eq("id", waitlistId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (lookupError || !entry) {
    redirect("/my-registrations?waitlistError=notfound");
  }

  if (entry.status !== "waiting") {
    redirect("/my-registrations?waitlistError=inactive");
  }

  const { data: updated, error: updateError } = await admin
    .from("event_waitlist")
    .update({
      status: "cancelled",
      processed_at: new Date().toISOString(),
    })
    .eq("id", waitlistId)
    .eq("user_id", user.id)
    .eq("status", "waiting")
    .select("id")
    .maybeSingle();

  if (updateError || !updated) {
    console.error("Waitlist withdrawal error:", updateError);
    redirect("/my-registrations?waitlistError=failed");
  }

  const event = entry.events as unknown as {
    title: string;
  } | null;

  const eventTitle = event?.title ?? "the event";

  const { error: notificationError } = await admin
    .from("notifications")
    .insert({
      user_id: user.id,
      title: "Waitlist withdrawal successful",
      message: `You have withdrawn from the waitlist for ${eventTitle}.`,
      type: "info",
      link: "/my-registrations",
    });

  if (notificationError) {
    console.error(
      "Waitlist withdrawal notification error:",
      notificationError
    );
  }

  const { error: auditError } = await admin
    .from("audit_logs")
    .insert({
      actor_email: user.email ?? null,
      action: "waitlist_cancelled",
      target_type: "waitlist",
      target_id: entry.id,
      details: {
        event_id: entry.event_id,
        event_title: eventTitle,
        team_name: entry.team_name,
      },
    });

  if (auditError) {
    console.error("Waitlist withdrawal audit error:", auditError);
  }

  revalidatePath("/my-registrations");
  revalidatePath("/admin");
  revalidatePath("/admin/waitlist");
  revalidatePath("/notifications");

  redirect("/my-registrations?waitlistCancelled=1");
}

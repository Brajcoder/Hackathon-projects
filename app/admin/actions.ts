
"use server";

import { revalidatePath } from "next/cache";
import { requireStaff, uuid } from "@/lib/events";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyEventRegistrants } from "@/lib/notifications";

export type AdminActionResult = {
  success: boolean;
  message: string;
};

async function getAdminActor() {
  const { role, user } = await requireStaff();

  if (role !== "admin") return null;

  return user;
}

async function recordActivity(input: {
  eventId: string | null;
  actorId: string;
  actorEmail: string;
  action: string;
  details: Record<string, unknown>;
}) {
  try {
    const admin = createAdminClient();

    const { error } = await admin.from("audit_logs").insert({
      event_id: input.eventId,
      actor_id: input.actorId,
      actor_email: input.actorEmail,
      action: input.action,
      target_type: "event",
      target_id: input.eventId,
      details: input.details,
    });

    if (error) {
      console.error("Admin activity logging failed:", error);
    }
  } catch (error) {
    console.error("Admin activity logging failed:", error);
  }
}

export async function setEventPublished(
  eventId: string,
  published: boolean
): Promise<AdminActionResult> {
  const actor = await getAdminActor();

  if (!actor) {
    return {
      success: false,
      message: "You are not authorized to manage events.",
    };
  }

  if (!uuid.test(eventId)) {
    return {
      success: false,
      message: "Invalid event selected.",
    };
  }

  const admin = createAdminClient();

  const { data: event, error: readError } = await admin
    .from("events")
    .select("id,title,published")
    .eq("id", eventId)
    .maybeSingle();

  if (readError || !event) {
    return {
      success: false,
      message: "Could not find this event.",
    };
  }

  if (event.published === published) {
    return {
      success: true,
      message: published
        ? "Event is already published."
        : "Event is already unpublished.",
    };
  }

  const { error } = await admin
    .from("events")
    .update({
      published,
      status: published ? "published" : "draft",
    })
    .eq("id", eventId);

  if (error) {
    console.error("Event publish error:", error);

    return {
      success: false,
      message: "Could not update event status.",
    };
  }

  await recordActivity({
    eventId,
    actorId: actor.id,
    actorEmail: actor.email ?? "Unknown",
    action: published ? "event_published" : "event_unpublished",
    details: {
      event_title: event.title,
      previous_status: event.published ? "published" : "draft",
      new_status: published ? "published" : "draft",
    },
  });

  if (!published && event.published) {
    await notifyEventRegistrants({
      eventId,
      title: "Event availability changed",
      message: `${event.title} is no longer published on EventHub. Please contact the organizer for further information.`,
      type: "warning",
    });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/events");
  revalidatePath("/organizer");
  revalidatePath("/dashboard");
  revalidatePath("/register");
  revalidatePath("/notifications");

  return {
    success: true,
    message: published
      ? "Event published successfully."
      : "Event unpublished successfully.",
  };
}

export async function deleteEvent(
  eventId: string
): Promise<AdminActionResult> {
  const actor = await getAdminActor();

  if (!actor) {
    return {
      success: false,
      message: "You are not authorized to delete events.",
    };
  }

  if (!uuid.test(eventId)) {
    return {
      success: false,
      message: "Invalid event selected.",
    };
  }

  const admin = createAdminClient();

  const { data, error } = await admin.rpc(
    "admin_delete_empty_event",
    {
      p_event_id: eventId,
      p_actor_id: actor.id,
      p_actor_email: actor.email ?? "Unknown",
    }
  );

  if (error) {
    console.error("Event deletion error:", error);

    if (error.message.includes("EVENT_NOT_FOUND")) {
      return {
        success: false,
        message: "This event no longer exists.",
      };
    }

    return {
      success: false,
      message: "Could not safely delete this event. Please try again.",
    };
  }

  const result = data as {
    deleted?: boolean;
    event_title?: string;
    blockers?: Record<string, number>;
  } | null;

  if (!result?.deleted) {
    const blockers = Object.entries(result?.blockers ?? {})
      .filter(([, count]) => count > 0)
      .map(([name, count]) => `${name.replaceAll("_", " ")}: ${count}`);

    return {
      success: false,
      message: blockers.length
        ? `Deletion blocked. This event has linked records: ${blockers.join(", ")}. Unpublish it instead to preserve its history.`
        : "This event could not be deleted because linked records may exist.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/events");
  revalidatePath("/organizer");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: "Event deleted successfully. Its audit history has been preserved.",
  };
}

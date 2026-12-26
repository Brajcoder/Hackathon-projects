
import { redirect } from "next/navigation";
import { EventShell } from "@/app/components/EventShell";
import { requireStaff } from "@/lib/events";
import { createAdminClient } from "@/lib/supabase/admin";
import { ReportsDashboard } from "./ReportsDashboard";

export const dynamic = "force-dynamic";

type ReportMember = {
  id: string;
  name: string;
  email: string;
  department: string | null;
  year: string | null;
  is_leader: boolean;
  status: string;
  manual_absence: boolean;
  checked_in_at: string | null;
  created_at: string;
};

type ReportRegistration = {
  id: string;
  event_id: string;
  team_name: string;
  is_team: boolean;
  leader_name: string | null;
  leader_email: string | null;
  leader_phone: string | null;
  status: string;
  cancelled_at: string | null;
  created_at: string;
  events: {
    title: string;
  } | null;
  team_members: ReportMember[];
};

type ReportFeedback = {
  id: string;
  event_id: string;
  rating: number;
  review: string;
  status: string;
  show_name: boolean;
  display_name: string | null;
  created_at: string;
  events: {
    title: string;
  } | null;
};

type ReportEvent = {
  id: string;
  title: string;
  capacity: number;
  starts_at: string;
};

export default async function AdminReportsPage() {
  const { role } = await requireStaff();

  if (role !== "admin") {
    redirect("/organizer");
  }

  const admin = createAdminClient();

  const registrations: ReportRegistration[] = [];
  const feedback: ReportFeedback[] = [];

  const pageSize = 500;

  // Fetch all registrations with participant details.
  let registrationOffset = 0;

  while (true) {
    const { data, error } = await admin
      .from("registrations")
      .select(`
        id,
        event_id,
        team_name,
        is_team,
        leader_name,
        leader_email,
        leader_phone,
        status,
        cancelled_at,
        created_at,
        events(title),
        team_members(
          id,
          name,
          email,
          department,
          year,
          is_leader,
          status,
          manual_absence,
          checked_in_at,
          created_at
        )
      `)
      .order("created_at", { ascending: false })
      .range(
        registrationOffset,
        registrationOffset + pageSize - 1
      );

    if (error) {
      console.error("REPORT REGISTRATIONS ERROR:", error);
      throw new Error("Unable to load registration reports.");
    }

    const batch = (data ?? []) as unknown as ReportRegistration[];

    registrations.push(...batch);

    if (batch.length < pageSize) break;

    registrationOffset += pageSize;
  }

  // Fetch all feedback records.
  let feedbackOffset = 0;

  while (true) {
    const { data, error } = await admin
      .from("event_feedback")
      .select(`
        id,
        event_id,
        rating,
        review,
        status,
        show_name,
        display_name,
        created_at,
        events(title)
      `)
      .order("created_at", { ascending: false })
      .range(
        feedbackOffset,
        feedbackOffset + pageSize - 1
      );

    if (error) {
      console.error("REPORT FEEDBACK ERROR:", error);
      throw new Error("Unable to load feedback reports.");
    }

    const batch = (data ?? []) as unknown as ReportFeedback[];

    feedback.push(...batch);

    if (batch.length < pageSize) break;

    feedbackOffset += pageSize;
  }

  // Fetch event information for filters and summaries.
  const { data: eventData, error: eventError } = await admin
    .from("events")
    .select("id,title,capacity,starts_at")
    .order("starts_at", { ascending: false });

  if (eventError) {
    console.error("REPORT EVENTS ERROR:", eventError);
    throw new Error("Unable to load event information.");
  }

  const events = (eventData ?? []) as ReportEvent[];

  return (
    <EventShell staff={role}>
      <ReportsDashboard
        registrations={registrations}
        feedback={feedback}
        events={events}
      />
    </EventShell>
  );
}

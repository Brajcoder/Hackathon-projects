
import Link from "next/link";
import { Suspense } from "react";
import { EventShell } from "@/app/components/EventShell";
import { eventDate, requireStudent } from "@/lib/events";
import { Pass } from "@/app/my-registrations/Pass";
import {
  cancelRegistration,
  withdrawFromWaitlist,
} from "@/app/my-registrations/actions";
import { createAdminClient } from "@/lib/supabase/admin";

export default function MyRegistrations({
  searchParams,
}: PageProps<"/my-registrations">) {
  return (
    <Suspense
      fallback={
        <EventShell>
          <p>Loading registrations...</p>
        </EventShell>
      }
    >
      <Registrations searchParams={searchParams} />
    </Suspense>
  );
}

async function Registrations({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const selected = params.registration;
  const { supabase, user } = await requireStudent("/my-registrations");
  const admin = createAdminClient();

  const [
    { data, error },
    { data: waitlistEntries, error: waitlistError },
    { data: queueEntries, error: queueError },
  ] = await Promise.all([
    supabase
      .from("registrations")
      .select(
        "id,team_name,status,created_at,events(title,starts_at,venue),team_members(id,name,pass_token,checked_in_at,status)"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),

    admin
      .from("event_waitlist")
      .select(
        "id,event_id,team_name,members,status,created_at,processed_at,events(title,starts_at,venue)"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),

    admin
      .from("event_waitlist")
      .select("id,event_id,created_at")
      .eq("status", "waiting")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
  ]);

  const messages: Record<string, string> = {
    invalid: "Invalid registration.",
    notfound: "Registration not found.",
    inactive: "This registration is already cancelled.",
    started: "Registration cannot be cancelled after the event has started.",
    checkedin:
      "This registration cannot be cancelled because an attendee has checked in.",
    failed: "Cancellation failed. Please try again.",
  };

  const errorCode = typeof params.error === "string" ? params.error : "";

  const waitlistMessages: Record<string, string> = {
    invalid: "Invalid waitlist entry.",
    notfound: "Waitlist entry not found.",
    inactive: "This waitlist entry is no longer active.",
    failed: "Could not withdraw from the waitlist. Please try again.",
  };

  const waitlistErrorCode =
    typeof params.waitlistError === "string" ? params.waitlistError : "";

  const waitingQueue = queueEntries ?? [];

  return (
    <EventShell signedIn>
      <div className="eh-page-heading">
        <p className="eh-category">EVENTHUB / YOUR ACTIVITY</p>
        <h1>My registrations</h1>
        <p>View your event passes, track waitlists and manage registrations.</p>
      </div>

      {params.cancelled === "1" && (
        <p className="eh-notice" role="status">
          Your registration has been cancelled successfully.
        </p>
      )}

      {params.waitlisted === "1" && (
        <p className="eh-notice" role="status">
          You have successfully joined the waitlist.
        </p>
      )}

      {params.waitlistCancelled === "1" && (
        <p className="eh-notice" role="status">
          You have successfully withdrawn from the waitlist.
        </p>
      )}

      {messages[errorCode] && (
        <p className="eh-notice" role="alert">
          {messages[errorCode]}
        </p>
      )}

      {waitlistMessages[waitlistErrorCode] && (
        <p className="eh-notice" role="alert">
          {waitlistMessages[waitlistErrorCode]}
        </p>
      )}

      <section className="eh-section">
        <div className="eh-section-heading">
          <div>
            <p className="eh-category">QUEUE TRACKER</p>
            <h2>My waitlists</h2>
          </div>
        </div>

        {waitlistError || queueError ? (
          <p className="eh-notice" role="alert">
            Waitlist entries couldn&apos;t be loaded. Please refresh to try again.
          </p>
        ) : !waitlistEntries?.length ? (
          <section className="eh-panel">
            <h3>You haven&apos;t joined any waitlists</h3>
            <p>
              If an event is full, you can join its waitlist from the event
              registration page.
            </p>
          </section>
        ) : (
          <div className="eh-grid">
            {waitlistEntries.map((entry) => {
              const event = entry.events as unknown as {
                title: string;
                starts_at: string;
                venue: string;
              } | null;

              const members = Array.isArray(entry.members)
                ? (entry.members as Array<{
                    name?: string;
                    email?: string;
                  }>)
                : [];

              const waiting = entry.status === "waiting";
              const earlierEntries = waitingQueue.filter(
                (queued) =>
                  queued.event_id === entry.event_id &&
                  (queued.created_at < entry.created_at ||
                    (queued.created_at === entry.created_at &&
                      queued.id < entry.id))
              );

              const position = waiting ? earlierEntries.length + 1 : null;

              return (
                <section className="eh-panel" key={entry.id}>
                  <p className="eh-category">{entry.team_name}</p>
                  <h3>{event?.title ?? "Event waitlist"}</h3>

                  {event && (
                    <p>
                      {eventDate(event.starts_at)} · {event.venue}
                    </p>
                  )}

                  <p>
                    Status:{" "}
                    <strong>
                      {entry.status === "waiting"
                        ? "Waiting"
                        : entry.status === "promoted"
                          ? "Promoted"
                          : "Withdrawn"}
                    </strong>
                  </p>

                  {waiting && (
                    <div className="eh-notice" role="status">
                      <strong>Queue position: #{position}</strong>
                      <p>
                        {earlierEntries.length === 0
                          ? "You are currently first in this event's waitlist."
                          : `${earlierEntries.length} waitlist ${earlierEntries.length === 1 ? "entry is" : "entries are"} ahead of you.`}
                      </p>
                    </div>
                  )}

                  {entry.status === "promoted" && (
                    <p className="eh-notice" role="status">
                      Your waitlist entry has been promoted. Check your
                      registration passes below.
                    </p>
                  )}

                  {members.length > 0 && (
                    <div>
                      <p className="eh-muted">Attendees</p>
                      {members.map((member, index) => (
                        <p key={`${entry.id}-${index}`}>
                          {member.name ?? "Attendee"}
                          {member.email ? ` · ${member.email}` : ""}
                        </p>
                      ))}
                    </div>
                  )}

                  <p className="eh-muted">
                    Joined:{" "}
                    {new Date(entry.created_at).toLocaleString("en-IN")}
                  </p>

                  {waiting && (
                    <form
                      action={withdrawFromWaitlist.bind(null, entry.id)}
                    >
                      <button
                        className="eh-button eh-button-secondary"
                        type="submit"
                      >
                        Withdraw from waitlist
                      </button>
                    </form>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </section>

      <section className="eh-section">
        <div className="eh-section-heading">
          <div>
            <p className="eh-category">YOUR EVENT PASSES</p>
            <h2>Registrations</h2>
          </div>
          <Link className="eh-button eh-button-secondary" href="/dashboard">
            Explore events
          </Link>
        </div>

        {error ? (
          <p className="eh-notice" role="alert">
            Registrations couldn&apos;t load. Refresh to try again.
          </p>
        ) : !data?.length ? (
          <section className="eh-panel">
            <h3>No registrations yet</h3>
            <p>Explore events and register to get your passes.</p>
            <Link className="eh-button" href="/dashboard">
              Explore events
            </Link>
          </section>
        ) : (
          [...data]
            .sort(
              (a, b) =>
                Number(b.id === selected) - Number(a.id === selected)
            )
            .map((registration) => {
              const event = registration.events as unknown as {
                title: string;
                starts_at: string;
                venue: string;
              } | null;

              const members = registration.team_members ?? [];
              const active = registration.status === "active";
              const checkedIn = members.some((member) =>
                Boolean(member.checked_in_at)
              );

              return (
                <section
                  className="eh-panel eh-registration"
                  key={registration.id}
                >
                  <p className="eh-category">{registration.team_name}</p>
                  <h3>{event?.title ?? "Event registration"}</h3>

                  {event && (
                    <p>
                      {eventDate(event.starts_at)} · {event.venue}
                    </p>
                  )}

                  <p>
                    Status:{" "}
                    <strong>{active ? "Active" : "Cancelled"}</strong>
                  </p>

                  {active && (
                    <div className="eh-grid">
                      {members.map((member) => (
                        <Pass
                          key={member.id}
                          token={member.pass_token}
                          name={member.name}
                          checkedIn={Boolean(member.checked_in_at)}
                        />
                      ))}
                    </div>
                  )}

                  {active && !checkedIn && (
                    <form
                      action={cancelRegistration.bind(null, registration.id)}
                    >
                      <button
                        className="eh-button eh-button-secondary"
                        type="submit"
                      >
                        Cancel registration
                      </button>
                    </form>
                  )}

                  {active && checkedIn && (
                    <p className="eh-muted">
                      This registration cannot be cancelled because an
                      attendee has already checked in.
                    </p>
                  )}
                </section>
              );
            })
        )}
      </section>
    </EventShell>
  );
}

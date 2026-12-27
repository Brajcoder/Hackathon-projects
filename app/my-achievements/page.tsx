
import Link from "next/link";
import { EventShell } from "@/app/components/EventShell";
import { requireStudent, eventDate } from "@/lib/events";

export default async function MyAchievementsPage() {
  const { supabase, user } = await requireStudent("/my-achievements");

  const { data: certificates, error } = await supabase
    .from("certificates")
    .select(`
      id,
      recipient_name,
      recipient_email,
      certificate_code,
      issued_at,
      events (
        title
      )
    `)
    .eq("user_id", user.id)
    .order("issued_at", { ascending: false });

  if (error) {
    console.error("[My Achievements]", error);
  }

  return (
    <EventShell signedIn>
      <div className="eh-panel">
        <h1>My Achievements</h1>
        <p>
          Your achievements and certificates earned through EventHub.
        </p>

        {error ? (
          <div role="alert">
            <h2>Unable to load certificates</h2>
            <p>Please refresh the page and try again.</p>
          </div>
        ) : !certificates?.length ? (
          <div>
            <h2>No certificates yet</h2>
            <p>
              Once you attend an event and its organizer issues
              your certificate, it will appear here.
            </p>
            <Link className="eh-button" href="/dashboard">
              Explore events
            </Link>
          </div>
        ) : (
          <div className="eh-event-list">
            {certificates.map((certificate) => {
              const event = certificate.events as unknown as {
                title: string;
              } | null;

              return (
                <div key={certificate.id}>
                  <strong>
                    {event?.title ?? "EventHub Achievement"}
                  </strong>

                  <p>
                    Awarded to {certificate.recipient_name}
                  </p>

                  <span>
                    Issued on {eventDate(certificate.issued_at)}
                  </span>

                  <span>
                    Certificate ID: {certificate.certificate_code}
                  </span>

                  <Link
                    className="eh-button"
                    href={`/certificates/${encodeURIComponent(
                      certificate.certificate_code
                    )}`}
                  >
                    View & Download Certificate
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </EventShell>
  );
}

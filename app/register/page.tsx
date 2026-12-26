
import Link from "next/link";
import { Suspense } from "react";
import { EventShell } from "@/app/components/EventShell";
import { TeamForm } from "@/app/register/TeamForm";
import { eventDate, eventFields, uuid } from "@/lib/events";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export default function RegisterPage({
  searchParams,
}: PageProps<"/register">) {
  return (
    <Suspense
      fallback={
        <EventShell>
          <p>Loading event...</p>
        </EventShell>
      }
    >
      <Registration searchParams={searchParams} />
    </Suspense>
  );
}

async function Registration({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { event: id } = await searchParams;

  if (typeof id !== "string" || !uuid.test(id)) {
    return (
      <EventShell>
        <h1>Choose an event</h1>
        <Link className="eh-button" href="/dashboard">
          Explore events
        </Link>
      </EventShell>
    );
  }

  const supabase = await createClient();
  const admin = createAdminClient();

  const [event, auth, seats, queue, reviews] = await Promise.all([
    supabase
      .from("events")
      .select(eventFields)
      .eq("id", id)
      .eq("published", true)
      .maybeSingle(),

    supabase.auth.getUser(),

    supabase.rpc("event_seats", {
      p_event: id,
    }),

    admin
      .from("event_waitlist")
      .select("id", { count: "exact", head: true })
      .eq("event_id", id)
      .eq("status", "waiting"),

    admin
      .from("event_feedback")
      .select(
        "id,rating,review,created_at,show_name,display_name"
      )
      .eq("event_id", id)
      .eq("status", "visible")
      .order("created_at", { ascending: false }),
  ]);

  if (!event.data) {
    return (
      <EventShell>
        <h1>
          {event.error
            ? "Could not load this event"
            : "Event unavailable"}
        </h1>

        <Link href="/dashboard">Back to events</Link>
      </EventShell>
    );
  }

  const info = event.data;
  const user = auth.data.user;

  const availableSeats =
    typeof seats.data === "number" ? seats.data : 0;

  const [registration, waitlist] = user
    ? await Promise.all([
        supabase
          .from("registrations")
          .select("id")
          .eq("event_id", id)
          .eq("user_id", user.id)
          .eq("status", "active")
          .maybeSingle(),

        supabase
          .from("event_waitlist")
          .select("id")
          .eq("event_id", id)
          .eq("user_id", user.id)
          .eq("status", "waiting")
          .maybeSingle(),
      ])
    : [null, null];

  // Server Component: evaluate the current time for this request.
  // eslint-disable-next-line react-hooks/purity
  const currentTime = Date.now();

  const closed =
    Date.parse(info.registration_deadline) <= currentTime;

  // A queue must be respected even when some seats are available.
  // If queue count cannot be read, the database RPC still prevents bypass.
  const waitingCount = queue.count ?? 0;
  const queueCheckFailed = Boolean(queue.error);

  const waitlistMode =
    availableSeats === 0 ||
    waitingCount > 0 ||
    queueCheckFailed;

  return (
    <EventShell signedIn={Boolean(user)}>
      <Link className="eh-back" href="/dashboard">
        ← Explore events
      </Link>

      <div className="eh-split">
        <section className="eh-panel eh-event-info">
          <p className="eh-category">{info.category}</p>

          <h1>{info.title}</h1>

          <p>{info.description}</p>

          <dl>
            <dt>Starts</dt>
            <dd>{eventDate(info.starts_at)}</dd>

            <dt>Ends</dt>
            <dd>{eventDate(info.ends_at)}</dd>

            <dt>Venue</dt>
            <dd>{info.venue}</dd>

            <dt>Registration deadline</dt>
            <dd>{eventDate(info.registration_deadline)}</dd>

            {!closed && (
              <>
                <dt>Available seats</dt>
                <dd>{availableSeats}</dd>
              </>
            )}
          </dl>
        </section>

        <section className="eh-panel eh-event-reviews">
          <h2>Event Reviews</h2>

          {reviews.error ? (
            <p className="eh-muted">
              Reviews are temporarily unavailable.
            </p>
          ) : (
            (() => {
              const allReviews = reviews.data ?? [];
              const reviewCount = allReviews.length;

              const displayedReviews = allReviews.slice(0, 10);

              const average =
                reviewCount > 0
                  ? allReviews.reduce(
                      (sum, item) => sum + item.rating,
                      0
                    ) / reviewCount
                  : 0;

              return (
                <>
                  {reviewCount > 0 ? (
                    <>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          marginBottom: "20px",
                        }}
                      >
                        <span
                          style={{
                            color: "#F5B942",
                            fontSize: "20px",
                            letterSpacing: "2px",
                          }}
                        >
                          {"★".repeat(Math.round(average))}
                          {"☆".repeat(5 - Math.round(average))}
                        </span>

                        <strong>{average.toFixed(1)}/5</strong>

                        <span style={{ opacity: 0.65 }}>
                          ({reviewCount}{" "}
                          {reviewCount === 1 ? "review" : "reviews"})
                        </span>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gap: "14px",
                        }}
                      >
                        {displayedReviews.map((item) => (
                          <article
                            key={item.id}
                            style={{
                              padding: "16px",
                              border:
                                "1px solid rgba(255,255,255,0.1)",
                              borderRadius: "12px",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                gap: "12px",
                                flexWrap: "wrap",
                                marginBottom: "8px",
                              }}
                            >
                              <span style={{ color: "#F5B942" }}>
                                {"★".repeat(item.rating)}
                                {"☆".repeat(5 - item.rating)}
                              </span>

                              <span
                                style={{
                                  fontSize: "12px",
                                  opacity: 0.6,
                                }}
                              >
                                {new Date(
                                  item.created_at
                                ).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </span>
                            </div>

                            <p
                              style={{
                                margin: 0,
                                lineHeight: 1.7,
                              }}
                            >
                              {item.review}
                            </p>

                            <p
                              style={{
                                fontSize: "12px",
                                opacity: 0.6,
                                marginBottom: 0,
                              }}
                            >
                              {item.show_name && item.display_name
                                ? item.display_name
                                : "Verified attendee"}
                            </p>
                          </article>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p style={{ opacity: 0.65 }}>
                      No reviews yet. Be the first to share your
                      experience after attending this event!
                    </p>
                  )}
                </>
              );
            })()
          )}
        </section>
      </div>

      {registration?.data ? (
        <section className="eh-panel">
          <h2>You&apos;re registered!</h2>

          <p>Your passes are ready.</p>

          <Link
            className="eh-button"
            href={`/my-registrations?registration=${registration.data.id}`}
          >
            View passes
          </Link>
        </section>
      ) : closed ? (
        <section className="eh-panel">
          <h2>Registration is closed</h2>

          <p>
            The registration deadline for this event has passed.
          </p>
        </section>
      ) : waitlist?.data ? (
        <section className="eh-panel">
          <h2>You&apos;re on the waitlist</h2>

          <p>
            We&apos;ll notify you if seats become available. You can
            check your updates in My Registrations.
          </p>

          <Link className="eh-button" href="/my-registrations">
            My registrations
          </Link>
        </section>
      ) : user ? (
        <TeamForm
          eventId={id}
          email={user.email ?? ""}
          name={
            typeof user.user_metadata.full_name === "string"
              ? user.user_metadata.full_name
              : ""
          }
          maxMembers={
            waitlistMode
              ? 20
              : Math.min(20, Math.max(1, availableSeats))
          }
          waitlist={waitlistMode}
        />
      ) : (
        <section className="eh-panel">
          <h2>Sign in to continue</h2>

          <p>
            Use your EventHub account to register or join the waitlist.
          </p>

          <Link
            className="eh-button"
            href={`/login?next=${encodeURIComponent(
              `/register?event=${id}`
            )}`}
          >
            Sign in
          </Link>
        </section>
      )}
    </EventShell>
  );
}

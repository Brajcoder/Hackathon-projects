
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { eventDate, eventFields } from "@/lib/events";
import { EventShell } from "@/app/components/EventShell";

function getEventImage(category: string, title: string) {
  const value = `${category} ${title}`.toLowerCase();

  if (/tech|ai|coding|hackathon|software|computer|program/.test(value)) {
    return "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=1000&q=85";
  }

  if (/music|concert|singing|dance|dj/.test(value)) {
    return "https://images.unsplash.com/photo-1506157786151-b8491531f063?w=1000&q=85";
  }

  if (/sport|football|cricket|game|fitness/.test(value)) {
    return "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=1000&q=85";
  }

  if (/workshop|seminar|learning|education|training/.test(value)) {
    return "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1000&q=85";
  }

  if (/business|startup|entrepreneur|network/.test(value)) {
    return "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=1000&q=85";
  }

  if (/art|design|creative|painting|photography/.test(value)) {
    return "https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=1000&q=85";
  }

  return "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1000&q=85";
}

export default function Dashboard({
  searchParams,
}: PageProps<"/dashboard">) {
  return (
    <Suspense
      fallback={
        <EventShell>
          <p>Loading events...</p>
        </EventShell>
      }
    >
      <Events searchParams={searchParams} />
    </Suspense>
  );
}

async function Events({
  searchParams,
}: {
  searchParams: Promise<
    Record<string, string | string[] | undefined>
  >;
}) {
  const params = await searchParams;
  const past = params.view === "past";

  const type =
    typeof params.type === "string" ? params.type : "all";

  const supabase = await createClient();

  const now = new Date();
  const nowISO = now.toISOString();

  // Fetch events and authentication simultaneously.
  const query = supabase
    .from("events")
    .select(eventFields)
    .eq("published", true);

  const [result, auth] = await Promise.all([
    (
      past
        ? query.lt("ends_at", nowISO)
        : query.gte("ends_at", nowISO)
    ).order("starts_at", { ascending: !past }),

    supabase.auth.getUser(),
  ]);

  if (result.error) {
    console.error("Dashboard events lookup failed:", result.error.message);
  }

  if (auth.error) {
    console.error("Dashboard authentication lookup failed:", auth.error.message);
  }

  const user = auth.data.user;
  const events = result.data ?? [];

  // Collect event IDs for feedback lookup.
  const eventIds = events.map((event) => event.id);

  // Staff role and feedback are independent after the event query.
  // Fetch both simultaneously instead of waiting for one after another.
  const staffPromise = user
    ? supabase
        .from("eventhub_staff")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle()
    : Promise.resolve(null);

  const feedbackPromise =
    eventIds.length > 0
      ? supabase
          .from("event_feedback")
          .select("event_id, rating")
          .in("event_id", eventIds)
          .eq("status", "visible")
      : Promise.resolve(null);

  const [staffResult, feedbackResult] = await Promise.all([
    staffPromise,
    feedbackPromise,
  ]);

  let staffRole: string | undefined;

  if (staffResult?.error) {
    console.error(
      "Staff role lookup failed:",
      staffResult.error.message
    );
  } else {
    staffRole = staffResult?.data?.role;
  }

  const feedbackData = feedbackResult?.data ?? [];

  if (feedbackResult?.error) {
    console.error(
      "Event feedback lookup failed:",
      feedbackResult.error.message
    );
  }

  // Calculate average rating and review count for each event.
  const feedbackSummary = new Map<
    string,
    { total: number; count: number; average: number }
  >();

  for (const feedback of feedbackData) {
    const existing = feedbackSummary.get(feedback.event_id) ?? {
      total: 0,
      count: 0,
      average: 0,
    };

    existing.total += feedback.rating;
    existing.count += 1;
    existing.average = existing.total / existing.count;

    feedbackSummary.set(feedback.event_id, existing);
  }

  // Apply event category filters.
  const filteredEvents = events.filter((event) => {
    const searchable = [
      event.category,
      event.title,
      event.description,
    ]
      .join(" ")
      .toLowerCase();

    if (type === "hackathons") {
      return /hackathon/.test(searchable);
    }

    if (type === "competitions") {
      return /competition|contest|challenge|olympiad|quiz/.test(
        searchable
      );
    }

    return true;
  });

  const name =
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "there";

  const categories = new Set(
    events.map((event) => event.category)
  ).size;

  return (
    <EventShell
      staff={staffRole}
      signedIn={Boolean(user)}
    >
      {/* HERO SECTION */}

      <section className="eh-dashboard-hero">
        <div className="eh-dashboard-hero-content">
          <span className="eh-eyebrow">
            ✦ YOUR CAMPUS. YOUR COMMUNITY.
          </span>

          <h1>
            Discover something
            <br />
            <span>worth showing up for.</span>
          </h1>

          <p>
            Welcome back, {name}! Explore campus events,
            connect with people and make every opportunity count.
          </p>

          <div className="eh-hero-actions">
            <a href="#events" className="eh-button">
              Explore events <span>↗</span>
            </a>

            <Link
              href="/my-registrations"
              className="eh-button secondary"
            >
              My registrations
            </Link>
          </div>
        </div>

        <div className="eh-dashboard-decoration" aria-hidden="true">
          <div className="eh-decoration-circle">
            <span>✳</span>
          </div>

          <div className="eh-decoration-label">
            DISCOVER · CONNECT · GROW
          </div>
        </div>
      </section>

      {/* STATS SECTION */}

      <section className="eh-dashboard-stats">
        <article className="eh-stat-card">
          <span className="eh-stat-icon">✳</span>

          <div>
            <p>Events available</p>
            <h2>{filteredEvents.length}</h2>
          </div>

          <span className="eh-stat-caption">
            {past ? "Past events" : "Published events"}
          </span>
        </article>

        <article className="eh-stat-card">
          <span className="eh-stat-icon violet-icon">◈</span>

          <div>
            <p>Categories</p>
            <h2>{categories}</h2>
          </div>

          <span className="eh-stat-caption">
            Different interests
          </span>
        </article>

        <article className="eh-stat-card">
          <span className="eh-stat-icon peach-icon">↗</span>

          <div>
            <p>Schedule</p>
            <h2>{past ? "Past" : "Live"}</h2>
          </div>

          <span className="eh-stat-caption">
            {past
              ? "Previous experiences"
              : "Upcoming opportunities"}
          </span>
        </article>
      </section>

      {/* EVENT SECTION */}

      <section id="events" className="eh-events-section">
        <div className="eh-section-head">
          <div>
            <span className="eh-eyebrow">
              ✦ WHAT&apos;S HAPPENING
            </span>

            <h2>
              {past ? "Past events" : "Explore events"}
            </h2>

            <p>
              {past
                ? "Take a look at events that have already happened."
                : "Find workshops, competitions and experiences waiting for you."}
            </p>
          </div>

          <nav className="eh-tabs" aria-label="Event schedule">
            <Link
              href={
                type === "all"
                  ? "/dashboard"
                  : `/dashboard?type=${type}`
              }
              aria-current={!past ? "page" : undefined}
            >
              Upcoming
            </Link>

            <Link
              href={`/dashboard?${type !== "all" ? `type=${type}&` : ""}view=past`}
              aria-current={past ? "page" : undefined}
            >
              Past
            </Link>
          </nav>
        </div>

        {/* CATEGORY FILTER */}

        <div className="eh-category-filter">
          <Link
            href={past ? "/dashboard?view=past" : "/dashboard"}
            className={type === "all" ? "active" : ""}
          >
            All events
          </Link>

          <Link
            href={`/dashboard?${past ? "view=past&" : ""}type=competitions`}
            className={type === "competitions" ? "active" : ""}
          >
            <span>🏆</span> Competitions
          </Link>

          <Link
            href={`/dashboard?${past ? "view=past&" : ""}type=hackathons`}
            className={type === "hackathons" ? "active" : ""}
          >
            <span>💻</span> Hackathons
          </Link>
        </div>

        {result.error ? (
          <p className="eh-notice" role="alert">
            Events couldn&apos;t load. Refresh the page to try again.
          </p>
        ) : !filteredEvents.length ? (
          <div className="eh-empty-state">
            <span>✳</span>

            <h3>
              {type === "hackathons"
                ? "No hackathons found"
                : type === "competitions"
                  ? "No competitions found"
                  : `No ${past ? "past" : "upcoming"} events yet`}
            </h3>

            <p>
              {past
                ? "Completed events will appear here."
                : "New opportunities will appear here as soon as they are published."}
            </p>
          </div>
        ) : (
          <div className="eh-grid">
            {filteredEvents.map((event) => {
              const closed =
                past ||
                Date.parse(event.registration_deadline) <=
                  now.getTime();

              const image = getEventImage(
                event.category,
                event.title
              );

              const summary = feedbackSummary.get(event.id);

              return (
                <article
                  className="eh-card eh-modern-card"
                  key={event.id}
                >
                  <div
                    className="eh-art eh-modern-art eh-image-art"
                    style={{
                      backgroundImage: `linear-gradient(180deg, rgba(10, 10, 25, 0.05), rgba(10, 10, 25, 0.85)), url("${image}")`,
                    }}
                    role="img"
                    aria-label={`${event.category} event`}
                  >
                    <span className="eh-image-category">
                      {event.category}
                    </span>

                    <span className="eh-image-brand">
                      EVENTHUB ✦
                    </span>
                  </div>

                  <div className="eh-card-body">
                    <div className="eh-card-topline">
                      <p className="eh-category">
                        {event.category}
                      </p>

                      <span
                        className={
                          closed
                            ? "eh-event-status closed"
                            : "eh-event-status open"
                        }
                      >
                        {closed
                          ? "Closed"
                          : "Registration open"}
                      </span>
                    </div>

                    <h3>{event.title}</h3>

                    <div
                      className="eh-event-rating"
                      aria-label={
                        summary
                          ? `Rated ${summary.average.toFixed(1)} out of 5 from ${summary.count} reviews`
                          : "No reviews yet"
                      }
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        margin: "8px 0 12px",
                        fontSize: "13px",
                      }}
                    >
                      {summary ? (
                        <>
                          <span
                            style={{
                              color: "#F5B942",
                              letterSpacing: "2px",
                            }}
                          >
                            {"★".repeat(Math.round(summary.average))}
                            {"☆".repeat(5 - Math.round(summary.average))}
                          </span>

                          <strong>
                            {summary.average.toFixed(1)}/5
                          </strong>

                          <span style={{ opacity: 0.65 }}>
                            ({summary.count}{" "}
                            {summary.count === 1 ? "review" : "reviews"})
                          </span>
                        </>
                      ) : (
                        <span style={{ opacity: 0.6 }}>
                          ☆☆☆☆☆ No reviews yet
                        </span>
                      )}
                    </div>

                    <p className="eh-event-description">
                      {event.description}
                    </p>

                    <div className="eh-meta">
                      <span>
                        ◷ {eventDate(event.starts_at)}
                      </span>

                      <span>
                        ⌖ {event.venue}
                      </span>
                    </div>

                    <Link
                      className={
                        closed
                          ? "eh-button secondary eh-card-button"
                          : "eh-button eh-card-button"
                      }
                      href={`/register?event=${event.id}`}
                    >
                      {closed ? "View details" : "Register now"}
                      <span>↗</span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* FOOTER */}

      <footer className="eh-dashboard-footer">
        <span>EVENTHUB ✦</span>
        <p>Discover opportunities. Create experiences.</p>
      </footer>
    </EventShell>
  );
}

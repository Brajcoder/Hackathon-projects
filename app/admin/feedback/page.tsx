
import Link from "next/link";
import { redirect } from "next/navigation";
import { EventShell } from "@/app/components/EventShell";
import { requireStaff } from "@/lib/events";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateFeedbackVisibility } from "./actions";

export const dynamic = "force-dynamic";

type FeedbackRow = {
  id: string;
  event_id: string;
  registration_id: string;
  user_id: string;
  rating: number;
  review: string;
  status: string;
  created_at: string;
  show_name: boolean;
  display_name: string | null;
  events: {
    title: string;
  } | null;
};

type SearchParams = {
  updated?: string;
  error?: string;
  q?: string;
  event?: string;
  status?: string;
  rating?: string;
};

export default async function AdminFeedbackPage({
  searchParams,
}: PageProps<"/admin/feedback">) {
  const { role } = await requireStaff();

  if (role !== "admin") {
    redirect("/organizer");
  }

  const admin = createAdminClient();

  const { data, error } = await admin
    .from("event_feedback")
    .select(
      "id,event_id,registration_id,user_id,rating,review,status,created_at,show_name,display_name,events(title)"
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Admin feedback loading failed:", error);
  }

  const feedback = (data ?? []) as unknown as FeedbackRow[];

  const visible = feedback.filter(
    (item) => item.status === "visible"
  );

  const hidden = feedback.filter(
    (item) => item.status === "hidden"
  );

  const totalRating = visible.reduce(
    (sum, item) => sum + item.rating,
    0
  );

  const averageRating = visible.length
    ? (totalRating / visible.length).toFixed(1)
    : "—";

  const eventStats = new Map<
    string,
    { title: string; total: number; rating: number }
  >();

  for (const item of visible) {
    const title = item.events?.title ?? "Unknown event";
    const current = eventStats.get(item.event_id) ?? {
      title,
      total: 0,
      rating: 0,
    };

    current.total += 1;
    current.rating += item.rating;
    eventStats.set(item.event_id, current);
  }

  const params = (await searchParams) as SearchParams;

  const query = (params.q ?? "").trim().toLowerCase();
  const selectedEvent = params.event ?? "all";
  const selectedStatus = params.status ?? "all";
  const selectedRating = params.rating ?? "all";

  const filteredFeedback = feedback.filter((item) => {
    const reviewer = item.display_name ?? "";
    const eventTitle = item.events?.title ?? "";

    const matchesSearch =
      !query ||
      item.review.toLowerCase().includes(query) ||
      eventTitle.toLowerCase().includes(query) ||
      reviewer.toLowerCase().includes(query) ||
      item.user_id.toLowerCase().includes(query);

    const matchesEvent =
      selectedEvent === "all" || item.event_id === selectedEvent;

    const matchesStatus =
      selectedStatus === "all" || item.status === selectedStatus;

    const matchesRating =
      selectedRating === "all" ||
      item.rating === Number(selectedRating);

    return (
      matchesSearch &&
      matchesEvent &&
      matchesStatus &&
      matchesRating
    );
  });

  const eventOptions = [
    ...new Map(
      feedback.map((item) => [
        item.event_id,
        item.events?.title ?? "Unknown event",
      ])
    ).entries(),
  ];

  return (
    <EventShell staff="admin">
      <div className="eh-page-heading">
        <p className="eh-category">EVENTHUB / ADMINISTRATION</p>
        <h1>Feedback & Reviews</h1>
        <p>
          Monitor student experiences, event ratings and review quality.
        </p>
      </div>

      {params.updated === "1" && (
        <p className="eh-notice" role="status">
          Feedback visibility updated successfully.
        </p>
      )}

      {params.error === "invalid" && (
        <p className="eh-notice" role="alert">
          Invalid feedback moderation request.
        </p>
      )}

      {params.error === "failed" && (
        <p className="eh-notice" role="alert">
          Feedback could not be updated. Please try again.
        </p>
      )}

      {error && (
        <p className="eh-notice" role="alert">
          Feedback could not be loaded.
        </p>
      )}

      <section className="eh-stats-grid">
        <div className="eh-panel">
          <p>Total reviews</p>
          <h2>{feedback.length}</h2>
        </div>

        <div className="eh-panel">
          <p>Average visible rating</p>
          <h2>{averageRating} / 5</h2>
        </div>

        <div className="eh-panel">
          <p>Visible reviews</p>
          <h2>{visible.length}</h2>
        </div>

        <div className="eh-panel">
          <p>Hidden reviews</p>
          <h2>{hidden.length}</h2>
        </div>
      </section>

      <section className="eh-section">
        <div className="eh-section-heading">
          <div>
            <p className="eh-category">EVENT PERFORMANCE</p>
            <h2>Event-wise ratings</h2>
          </div>
        </div>

        {eventStats.size === 0 ? (
          <section className="eh-panel">
            <p>No visible reviews are available yet.</p>
          </section>
        ) : (
          <div className="eh-grid">
            {[...eventStats.entries()].map(([eventId, stats]) => (
              <section className="eh-panel" key={eventId}>
                <h3>{stats.title}</h3>
                <p
                  style={{
                    color: "#f5c45e",
                    fontSize: "1.4rem",
                    letterSpacing: "3px",
                  }}
                >
                  ★ {(stats.rating / stats.total).toFixed(1)} / 5
                </p>
                <p>{stats.total} visible reviews</p>
              </section>
            ))}
          </div>
        )}
      </section>

      <section className="eh-section">
        <div className="eh-section-heading">
          <div>
            <p className="eh-category">MODERATION</p>
            <h2>All student reviews</h2>
            <p className="eh-muted">
              Showing {filteredFeedback.length} of {feedback.length} reviews
            </p>
          </div>

          <Link
            href="/admin/events"
            className="eh-button eh-button-secondary"
          >
            Event management
          </Link>
        </div>

        <form
          method="GET"
          action="/admin/feedback"
          className="eh-panel"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "14px",
            alignItems: "end",
          }}
        >
          <label>
            <span className="eh-muted">Search reviews</span>
            <input
              type="search"
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Review, event or reviewer..."
              className="eh-input"
            />
          </label>

          <label>
            <span className="eh-muted">Event</span>
            <select
              name="event"
              defaultValue={selectedEvent}
              className="eh-input"
            >
              <option value="all">All events</option>
              {eventOptions.map(([eventId, title]) => (
                <option key={eventId} value={eventId}>
                  {title}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="eh-muted">Visibility</span>
            <select
              name="status"
              defaultValue={selectedStatus}
              className="eh-input"
            >
              <option value="all">All reviews</option>
              <option value="visible">Visible</option>
              <option value="hidden">Hidden</option>
            </select>
          </label>

          <label>
            <span className="eh-muted">Rating</span>
            <select
              name="rating"
              defaultValue={selectedRating}
              className="eh-input"
            >
              <option value="all">All ratings</option>
              {[5, 4, 3, 2, 1].map((rating) => (
                <option key={rating} value={rating}>
                  {rating} stars
                </option>
              ))}
            </select>
          </label>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button type="submit" className="eh-button">
              Apply filters
            </button>
            <Link
              href="/admin/feedback"
              className="eh-button eh-button-secondary"
            >
              Reset
            </Link>
          </div>
        </form>

        {!filteredFeedback.length ? (
          <section className="eh-panel">
            <h3>No matching reviews</h3>
            <p>Try changing your search or filters.</p>
          </section>
        ) : (
          <div className="eh-grid">
            {filteredFeedback.map((item) => (
              <article className="eh-panel" key={item.id}>
                <p className="eh-category">
                  {item.events?.title ?? "Unknown event"}
                </p>

                <h3>
                  <span style={{ color: "#f5c45e" }}>
                    {"★".repeat(item.rating)}
                    {"☆".repeat(5 - item.rating)}
                  </span>{" "}
                  {item.rating}/5
                </h3>

                <p>{item.review}</p>

                <div
                  style={{
                    padding: "12px",
                    borderRadius: "10px",
                    background: "rgba(255,255,255,0.04)",
                    margin: "14px 0",
                  }}
                >
                  <p className="eh-muted">Reviewer identity · Admin only</p>
                  <strong>
                    {item.show_name && item.display_name
                      ? item.display_name
                      : "Anonymous reviewer"}
                  </strong>
                  <p className="eh-muted">
                    {item.show_name
                      ? "Public name consented"
                      : "Publicly anonymous"}
                  </p>
                  <p className="eh-muted">
                    User ID: {item.user_id.slice(0, 8)}…
                  </p>
                </div>

                <p className="eh-muted">
                  Submitted{" "}
                  {new Date(item.created_at).toLocaleString("en-IN")}
                </p>

                <p>
                  Status:{" "}
                  <strong>
                    {item.status === "visible" ? "Visible" : "Hidden"}
                  </strong>
                </p>

                <form action={updateFeedbackVisibility}>
                  <input
                    type="hidden"
                    name="feedbackId"
                    value={item.id}
                  />
                  <input
                    type="hidden"
                    name="status"
                    value={item.status === "visible" ? "hidden" : "visible"}
                  />
                  <button
                    type="submit"
                    className="eh-button eh-button-secondary"
                  >
                    {item.status === "visible"
                      ? "Hide review"
                      : "Restore review"}
                  </button>
                </form>
              </article>
            ))}
          </div>
        )}
      </section>
    </EventShell>
  );
}

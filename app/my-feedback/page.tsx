
import { Suspense } from "react";
import { EventShell } from "@/app/components/EventShell";
import { eventDate, requireStudent } from "@/lib/events";
import {
  submitEventFeedback,
  updateEventFeedback,
  deleteEventFeedback,
} from "./actions";

export const dynamic = "force-dynamic";

function getCurrentTimestamp() {
  return Date.now();
}

type RegistrationRow = {
  id: string;
  event_id: string;
  team_name: string;
  status: string;
  events: {
    title: string;
    starts_at: string;
    ends_at: string;
    venue: string;
  }[] | null;
  team_members: {
    checked_in_at: string | null;
  }[];
};

type FeedbackRow = {
  id: string;
  registration_id: string;
  rating: number;
  review: string;
  status: string;
  created_at: string;
  show_name: boolean;
  display_name: string | null;
};

type SearchParams = {
  error?: string;
  submitted?: string;
};

async function MyFeedbackContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { user, supabase } = await requireStudent();
  const params = await searchParams;

  const [registrationsResult, feedbackResult] = await Promise.all([
    supabase
      .from("registrations")
      .select(`
        id,
        event_id,
        team_name,
        status,
        events (
          title,
          starts_at,
          ends_at,
          venue
        ),
        team_members (
          checked_in_at
        )
      `)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),

    supabase
      .from("event_feedback")
      .select(
        "id, registration_id, rating, review, status, created_at, show_name, display_name"
      )
      .eq("user_id", user.id),
  ]);

  const registrationRows = (
    registrationsResult.data ?? []
  ) as unknown as RegistrationRow[];

  const feedbackRows = (
    feedbackResult.data ?? []
  ) as FeedbackRow[];

  const existingFeedback = new Map(
    feedbackRows.map((item) => [item.registration_id, item])
  );

  const now = getCurrentTimestamp();

  const eligibleRegistrations = registrationRows.filter(
    (registration) => {
      const event = registration.events?.[0] ?? null;

      if (!event) return false;

      return (
        registration.status === "active" &&
        new Date(event.ends_at).getTime() <= now &&
        registration.team_members.some((member) =>
          Boolean(member.checked_in_at)
        )
      );
    }
  );

  const errorMessages: Record<string, string> = {
    invalid: "Invalid feedback request.",
    rating: "Please select a valid rating between 1 and 5.",
    review: "Review must contain between 10 and 1000 characters.",
    publicname: "Your profile name is missing or invalid.",
    notfound: "Feedback or registration could not be found.",
    ineligible: "You are not eligible to modify this feedback.",
    notcompleted: "Feedback is available only after the event ends.",
    attendance: "Your attendance must be recorded before feedback.",
    duplicate: "Feedback has already been submitted for this registration.",
    failed: "Something went wrong. Please try again.",
  };

  return (
    <EventShell>
      <div className="eh-page-heading">
        <p className="eh-category">EVENTHUB / STUDENT</p>
        <h1>My Feedback</h1>
        <p>
          Share your experience and help improve future events.
        </p>
      </div>

      {params.submitted === "1" && (
        <div className="eh-card">
          <p className="eh-success" role="status">
            Feedback submitted successfully!
          </p>
        </div>
      )}

      {params.error && (
        <div className="eh-card">
          <p className="eh-error" role="alert">
            {errorMessages[params.error] ??
              "Unable to process your feedback request."}
          </p>
        </div>
      )}

      {registrationsResult.error || feedbackResult.error ? (
        <div className="eh-card">
          <p className="eh-error">
            Unable to load feedback. Please refresh and try again.
          </p>
        </div>
      ) : eligibleRegistrations.length === 0 ? (
        <div className="eh-card">
          <h2>No feedback available yet</h2>
          <p className="eh-muted">
            Feedback becomes available after an event ends and your
            attendance is recorded.
          </p>
        </div>
      ) : (
        <div className="eh-stack">
          {eligibleRegistrations.map((registration) => {
            const event = registration.events?.[0] ?? null;

            if (!event) return null;

            const existing = existingFeedback.get(registration.id);

            return (
              <section className="eh-card" key={registration.id}>
                <div className="eh-row eh-row-between">
                  <div>
                    <h2>{event.title}</h2>

                    <p className="eh-muted">
                      {eventDate(event.starts_at)} · {event.venue}
                    </p>

                    <p className="eh-muted">
                      Team: {registration.team_name || "Individual"}
                    </p>
                  </div>

                  <span className="eh-badge">
                    {existing ? "Submitted" : "Feedback pending"}
                  </span>
                </div>

                {existing ? (
                  <div className="eh-stack">
                    <div>
                      <p className="eh-muted">Your rating</p>

                      <p>
                        {"★".repeat(existing.rating)}
                        {"☆".repeat(5 - existing.rating)}
                      </p>
                    </div>

                    <div>
                      <p className="eh-muted">Your review</p>
                      <p>{existing.review}</p>
                    </div>

                    <p className="eh-muted">
                      Submitted: {eventDate(existing.created_at)}
                    </p>

                    <p className="eh-muted">
                      Review status:{" "}
                      {existing.status === "visible"
                        ? "Public"
                        : "Hidden by admin"}
                    </p>

                    <p className="eh-muted">
                      Public identity:{" "}
                      {existing.show_name && existing.display_name
                        ? `Showing as ${existing.display_name}`
                        : "Anonymous"}
                    </p>

                    <details className="eh-stack">
                      <summary className="eh-button eh-button-secondary">
                        Edit your review
                      </summary>

                      <form
                        action={updateEventFeedback.bind(
                          null,
                          existing.id
                        )}
                        className="eh-stack"
                      >
                        <label>
                          Rating

                          <select
                            name="rating"
                            required
                            defaultValue={String(existing.rating)}
                            className="eh-input"
                          >
                            {[5, 4, 3, 2, 1].map((rating) => (
                              <option key={rating} value={rating}>
                                {rating} star{rating > 1 ? "s" : ""}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label>
                          Your review

                          <textarea
                            name="review"
                            required
                            minLength={10}
                            maxLength={1000}
                            rows={4}
                            defaultValue={existing.review}
                            className="eh-input"
                          />
                        </label>

                        <label className="eh-row">
                          <input
                            type="checkbox"
                            name="show_name"
                            value="on"
                            defaultChecked={existing.show_name}
                          />

                          <span>
                            Show my name with this public review
                          </span>
                        </label>

                        <p className="eh-muted">
                          Your review is anonymous by default unless
                          you choose to display your name.
                        </p>

                        <button
                          type="submit"
                          className="eh-button"
                        >
                          Save changes
                        </button>
                      </form>
                    </details>

                    <form
                      action={deleteEventFeedback.bind(
                        null,
                        existing.id
                      )}
                      className="eh-stack"
                    >
                      <button
                        type="submit"
                        className="eh-button eh-button-secondary"
                      >
                        Delete review
                      </button>

                      <p className="eh-muted">
                        Deleting your review is permanent. You can
                        submit feedback again after deletion.
                      </p>
                    </form>
                  </div>
                ) : (
                  <form
                    action={submitEventFeedback.bind(
                      null,
                      registration.id
                    )}
                    className="eh-stack"
                  >
                    <label>
                      Rating

                      <select
                        name="rating"
                        required
                        defaultValue=""
                        className="eh-input"
                      >
                        <option value="" disabled>
                          Select rating
                        </option>

                        <option value="5">5 - Excellent</option>
                        <option value="4">4 - Very good</option>
                        <option value="3">3 - Good</option>
                        <option value="2">2 - Fair</option>
                        <option value="1">1 - Poor</option>
                      </select>
                    </label>

                    <label>
                      Your review

                      <textarea
                        name="review"
                        required
                        minLength={10}
                        maxLength={1000}
                        rows={4}
                        className="eh-input"
                        placeholder="Share your experience (10-1000 characters)"
                      />
                    </label>

                    <label className="eh-row">
                      <input
                        type="checkbox"
                        name="show_name"
                        value="on"
                      />

                      <span>
                        Show my name with this public review
                      </span>
                    </label>

                    <p className="eh-muted">
                      Your review will be anonymous by default.
                      Your name will only be displayed if you select
                      the checkbox.
                    </p>

                    <button
                      type="submit"
                      className="eh-button"
                    >
                      Submit feedback
                    </button>
                  </form>
                )}
              </section>
            );
          })}
        </div>
      )}
    </EventShell>
  );
}

export default function MyFeedbackPage({
  searchParams,
}: PageProps<"/my-feedback">) {
  return (
    <Suspense
      fallback={
        <div className="eh-card">
          Loading feedback...
        </div>
      }
    >
      <MyFeedbackContent searchParams={searchParams} />
    </Suspense>
  );
}


import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EventShell } from "@/app/components/EventShell";
import { requireStaff } from "@/lib/events";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type EventRow = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  published: boolean;
};

type RegistrationAnalyticsRow = {
  id: string;
  event_id: string;
  status: string;
  team_members: {
    id: string;
    checked_in_at: string | null;
    status: string;
  }[];
};

type FeedbackDashboardRow = {
  id: string;
  event_id: string;
  rating: number;
  status: string;
  created_at: string;
};

type PageResult<T> = {
  data: T[] | null;
  error: { message: string } | null;
};

type ActivityRow = {
  id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  actor_email: string | null;
  created_at: string;
  details: unknown;
};

async function fetchAllRows<T>(
  fetchPage: (
    from: number,
    to: number
  ) => PromiseLike<PageResult<T>>
) {
  const pageSize = 500;
  const allRows: T[] = [];

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(
      from,
      from + pageSize - 1
    );

    if (error) {
      return { data: allRows, error };
    }

    const rows = data ?? [];
    allRows.push(...rows);

    if (rows.length < pageSize) {
      break;
    }
  }

  return { data: allRows, error: null };
}

function StatCard({
  title,
  value,
  description,
}: {
  title: string;
  value: string;
  description: string;
}) {
  return (
    <div className="eh-panel admin-stat-card">
      <p>{title}</p>
      <h2>{value}</h2>
      <small>{description}</small>
    </div>
  );
}

function readableAction(action: string) {
  const labels: Record<string, string> = {
    event_created: "Event created",
    event_updated: "Event updated",
    event_published: "Event published",
    event_unpublished: "Event unpublished",
    event_deleted: "Event deleted",
    role_updated: "User role updated",
    user_role_updated: "User role updated",
    registration_created: "New registration received",
    registration_cancelled: "Registration cancelled",
    waitlist_joined: "Student joined waitlist",
    waitlist_promoted: "Waitlist entry promoted",
    waitlist_cancelled: "Waitlist entry cancelled",
    event_feedback_submitted: "New event feedback submitted",
    event_feedback_hidden: "Feedback review hidden",
    event_feedback_restored: "Feedback review restored",
  };

  return (
    labels[action] ??
    action
      .replaceAll("_", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function csvValue(value: string | number) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export default async function AdminDashboard() {
  const { role } = await requireStaff();

  if (role !== "admin") redirect("/organizer");

  const admin = createAdminClient();

  const [
    eventResult,
    publishedResult,
    registrationsResult,
    registrationDetailsResult,
    usersResult,
    activityResult,
    waitingResult,
    promotedResult,
    cancelledWaitlistResult,
    feedbackResult,
  ] = await Promise.all([
    fetchAllRows<EventRow>((from, to) =>
      admin
        .from("events")
        .select("id,title,starts_at,ends_at,published")
        .order("starts_at", { ascending: false })
        .range(from, to)
    ),

    admin
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("published", true),

    admin
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("status", "active"),

    fetchAllRows<RegistrationAnalyticsRow>((from, to) =>
      admin
        .from("registrations")
        .select(`
          id,
          event_id,
          status,
          team_members (
            id,
            checked_in_at,
            status
          )
        `)
        .range(from, to)
    ),

    (async () => {
      const allUsers: User[] = [];

      for (let page = 1; ; page += 1) {
        const { data, error } =
          await admin.auth.admin.listUsers({
            page,
            perPage: 1000,
          });

        if (error) {
          return {
            data: { users: allUsers },
            error,
          };
        }

        allUsers.push(...data.users);

        if (data.users.length < 1000) {
          break;
        }
      }

      return {
        data: { users: allUsers },
        error: null,
      };
    })(),

    admin
      .from("audit_logs")
      .select(
        "id,action,target_type,target_id,actor_email,created_at,details"
      )
      .order("created_at", { ascending: false })
      .limit(10),

    admin
      .from("event_waitlist")
      .select("id", { count: "exact", head: true })
      .eq("status", "waiting"),

    admin
      .from("event_waitlist")
      .select("id", { count: "exact", head: true })
      .eq("status", "promoted"),

    admin
      .from("event_waitlist")
      .select("id", { count: "exact", head: true })
      .eq("status", "cancelled"),

    fetchAllRows<FeedbackDashboardRow>((from, to) =>
      admin
        .from("event_feedback")
        .select("id,event_id,rating,status,created_at")
        .order("created_at", { ascending: false })
        .range(from, to)
    ),
  ]);

  const events = eventResult.data ?? [];
  const registrations = registrationDetailsResult.data ?? [];
  const feedback = feedbackResult.data ?? [];

  // Server Component: evaluate the request-time clock once.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();

  const upcomingEvents = events.filter(
    (event) =>
      event.published &&
      new Date(event.starts_at).getTime() > now
  ).length;

  const ongoingEvents = events.filter(
    (event) =>
      event.published &&
      new Date(event.starts_at).getTime() <= now &&
      new Date(event.ends_at).getTime() >= now
  ).length;

  const totalRegistrations = registrationsResult.count ?? 0;

  // Overall attendance uses active registrations and active members.
  const activeRegistrations = registrations.filter(
    (registration) => registration.status === "active"
  );

  const activeAttendees = activeRegistrations.flatMap(
    (registration) =>
      registration.team_members.filter(
        (member) => member.status === "active"
      )
  );

  const activeMembers = activeAttendees.length;

  const checkedInMembers = activeAttendees.filter(
    (member) => Boolean(member.checked_in_at)
  ).length;

  const attendanceRate =
    activeMembers > 0
      ? Math.round((checkedInMembers / activeMembers) * 100)
      : 0;

  const waitingCount = waitingResult.count ?? 0;
  const promotedCount = promotedResult.count ?? 0;
  const cancelledWaitlistCount =
    cancelledWaitlistResult.count ?? 0;

  // Feedback analytics
  const visibleFeedback = feedback.filter(
    (item) => item.status === "visible"
  );

  const hiddenFeedback = feedback.filter(
    (item) => item.status === "hidden"
  );

  const totalFeedbackRating = visibleFeedback.reduce(
    (sum, item) => sum + item.rating,
    0
  );

  const averageFeedbackRating = visibleFeedback.length
    ? (totalFeedbackRating / visibleFeedback.length).toFixed(1)
    : "—";

  const fiveStarCount = visibleFeedback.filter(
    (item) => item.rating === 5
  ).length;

  const fiveStarPercentage = visibleFeedback.length
    ? Math.round((fiveStarCount / visibleFeedback.length) * 100)
    : 0;

  const ratingDistribution = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count: visibleFeedback.filter(
      (item) => item.rating === rating
    ).length,
  }));

  // Event-wise analytics
  const eventAnalytics = events.map((event) => {
    const eventRegistrations = registrations.filter(
      (registration) =>
        registration.event_id === event.id &&
        registration.status === "active"
    );

    const activeEventMembers = eventRegistrations.flatMap(
      (registration) =>
        registration.team_members.filter(
          (member) => member.status === "active"
        )
    );

    const checkedInEventMembers = activeEventMembers.filter(
      (member) => Boolean(member.checked_in_at)
    ).length;

    const eventReviews = visibleFeedback.filter(
      (item) => item.event_id === event.id
    );

    const eventAverageRating = eventReviews.length
      ? eventReviews.reduce(
          (sum, item) => sum + item.rating,
          0
        ) / eventReviews.length
      : 0;

    const eventAttendance = activeEventMembers.length
      ? Math.round(
          (checkedInEventMembers / activeEventMembers.length) * 100
        )
      : 0;

    return {
      id: event.id,
      title: event.title,
      starts_at: event.starts_at,
      published: event.published,
      registrations: eventRegistrations.length,
      activeMembers: activeEventMembers.length,
      checkedIn: checkedInEventMembers,
      attendance: eventAttendance,
      reviews: eventReviews.length,
      averageRating: eventAverageRating,
    };
  });

  const popularEvents = [...eventAnalytics]
    .sort((a, b) => b.registrations - a.registrations)
    .slice(0, 5);

  const topRatedEvents = [...eventAnalytics]
    .filter((event) => event.reviews > 0)
    .sort((a, b) => b.averageRating - a.averageRating)
    .slice(0, 4);

  // CSV report
  const csvRows = [
    [
      "Event",
      "Status",
      "Event Date",
      "Active Registrations",
      "Active Members",
      "Checked-in Members",
      "Attendance Percentage",
      "Visible Reviews",
      "Average Rating",
    ]
      .map(csvValue)
      .join(","),

    ...eventAnalytics.map((event) =>
      [
        event.title,
        event.published ? "Published" : "Unpublished",
        formatDate(event.starts_at),
        event.registrations,
        event.activeMembers,
        event.checkedIn,
        `${event.attendance}%`,
        event.reviews,
        event.reviews
          ? event.averageRating.toFixed(1)
          : "No ratings",
      ]
        .map(csvValue)
        .join(",")
    ),
  ];

  const csvContent = encodeURIComponent(
    "\uFEFF" + csvRows.join("\r\n")
  );

  const stats = [
    {
      title: "Total Users",
      value: usersResult.error
        ? "—"
        : String(usersResult.data.users.length),
      description: "Registered platform accounts",
    },
    {
      title: "Total Events",
      value: eventResult.error ? "—" : String(events.length),
      description: "All created events",
    },
    {
      title: "Published Events",
      value: publishedResult.error
        ? "—"
        : String(publishedResult.count ?? 0),
      description: "Visible to students",
    },
    {
      title: "Upcoming Events",
      value: eventResult.error ? "—" : String(upcomingEvents),
      description: "Scheduled for the future",
    },
    {
      title: "Ongoing Events",
      value: eventResult.error ? "—" : String(ongoingEvents),
      description: "Currently in progress",
    },
    {
      title: "Registrations",
      value: registrationsResult.error
        ? "—"
        : String(totalRegistrations),
      description: "Active registrations",
    },
    {
      title: "Checked-in Members",
      value: registrationDetailsResult.error
        ? "—"
        : String(checkedInMembers),
      description: `${attendanceRate}% attendance against active attendees`,
    },
    {
      title: "Waiting List",
      value: waitingResult.error ? "—" : String(waitingCount),
      description: "Students waiting for available seats",
    },
    {
      title: "Waitlist Promoted",
      value: promotedResult.error ? "—" : String(promotedCount),
      description: "Successfully promoted entries",
    },
    {
      title: "Waitlist Cancelled",
      value: cancelledWaitlistResult.error
        ? "—"
        : String(cancelledWaitlistCount),
      description: "Cancelled or withdrawn entries",
    },
  ];

  return (
    <EventShell staff={role}>
      <section className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">
            EVENTHUB / ADMINISTRATION
          </p>
          <h1>Admin Dashboard</h1>
          <p>
            Monitor your platform, manage events and track
            registrations, waitlists and attendance from one place.
          </p>
        </div>
      </section>

      {/* Platform overview */}
      <section className="admin-dashboard-section">
        <div className="admin-section-heading">
          <div>
            <h2>Platform Overview</h2>
            <p>Your platform statistics at a glance.</p>
          </div>
        </div>

        <div className="admin-stats-grid">
          {stats.map((stat) => (
            <StatCard key={stat.title} {...stat} />
          ))}
        </div>
      </section>

      {/* Overall attendance */}
      <section className="eh-panel admin-analytics-panel">
        <div className="admin-section-heading">
          <div>
            <h2>Attendance Overview</h2>
            <p>
              Checked-in attendees compared with active attendees.
            </p>
          </div>

          <strong className="admin-attendance-percentage">
            {registrationDetailsResult.error
              ? "—"
              : `${attendanceRate}%`}
          </strong>
        </div>

        <div
          className="admin-attendance-track"
          role="progressbar"
          aria-valuenow={attendanceRate}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Attendance rate"
        >
          <div
            className="admin-attendance-fill"
            style={{
              width: `${
                registrationDetailsResult.error
                  ? 0
                  : attendanceRate
              }%`,
            }}
          />
        </div>

        <div className="admin-attendance-legend">
          <span>
            <i className="admin-legend-dot checked" />
            Checked-in:{" "}
            {registrationDetailsResult.error
              ? "—"
              : checkedInMembers}
          </span>

          <span>
            <i className="admin-legend-dot registered" />
            Active attendees:{" "}
            {registrationDetailsResult.error
              ? "—"
              : activeMembers}
          </span>
        </div>
      </section>

      {/* Event-wise performance */}
      <section className="admin-dashboard-section">
        <div className="admin-section-heading">
          <div>
            <h2>Event-wise Performance</h2>
            <p>
              Compare registrations, attendance and student feedback
              across your events.
            </p>
          </div>

          <a
            href={`data:text/csv;charset=utf-8,${csvContent}`}
            download="eventhub-event-analytics.csv"
            className="eh-button eh-button-secondary"
          >
            Download CSV ↓
          </a>
        </div>

        {eventResult.error || registrationDetailsResult.error ? (
          <div className="eh-panel">
            <p>
              Event performance data is currently unavailable.
            </p>
          </div>
        ) : eventAnalytics.length === 0 ? (
          <div className="eh-panel">
            <p>No events available for analytics yet.</p>
          </div>
        ) : (
          <div className="eh-panel" style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: "760px",
              }}
            >
              <thead>
                <tr style={{ textAlign: "left" }}>
                  {[
                    "Event",
                    "Registrations",
                    "Attendance",
                    "Reviews",
                    "Avg. Rating",
                    "Status",
                  ].map((heading) => (
                    <th
                      key={heading}
                      style={{
                        padding: "14px 12px",
                        borderBottom:
                          "1px solid rgba(255,255,255,0.12)",
                      }}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {eventAnalytics.map((event) => (
                  <tr key={event.id}>
                    <td style={{ padding: "14px 12px" }}>
                      <strong>{event.title}</strong>
                      <small
                        className="eh-muted"
                        style={{
                          display: "block",
                          marginTop: "5px",
                        }}
                      >
                        {formatDate(event.starts_at)}
                      </small>
                    </td>

                    <td style={{ padding: "14px 12px" }}>
                      {event.registrations}
                    </td>

                    <td
                      style={{
                        padding: "14px 12px",
                        minWidth: "150px",
                      }}
                    >
                      <strong>{event.attendance}%</strong>
                      <small
                        className="eh-muted"
                        style={{
                          display: "block",
                          marginTop: "4px",
                        }}
                      >
                        {event.checkedIn}/{event.activeMembers} members
                      </small>

                      <div
                        style={{
                          height: "6px",
                          marginTop: "7px",
                          borderRadius: "20px",
                          background: "rgba(255,255,255,0.08)",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            height: "100%",
                            width: `${event.attendance}%`,
                            background:
                              "linear-gradient(90deg, #8b5cf6, #38bdf8)",
                            borderRadius: "20px",
                          }}
                        />
                      </div>
                    </td>

                    <td style={{ padding: "14px 12px" }}>
                      {event.reviews}
                    </td>

                    <td style={{ padding: "14px 12px" }}>
                      {event.reviews
                        ? `★ ${event.averageRating.toFixed(1)}`
                        : "—"}
                    </td>

                    <td style={{ padding: "14px 12px" }}>
                      {event.published ? "Published" : "Unpublished"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Popular events */}
      <section className="admin-dashboard-section">
        <div className="admin-section-heading">
          <div>
            <h2>Most Popular Events</h2>
            <p>Events ranked by active registrations.</p>
          </div>
        </div>

        <div className="eh-panel">
          {registrationDetailsResult.error ? (
            <p>Event registration data is unavailable.</p>
          ) : popularEvents.length === 0 ? (
            <p>No event data available yet.</p>
          ) : (
            popularEvents.map((event, index) => (
              <div
                key={event.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "16px",
                  padding: "13px 0",
                  borderBottom:
                    index === popularEvents.length - 1
                      ? "none"
                      : "1px solid rgba(255,255,255,0.08)",
                }}
              >
                <div>
                  <strong>
                    {index + 1}. {event.title}
                  </strong>
                  <p
                    className="eh-muted"
                    style={{ marginTop: "5px" }}
                  >
                    {event.registrations} active registrations
                  </p>
                </div>

                <strong>{event.registrations}</strong>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Feedback analytics */}
      <section className="admin-dashboard-section">
        <div className="admin-section-heading">
          <div>
            <h2>Feedback & Student Satisfaction</h2>
            <p>
              Understand how students rate their event experiences.
            </p>
          </div>

          <Link
            href="/admin/feedback"
            className="eh-button eh-button-secondary"
          >
            Manage Reviews →
          </Link>
        </div>

        {feedbackResult.error ? (
          <div className="eh-panel">
            <p>
              Feedback analytics are currently unavailable.
            </p>
          </div>
        ) : (
          <>
            <div className="admin-stats-grid">
              <StatCard
                title="Total Reviews"
                value={String(feedback.length)}
                description="All submitted student reviews"
              />

              <StatCard
                title="Average Rating"
                value={`${averageFeedbackRating} / 5`}
                description="Average of visible reviews"
              />

              <StatCard
                title="Visible Reviews"
                value={String(visibleFeedback.length)}
                description="Currently displayed publicly"
              />

              <StatCard
                title="Hidden Reviews"
                value={String(hiddenFeedback.length)}
                description="Hidden by admin moderation"
              />

              <StatCard
                title="5-Star Reviews"
                value={`${fiveStarPercentage}%`}
                description={`${fiveStarCount} five-star reviews`}
              />
            </div>

            <div
              className="eh-grid"
              style={{ marginTop: "20px" }}
            >
              <section className="eh-panel">
                <h3>Rating Distribution</h3>
                <p className="eh-muted">
                  Breakdown of visible student ratings.
                </p>

                {ratingDistribution.map((item) => {
                  const percentage = visibleFeedback.length
                    ? Math.round(
                        (item.count / visibleFeedback.length) * 100
                      )
                    : 0;

                  return (
                    <div
                      key={item.rating}
                      style={{ marginTop: "14px" }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: "12px",
                          marginBottom: "6px",
                        }}
                      >
                        <strong>{item.rating} ★</strong>
                        <span className="eh-muted">
                          {item.count} ({percentage}%)
                        </span>
                      </div>

                      <div
                        style={{
                          height: "8px",
                          borderRadius: "20px",
                          background: "rgba(255,255,255,0.08)",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            height: "100%",
                            width: `${percentage}%`,
                            borderRadius: "20px",
                            background:
                              "linear-gradient(90deg, #8b5cf6, #38bdf8)",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </section>

              <section className="eh-panel">
                <h3>Top Rated Events</h3>
                <p className="eh-muted">
                  Events ranked by average visible rating.
                </p>

                {!topRatedEvents.length ? (
                  <p style={{ marginTop: "18px" }}>
                    No event ratings available yet.
                  </p>
                ) : (
                  <div style={{ marginTop: "14px" }}>
                    {topRatedEvents.map((item, index) => (
                      <div
                        key={item.id}
                        style={{
                          padding: "12px 0",
                          borderBottom:
                            index === topRatedEvents.length - 1
                              ? "none"
                              : "1px solid rgba(255,255,255,0.08)",
                        }}
                      >
                        <strong>{item.title}</strong>
                        <p
                          style={{
                            color: "#f5c45e",
                            margin: "5px 0",
                          }}
                        >
                          ★ {item.averageRating.toFixed(1)} / 5
                        </p>
                        <small className="eh-muted">
                          {item.reviews} visible reviews
                        </small>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </section>

      {/* Quick actions */}
      <section className="eh-panel admin-quick-actions">
        <div className="admin-section-heading">
          <div>
            <h2>Quick Actions</h2>
            <p>Manage the major activities of your club.</p>
          </div>
        </div>

        <div className="admin-action-grid">
          <Link href="/admin/events" className="admin-action-card">
            <span>01</span>
            <strong>Manage Events</strong>
            <small>
              Create, edit, publish and monitor events
            </small>
            <b>Open Management →</b>
          </Link>

          <Link
            href="/admin/registrations"
            className="admin-action-card"
          >
            <span>02</span>
            <strong>Registration Management</strong>
            <small>
              Monitor registrations, teams and attendance
            </small>
            <b>View Registrations →</b>
          </Link>

          <Link href="/admin/users" className="admin-action-card">
            <span>03</span>
            <strong>User Management</strong>
            <small>
              View users and manage platform roles
            </small>
            <b>Manage Users →</b>
          </Link>

          <Link
            href="/admin/waitlist"
            className="admin-action-card"
          >
            <span>04</span>
            <strong>Waitlist Management</strong>
            <small>
              Monitor waiting entries and promoted registrations
            </small>
            <b>Manage Waitlist →</b>
          </Link>

          <Link
            href="/admin/feedback"
            className="admin-action-card"
          >
            <span>05</span>
            <strong>Feedback & Reviews</strong>
            <small>
              Monitor ratings, student reviews and satisfaction
            </small>
            <b>Manage Feedback →</b>
          </Link>

          <Link href="/check-in" className="admin-action-card">
            <span>06</span>
            <strong>Venue Check-in</strong>
            <small>
              Verify attendee passes and attendance
            </small>
            <b>Open Check-in →</b>
          </Link>

          <Link href="/dashboard" className="admin-action-card">
            <span>07</span>
            <strong>Explore Events</strong>
            <small>
              View the student event experience
            </small>
            <b>View Events →</b>
          </Link>

          <Link href="/organizer" className="admin-action-card">
            <span>08</span>
            <strong>Create Event</strong>
            <small>
              Add a new event to EventHub
            </small>
            <b>Create Now →</b>
          </Link>

          <Link
            href="/admin/reports"
            className="admin-action-card"
          >
            <span>09</span>
            <strong>Reports & Data Export</strong>
            <small>
              View registration, participant, attendance and feedback reports
            </small>
            <b>View Reports →</b>
          </Link>
        </div>
      </section>

      {/* Recent activity */}
      <section className="eh-panel admin-activity-panel">
        <div className="admin-section-heading">
          <div>
            <h2>Recent Activity</h2>
            <p>Latest recorded administrative actions.</p>
          </div>
        </div>

        {activityResult.error ? (
          <p className="admin-muted">
            Activity history is currently unavailable.
          </p>
        ) : !activityResult.data?.length ? (
          <p className="admin-muted">
            No recent activity has been recorded yet.
          </p>
        ) : (
          <div className="admin-activity-list">
            {(
              activityResult.data as unknown as ActivityRow[]
            ).map((item) => {
              const details =
                item.details &&
                typeof item.details === "object" &&
                !Array.isArray(item.details)
                  ? (item.details as Record<string, unknown>)
                  : {};

              const eventTitle =
                typeof details.event_title === "string"
                  ? details.event_title
                  : null;

              return (
                <div
                  className="admin-activity-item"
                  key={item.id}
                >
                  <div className="admin-activity-dot" />

                  <div className="admin-activity-description">
                    <strong>
                      {readableAction(item.action)}
                    </strong>
                    <p>
                      {eventTitle ? `${eventTitle} · ` : ""}
                      {item.actor_email || "System"}
                    </p>
                  </div>

                  <time>
                    {new Date(item.created_at).toLocaleString(
                      "en-IN",
                      {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Kolkata",
                      }
                    )}
                  </time>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </EventShell>
  );
}

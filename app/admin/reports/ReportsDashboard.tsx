
"use client";

import { useMemo, useState } from "react";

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
  events: { title: string } | null;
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
  events: { title: string } | null;
};

type ReportEvent = {
  id: string;
  title: string;
  capacity: number;
  starts_at: string;
};

type Props = {
  registrations: ReportRegistration[];
  feedback: ReportFeedback[];
  events: ReportEvent[];
};

type ReportType =
  | "registrations"
  | "participants"
  | "attendance"
  | "feedback";

type TableRow = Record<string, string | number>;

function formatDate(value: string | null) {
  if (!value) return "—";

  return (
    new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }).format(new Date(value)) + " IST"
  );
}

function isActive(registration: ReportRegistration) {
  return (
    registration.status === "active" &&
    !registration.cancelled_at
  );
}

function getAttendanceStatus(member: ReportMember) {
  if (member.status !== "active") return "Inactive";

  if (member.checked_in_at) return "Checked-in";

  if (member.manual_absence) return "Absent";

  return "Pending";
}

function downloadCsv(
  filename: string,
  headers: string[],
  rows: string[][]
) {
  const escapeCsv = (value: string) =>
    `"${String(value ?? "").replace(/"/g, '""')}"`;

  const csv = [
    headers.map(escapeCsv).join(","),
    ...rows.map((row) => row.map(escapeCsv).join(",")),
  ].join("\r\n");

  const blob = new Blob(
    ["\uFEFF" + csv],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}

export function ReportsDashboard({
  registrations,
  feedback,
  events,
}: Props) {
  const [report, setReport] = useState<ReportType>("registrations");
  const [eventFilter, setEventFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const activeRegistrations = useMemo(
    () => registrations.filter(isActive),
    [registrations]
  );

  const activeMembers = useMemo(
    () =>
      activeRegistrations.flatMap((registration) =>
        (registration.team_members ?? []).filter(
          (member) => member.status === "active"
        ).map((member) => ({
          ...member,
          event_id: registration.event_id,
          event_title:
            registration.events?.title ?? "Unknown event",
          team_name: registration.team_name,
          registration_id: registration.id,
          registered_at: registration.created_at,
        }))
      ),
    [activeRegistrations]
  );

  const filteredRegistrations = useMemo(
    () =>
      registrations.filter((registration) => {
        const matchesEvent =
          eventFilter === "all" ||
          registration.event_id === eventFilter;

        const date = registration.created_at.slice(0, 10);

        const matchesFrom = !fromDate || date >= fromDate;
        const matchesTo = !toDate || date <= toDate;

        return matchesEvent && matchesFrom && matchesTo;
      }),
    [registrations, eventFilter, fromDate, toDate]
  );

  const filteredMembers = useMemo(
    () =>
      activeMembers.filter((member) => {
        const matchesEvent =
          eventFilter === "all" ||
          member.event_id === eventFilter;

        const date = member.registered_at.slice(0, 10);

        const matchesFrom = !fromDate || date >= fromDate;
        const matchesTo = !toDate || date <= toDate;

        return matchesEvent && matchesFrom && matchesTo;
      }),
    [activeMembers, eventFilter, fromDate, toDate]
  );

  const filteredFeedback = useMemo(
    () =>
      feedback.filter((item) => {
        const matchesEvent =
          eventFilter === "all" ||
          item.event_id === eventFilter;

        const date = item.created_at.slice(0, 10);

        const matchesFrom = !fromDate || date >= fromDate;
        const matchesTo = !toDate || date <= toDate;

        return matchesEvent && matchesFrom && matchesTo;
      }),
    [feedback, eventFilter, fromDate, toDate]
  );

  const attendanceStats = useMemo(() => {
    const eventMembers = filteredMembers;

    return events
      .filter(
        (event) =>
          eventFilter === "all" || event.id === eventFilter
      )
      .map((event) => {
        const members = eventMembers.filter(
          (member) => member.event_id === event.id
        );

        const checkedIn = members.filter(
          (member) => Boolean(member.checked_in_at)
        ).length;

        const absent = members.filter(
          (member) => member.manual_absence &&
            !member.checked_in_at
        ).length;

        const pending = members.length - checkedIn - absent;

        return {
          id: event.id,
          title: event.title,
          participants: members.length,
          checkedIn,
          absent,
          pending,
          percentage: members.length
            ? Math.round((checkedIn / members.length) * 100)
            : 0,
        };
      })
      .filter((event) => event.participants > 0);
  }, [events, filteredMembers, eventFilter]);

  const summary = useMemo(() => {
    const checkedIn = filteredMembers.filter(
      (member) => Boolean(member.checked_in_at)
    ).length;

    const absent = filteredMembers.filter(
      (member) =>
        member.manual_absence && !member.checked_in_at
    ).length;

    const visibleFeedback = filteredFeedback.filter(
      (item) => item.status === "visible"
    );

    const averageRating = visibleFeedback.length
      ? (
          visibleFeedback.reduce(
            (sum, item) => sum + item.rating,
            0
          ) / visibleFeedback.length
        ).toFixed(1)
      : "—";

    return {
      registrations: filteredRegistrations.length,
      active: filteredRegistrations.filter(isActive).length,
      cancelled: filteredRegistrations.filter(
        (item) => !isActive(item)
      ).length,
      participants: filteredMembers.length,
      checkedIn,
      absent,
      pending: filteredMembers.length - checkedIn - absent,
      feedback: filteredFeedback.length,
      averageRating,
    };
  }, [
    filteredRegistrations,
    filteredMembers,
    filteredFeedback,
  ]);

  const registrationRows: TableRow[] = filteredRegistrations.map(
    (item) => ({
      team: item.team_name,
      event: item.events?.title ?? "Unknown event",
      leader: item.leader_name ?? "—",
      email: item.leader_email ?? "—",
      phone: item.leader_phone ?? "—",
      participants: (item.team_members ?? []).filter(
        (member) => member.status === "active"
      ).length,
      status: isActive(item) ? "Active" : "Cancelled",
      registered: formatDate(item.created_at),
    })
  );

  const participantRows: TableRow[] = filteredMembers.map(
    (member) => ({
      name: member.name,
      email: member.email,
      event: member.event_title,
      team: member.team_name,
      department: member.department ?? "—",
      year: member.year ?? "—",
      role: member.is_leader ? "Team Leader" : "Member",
      attendance: getAttendanceStatus(member),
      registered: formatDate(member.registered_at),
    })
  );

  const attendanceRows: TableRow[] = attendanceStats.map(
    (item) => ({
      event: item.title,
      participants: item.participants,
      checkedIn: item.checkedIn,
      absent: item.absent,
      pending: item.pending,
      percentage: `${item.percentage}%`,
    })
  );

  const feedbackRows: TableRow[] = filteredFeedback.map(
    (item) => ({
      event: item.events?.title ?? "Unknown event",
      rating: `${item.rating}/5`,
      review: item.review,
      reviewer:
        item.show_name && item.display_name
          ? item.display_name
          : "Anonymous",
      visibility: item.status,
      submitted: formatDate(item.created_at),
    })
  );

  const reportData: Record<
    ReportType,
    { title: string; rows: TableRow[]; filename: string }
  > = {
    registrations: {
      title: "Registration Report",
      rows: registrationRows,
      filename: "eventhub-registrations.csv",
    },
    participants: {
      title: "Participant Report",
      rows: participantRows,
      filename: "eventhub-participants.csv",
    },
    attendance: {
      title: "Attendance Report",
      rows: attendanceRows,
      filename: "eventhub-attendance.csv",
    },
    feedback: {
      title: "Feedback Report",
      rows: feedbackRows,
      filename: "eventhub-feedback.csv",
    },
  };

  const currentReport = reportData[report];
  const columns = currentReport.rows.length
    ? Object.keys(currentReport.rows[0])
    : [];

  function exportReport() {
    const headers = columns.map((column) =>
      column.charAt(0).toUpperCase() + column.slice(1)
    );

    const rows = currentReport.rows.map((row) =>
      columns.map((column) => String(row[column] ?? ""))
    );

    downloadCsv(currentReport.filename, headers, rows);
  }

  function resetFilters() {
    setEventFilter("all");
    setFromDate("");
    setToDate("");
  }

  return (
    <div>
      <div className="eh-page-heading">
        <p className="eh-category">
          EVENTHUB / ADMINISTRATION
        </p>
        <h1>Reports & Data Export</h1>
        <p>
          Review event registrations, individual participants,
          attendance and student feedback.
        </p>
      </div>

      <section className="eh-stats-grid">
        <div className="eh-panel">
          <p>Total registrations</p>
          <h2>{summary.registrations}</h2>
        </div>

        <div className="eh-panel">
          <p>Active registrations</p>
          <h2>{summary.active}</h2>
        </div>

        <div className="eh-panel">
          <p>Total participants</p>
          <h2>{summary.participants}</h2>
        </div>

        <div className="eh-panel">
          <p>Checked-in participants</p>
          <h2>{summary.checkedIn}</h2>
        </div>

        <div className="eh-panel">
          <p>Pending attendance</p>
          <h2>{summary.pending}</h2>
        </div>

        <div className="eh-panel">
          <p>Visible feedback average</p>
          <h2>{summary.averageRating}/5</h2>
        </div>
      </section>

      <section className="eh-section">
        <div className="eh-section-heading">
          <div>
            <p className="eh-category">REPORT FILTERS</p>
            <h2>Choose your data</h2>
          </div>
        </div>

        <div
          className="eh-panel"
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "14px",
            alignItems: "end",
          }}
        >
          <label>
            <span className="eh-muted">Event</span>
            <select
              className="eh-input"
              value={eventFilter}
              onChange={(event) =>
                setEventFilter(event.target.value)
              }
            >
              <option value="all">All events</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="eh-muted">From date</span>
            <input
              className="eh-input"
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(event) =>
                setFromDate(event.target.value)
              }
            />
          </label>

          <label>
            <span className="eh-muted">To date</span>
            <input
              className="eh-input"
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(event) =>
                setToDate(event.target.value)
              }
            />
          </label>

          <button
            type="button"
            className="eh-button eh-button-secondary"
            onClick={resetFilters}
          >
            Reset filters
          </button>
        </div>
      </section>

      <section className="eh-section">
        <div className="eh-section-heading">
          <div>
            <p className="eh-category">DATA EXPORT</p>
            <h2>Available reports</h2>
            <p className="eh-muted">
              Select a report to view its data and download a CSV file.
            </p>
          </div>

          <button
            type="button"
            className="eh-button"
            onClick={exportReport}
            disabled={currentReport.rows.length === 0}
          >
            Download CSV
          </button>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "10px",
            marginBottom: "18px",
          }}
        >
          {([
            ["registrations", "Registrations"],
            ["participants", "Participant list"],
            ["attendance", "Attendance"],
            ["feedback", "Feedback"],
          ] as [ReportType, string][]).map(([value, label]) => (
            <button
              type="button"
              key={value}
              className={
                report === value
                  ? "eh-button"
                  : "eh-button eh-button-secondary"
              }
              aria-pressed={report === value}
              onClick={() => setReport(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="eh-panel">
          <div className="eh-section-heading">
            <div>
              <h2>{currentReport.title}</h2>
              <p className="eh-muted">
                {currentReport.rows.length} records found
              </p>
            </div>
          </div>

          {currentReport.rows.length === 0 ? (
            <div style={{ padding: "24px 0" }}>
              <h3>No report data found</h3>
              <p className="eh-muted">
                Try changing the selected event or date range.
              </p>
            </div>
          ) : (
            <div className="eh-table-wrap">
              <table className="eh-table">
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th key={column}>
                        {column.charAt(0).toUpperCase() +
                          column.slice(1)}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {currentReport.rows.map((row, index) => (
                    <tr key={index}>
                      {columns.map((column) => (
                        <td key={column}>
                          {String(row[column] ?? "—")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {report === "attendance" && (
        <section className="eh-section">
          <div className="eh-section-heading">
            <div>
              <p className="eh-category">ATTENDANCE OVERVIEW</p>
              <h2>Event-wise attendance</h2>
            </div>
          </div>

          <div className="eh-grid">
            {attendanceStats.map((event) => (
              <div className="eh-panel" key={event.id}>
                <h3>{event.title}</h3>

                <h2>{event.percentage}%</h2>

                <div
                  style={{
                    height: "8px",
                    borderRadius: "20px",
                    background: "rgba(255,255,255,0.1)",
                    overflow: "hidden",
                    margin: "12px 0",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${event.percentage}%`,
                      background:
                        "linear-gradient(90deg, #7667ff, #35b8e8)",
                      borderRadius: "20px",
                    }}
                  />
                </div>

                <p className="eh-muted">
                  {event.checkedIn} checked-in · {event.absent} absent
                  · {event.pending} pending
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

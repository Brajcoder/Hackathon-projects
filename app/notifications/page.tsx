import Link from "next/link";
import { EventShell } from "@/app/components/EventShell";
import { requireStudent } from "@/lib/events";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "./actions";

export const dynamic = "force-dynamic";

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function safeInternalLink(value: string | null) {
  if (!value) return null;

  // Only allow internal application paths.
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return null;
  }

  return value;
}

function safeNotificationType(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9_-]/g, "");
}

export default async function NotificationsPage() {
  const { supabase, user } = await requireStudent("/notifications");

  const { data, error } = await supabase
    .from("notifications")
    .select("id,title,message,type,link,read_at,created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  const notifications = (data ?? []) as Notification[];

  const unreadCount = notifications.filter(
    (item) => !item.read_at
  ).length;

  return (
    <EventShell signedIn>
      <section className="notification-page">
        <div className="notification-heading">
          <div>
            <p className="admin-eyebrow">
              EVENTHUB / YOUR UPDATES
            </p>

            <h1>Notifications</h1>

            <p>
              Stay updated with your registrations and event changes.
            </p>

            {!error && (
              <p className="notification-message">
                {unreadCount} unread notification
                {unreadCount !== 1 ? "s" : ""}
              </p>
            )}
          </div>

          {unreadCount > 0 && (
            <form action={markAllNotificationsRead}>
              <button className="eh-button" type="submit">
                Mark all as read
              </button>
            </form>
          )}
        </div>

        {error ? (
          <section className="eh-panel">
            <p className="eh-notice" role="alert">
              Notifications couldn&apos;t load. Please refresh the page.
            </p>
          </section>
        ) : notifications.length === 0 ? (
          <section className="eh-panel notification-empty">
            <div
              className="notification-empty-icon"
              aria-hidden="true"
            >
              ✦
            </div>

            <h2>You&apos;re all caught up!</h2>

            <p>
              Registration confirmations and important event updates
              will appear here.
            </p>

            <Link href="/dashboard" className="eh-button">
              Explore events
            </Link>
          </section>
        ) : (
          <div className="notification-list">
            {notifications.map((item) => {
              const notificationLink = safeInternalLink(item.link);

              return (
                <article
                  className={`eh-panel notification-item ${
                    item.read_at ? "is-read" : "is-unread"
                  }`}
                  key={item.id}
                >
                  <div className="notification-item-top">
                    <div className="notification-title-wrap">
                      <span
                        className={`notification-type-dot type-${safeNotificationType(
                          item.type
                        )}`}
                      />

                      <h2>{item.title}</h2>

                      {!item.read_at && (
                        <span className="notification-new">
                          NEW
                        </span>
                      )}
                    </div>

                    <time dateTime={item.created_at}>
                      {formatDate(item.created_at)}
                    </time>
                  </div>

                  <p className="notification-message">
                    {item.message}
                  </p>

                  <div className="notification-item-actions">
                    {notificationLink && (
                      <Link
                        href={notificationLink}
                        className="notification-link"
                      >
                        View details →
                      </Link>
                    )}

                    {!item.read_at && (
                      <form action={markNotificationRead}>
                        <input
                          type="hidden"
                          name="id"
                          value={item.id}
                        />

                        <button
                          className="notification-read-button"
                          type="submit"
                        >
                          Mark as read
                        </button>
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </EventShell>
  );
}
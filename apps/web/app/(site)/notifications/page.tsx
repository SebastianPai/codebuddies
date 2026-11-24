"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { RefreshCcw } from "lucide-react";
import { api } from "../../../utils/api";
import {
  GamificationEmpty,
  GamificationError,
  GamificationSkeleton,
} from "../../../components/gamification/GamificationState";
import { getNotificationIcon } from "../../../components/notifications/notificationIcons";
import { useGlobalNotifications } from "../../../components/notifications/GlobalNotificationsProvider";
import { useTranslation } from "../../../src/i18n/useTranslation";

type NotificationItem = {
  id: string;
  title: string;
  body: string | null;
  readAt: string | null;
  createdAt: string;
  category: string;
  priority: string;
  icon: string;
  link?: string | null;
  actionLabel?: string | null;
  relativeTime: string;
  read: boolean;
};

export default function NotificationsPage() {
  const t = useTranslation();
  const { resetUnread } = useGlobalNotifications();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<{ items: NotificationItem[]; unreadCount: number }>(
        "/notifications",
      );
      setItems(data.items);
      setUnreadCount(data.unreadCount);
      resetUnread();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("site.notificationsLoadError"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(items.map((item) => item.category))).sort(),
    [items],
  );
  const filtered = category ? items.filter((item) => item.category === category) : items;

  // Los avisos con el mismo título (por ejemplo "Tu racha de 2 días está en
  // riesgo" varias veces) se muestran una sola vez, el más reciente, con la
  // cantidad de repeticiones.
  const grouped = useMemo(() => {
    const seen = new Map<string, { item: NotificationItem; repeats: number }>();
    for (const item of filtered) {
      const key = `${item.category}|${item.title}`;
      const current = seen.get(key);
      if (current) current.repeats += 1;
      else seen.set(key, { item, repeats: 0 });
    }
    return [...seen.values()];
  }, [filtered]);

  // La API manda categorías en español o en inglés y en mayúsculas
  // ("MISIONES", "ACHIEVEMENTS"): se muestran traducidas.
  const categoryLabel = (value: string) => {
    const key = `site.notificationCategory.${value.toUpperCase()}`;
    const label = t(key);
    return label === key ? value.charAt(0) + value.slice(1).toLowerCase() : label;
  };

  const markAllRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      await load();
    } catch {
      toast.error(t("common.unexpectedError"));
    }
  };

  const markRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      await load();
    } catch {
      toast.error(t("common.unexpectedError"));
    }
  };

  if (loading) return <GamificationSkeleton />;
  if (error) return <GamificationError message={error} onRetry={() => void load()} />;

  return (
    <div className="py-8 text-[rgb(var(--text))]">
      <section>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]">{t("site.notificationsTitle")}</h1>
            <p className="mt-2 text-sm text-[rgb(var(--secondary-text))]">
              {t("site.notificationsDescription")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void load()}
              className="inline-flex items-center gap-2 rounded-full border border-[rgb(var(--border))] px-4 py-2.5 text-sm font-semibold"
            >
              <RefreshCcw size={16} />
              {t("common.refresh")}
            </button>
            <button
              onClick={() => void markAllRead()}
              className="rounded-full bg-[rgb(var(--button))] px-4 py-2.5 text-sm font-bold text-[rgb(var(--button-text))]"
            >
              {t("site.markAllRead", { count: unreadCount })}
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <FilterButton active={!category} label={t("common.all")} onClick={() => setCategory("")} />
          {categories.map((item) => (
            <FilterButton
              key={item}
              active={category === item}
              label={categoryLabel(item)}
              onClick={() => setCategory(item)}
            />
          ))}
        </div>
      </section>

      <section className="mt-6">
        {grouped.length ? (
          <ol className="divide-y divide-[rgb(var(--border)/0.6)] overflow-hidden rounded-2xl bg-[rgb(var(--card))] ring-1 ring-[rgb(var(--border)/0.7)]">
            {grouped.map(({ item, repeats }) => (
              <li key={item.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
                <button
                  type="button"
                  onClick={() => void markRead(item.id)}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--primary))]"
                  aria-label={t("site.markNotificationAsRead", { title: item.title })}
                >
                  <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[rgb(var(--background))] text-[rgb(var(--text))]">
                    {getNotificationIcon(item.icon)}
                    {!item.read && (
                      <span
                        aria-hidden="true"
                        className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[rgb(var(--primary))] ring-2 ring-[rgb(var(--card))]"
                      />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className={`block ${item.read ? "font-medium text-[rgb(var(--text)/0.85)]" : "font-bold"}`}>
                      {item.title}
                    </span>
                    {item.body ? <span className="mt-0.5 block text-sm text-[rgb(var(--secondary-text))]">{item.body}</span> : null}
                    <span className="mt-1 block text-xs text-[rgb(var(--secondary-text))]">
                      {categoryLabel(item.category)} · {item.relativeTime}
                      {repeats > 0 && <> · {t("site.notificationRepeats", { count: repeats })}</>}
                    </span>
                  </span>
                </button>
                {item.link ? (
                  <Link
                    href={item.link}
                    className="self-start rounded-full border border-[rgb(var(--border))] px-4 py-2 text-sm font-semibold transition-colors hover:border-[rgb(var(--text)/0.5)] md:self-center"
                  >
                    {item.actionLabel ?? t("site.openAction")}
                  </Link>
                ) : null}
              </li>
            ))}
          </ol>
        ) : (
          <GamificationEmpty
            title={t("site.noNotificationsTitle")}
            description={t("site.noNotificationsDescription")}
          />
        )}
      </section>
    </div>
  );
}

function FilterButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
        active
          ? "bg-[rgb(var(--text))] text-[rgb(var(--background))]"
          : "text-[rgb(var(--secondary-text))] hover:bg-[rgb(var(--text)/0.08)] hover:text-[rgb(var(--text))]"
      }`}
    >
      {label}
    </button>
  );
}

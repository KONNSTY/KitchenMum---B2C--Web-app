"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Bell } from "lucide-react";
import type { User } from "firebase/auth";
import { useLanguage } from "@/components/language";
import { apiRequest } from "@/lib/api";

type Notification = {
  event_id: string;
  title: string;
  body: string;
  created_at: string;
};

function NotificationFeed({ user, headingId }: { user: User; headingId: string }) {
  const { language, t } = useLanguage();
  const [items, setItems] = useState<Notification[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<Notification[]>(user, "v1/notifications", { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setItems(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [user, attempt]);

  const format = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
  return (
    <>
      <h2 id={headingId}>{t("Benachrichtigungen")}</h2>
      {failed ? (
        <>
          <p role="alert">{t("Benachrichtigungen konnten nicht geladen werden.")}</p>
          <button type="button" className="btn-secondary" onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}>{t("Erneut versuchen")}</button>
        </>
      ) : items === null ? (
        <p role="status">{t("Benachrichtigungen werden geladen …")}</p>
      ) : items.length === 0 ? (
        <p role="status">{t("Du hast noch keine Benachrichtigungen.")}</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.event_id}>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              <time dateTime={item.created_at}>{format.format(new Date(item.created_at))}</time>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function NotificationBell({ user }: { user: User }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const headingId = useId();

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !wrapper.current?.contains(event.target)) setOpen(false);
    }
    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      setOpen(false);
      if (wrapper.current?.contains(document.activeElement)) trigger.current?.focus();
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [open]);

  return (
    <div className="notification-bell" ref={wrapper}>
      <button
        ref={trigger}
        type="button"
        className="icon-button"
        aria-label={t("Benachrichtigungen")}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        <Bell size={17} aria-hidden="true" />
      </button>
      <section className="notification-panel" id={panelId} aria-labelledby={headingId} hidden={!open} tabIndex={0}>
        {open && <NotificationFeed user={user} headingId={headingId} />}
      </section>
    </div>
  );
}

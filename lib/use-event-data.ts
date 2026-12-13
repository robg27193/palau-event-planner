"use client";

import { useCallback, useEffect, useState } from "react";
import {
  supabase,
  type Contribution,
  type Contributor,
  type Group,
  type LineItem,
  type PlannedEvent,
} from "./supabase";
import { useRequireUser } from "./use-require-user";

export type EventData = {
  event: PlannedEvent;
  items: LineItem[];
  contributions: Contribution[];
  contributors: Contributor[];
  groups: Group[];
};

// Loads one event plus everything the event pages need, and lets a page reload it
// after a change.
export function useEventData(eventId: string) {
  const user = useRequireUser();
  const [data, setData] = useState<EventData | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [ev, items, contribs, people, groups] = await Promise.all([
      supabase.from("events").select("*").eq("id", eventId).maybeSingle(),
      supabase.from("line_items").select("*").eq("event_id", eventId).order("created_at"),
      supabase.from("contributions").select("*").eq("event_id", eventId).order("created_at"),
      supabase.from("contributors").select("*").order("name"),
      supabase.from("groups").select("*").order("name"),
    ]);
    const failed = [ev, items, contribs, people, groups].find((r) => r.error);
    if (failed?.error) {
      setError(failed.error.message);
      return;
    }
    if (!ev.data) {
      setError("This event doesn't exist, or it belongs to another organizer.");
      return;
    }
    setError("");
    setData({
      event: ev.data as PlannedEvent,
      items: (items.data ?? []) as LineItem[],
      contributions: (contribs.data ?? []) as Contribution[],
      contributors: (people.data ?? []) as Contributor[],
      groups: (groups.data ?? []) as Group[],
    });
  }, [eventId]);

  useEffect(() => {
    if (!user) return;
    // Fetching data when the page opens is the intended side effect here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [user, load]);

  // People and groups can be added elsewhere (another tab, the People page,
  // another organizer's device). Reload just those lists whenever the page
  // comes back into view, so pick-lists stay current without touching any
  // budget numbers being edited.
  useEffect(() => {
    if (!user) return;
    async function refreshPeople() {
      if (document.visibilityState !== "visible") return;
      const [people, groups] = await Promise.all([
        supabase.from("contributors").select("*").order("name"),
        supabase.from("groups").select("*").order("name"),
      ]);
      if (people.error || groups.error) return;
      setData(
        (d) =>
          d && {
            ...d,
            contributors: people.data as Contributor[],
            groups: groups.data as Group[],
          },
      );
    }
    window.addEventListener("focus", refreshPeople);
    document.addEventListener("visibilitychange", refreshPeople);
    return () => {
      window.removeEventListener("focus", refreshPeople);
      document.removeEventListener("visibilitychange", refreshPeople);
    };
  }, [user]);

  return { user, data, setData, error, reload: load };
}

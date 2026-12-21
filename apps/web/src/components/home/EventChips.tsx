"use client";

import { Briefcase, Baby, Sprout, Armchair, Accessibility, GraduationCap, HeartCrack, Home, Store, Stethoscope, Heart } from "lucide-react";
import { EVENT_IDS, type EventId } from "@/lib/lifeEvent";
import { useT } from "@/lib/i18n";

const ICON: Record<EventId, typeof Baby> = {
  job_loss: Briefcase, new_baby: Baby, farming: Sprout, senior: Armchair, disability: Accessibility, student: GraduationCap,
  widow: HeartCrack, housing: Home, business: Store, illness: Stethoscope, marriage: Heart,
};

/** The life events the app supports (src/lib/lifeEvent.ts), in the chosen language. */
export function EventChips() {
  const t = useT();
  return (
    <ul className="flex flex-wrap gap-1.5">
      {EVENT_IDS.map((id) => {
        const Icon = ICON[id];
        return (
          <li key={id} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 text-[13px] text-slate-700">
            <Icon className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />{t[`ev_${id}`]}
          </li>
        );
      })}
    </ul>
  );
}

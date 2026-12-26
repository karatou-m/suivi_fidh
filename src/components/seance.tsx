import Link from "next/link";
import { formatDate, formatDuree } from "@/lib/dates";
import { TYPE } from "@/lib/libelles";
import type { Seance } from "@/lib/types";
import { EtiquetteMaitrise, NomPassage } from "./ui";

export function LigneSeance({ seance: s }: { seance: Seance }) {
  return (
    <li className="border-t border-ligne first:border-t-0">
      <Link href={`/seances/${s.id}`} className="flex items-start justify-between gap-3 py-3 hover:underline">
        <span className="min-w-0">
          <NomPassage passage={s} />
          <span className="mt-0.5 block text-sm text-doux">
            {formatDate(s.date)} · {TYPE[s.type]} · {formatDuree(s.duration_minutes)} · {s.errors} erreur{s.errors > 1 ? "s" : ""}
          </span>
        </span>
        <EtiquetteMaitrise maitrise={s.mastery} />
      </Link>
    </li>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LIENS = [
  { href: "/", nom: "Accueil", trace: "M4 11 12 4l8 7v9h-5v-6H9v6H4z" },
  { href: "/planning", nom: "Planning", trace: "M5 6h14v14H5zM5 10h14M9 4v4M15 4v4" },
  { href: "/sourates", nom: "Sourates", trace: "M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14" },
  { href: "/seances", nom: "Séances", trace: "M6 4h12v16H6zM9 9h6M9 13h6M9 17h3" },
  { href: "/statistiques", nom: "Bilan", trace: "M5 20V11M12 20V4M19 20v-6" },
  { href: "/profil", nom: "Profil", trace: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-6 8-6s7 2 8 6" },
];

export function Navigation() {
  const chemin = usePathname();
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-ligne bg-page pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-52 md:border-t-0 md:border-r md:p-4"
    >
      <p className="mb-6 hidden px-3 pt-2 font-titre text-xl font-semibold text-sapin md:block">Suivi Hifdh</p>
      <ul className="mx-auto grid max-w-xl grid-cols-6 md:grid-cols-1 md:gap-1">
        {LIENS.map(({ href, nom, trace }) => {
          const actif = href === "/" ? chemin === "/" : chemin.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={actif ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[0.6875rem] md:min-h-11 md:flex-row md:justify-start md:gap-3 md:rounded-lg md:px-3 md:text-base ${
                  actif ? "font-semibold text-sapin md:bg-mousse" : "text-doux hover:text-sapin"
                }`}
              >
                <svg viewBox="0 0 24 24" className="size-6 md:size-5" fill="none" stroke="currentColor" strokeWidth={actif ? 2 : 1.5} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
                  <path d={trace} />
                </svg>
                {nom}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

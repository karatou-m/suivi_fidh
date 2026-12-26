/** Dates au format AAAA-MM-JJ, manipulées sans heure pour éviter les décalages. */
export function aujourdhui(fuseau: string, maintenant = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: fuseau,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(maintenant);
}

export function ajouterJours(date: string, jours: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + jours);
  return d.toISOString().slice(0, 10);
}

/** Lundi de la semaine contenant la date. */
export function lundi(date: string): string {
  const jour = new Date(`${date}T00:00:00Z`).getUTCDay();
  return ajouterJours(date, -((jour + 6) % 7));
}

export function formatDate(date: string, options?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("fr-FR", {
    ...(options ?? { weekday: "short", day: "numeric", month: "short" }),
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function formatDuree(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const reste = minutes % 60;
  return `${Math.floor(minutes / 60)} h${reste ? ` ${String(reste).padStart(2, "0")}` : ""}`;
}

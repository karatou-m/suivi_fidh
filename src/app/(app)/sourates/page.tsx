import type { Metadata } from "next";
import { ListeSourates } from "@/components/liste-sourates";
import { Titre } from "@/components/ui";
import { lireVersets } from "@/lib/donnees";
import { bilanSourates } from "@/lib/plan";

export const metadata: Metadata = { title: "Sourates" };

export default async function PageSourates() {
  return (
    <>
      <Titre sous="Les 114 sourates, dans l’ordre du Coran.">Sourates</Titre>
      <ListeSourates bilans={bilanSourates(await lireVersets())} />
    </>
  );
}

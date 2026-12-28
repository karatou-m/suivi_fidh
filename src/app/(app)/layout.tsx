import { redirect } from "next/navigation";
import { Navigation } from "@/components/navigation";
import { lireProfil } from "@/lib/donnees";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  if (!(await lireProfil()).known_confirmed_on) redirect("/demarrage");
  return (
    <>
      <Navigation />
      <main className="px-4 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12 md:pl-60">
        <div className="mx-auto max-w-3xl">{children}</div>
      </main>
    </>
  );
}

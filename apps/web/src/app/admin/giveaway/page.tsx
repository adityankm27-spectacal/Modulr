import { AdminSection, EmptyState } from "@/components/admin/admin-ui";
import { adminMetadata } from "@/lib/admin/metadata";
import { pluralize } from "@/lib/format";
import { GIVEAWAY, giveawayOpen } from "@/lib/giveaway";
import { getGiveawayEntrants } from "@/lib/giveaway-queries";

export const generateMetadata = adminMetadata("Giveaway");

const registeredAt = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export default async function AdminGiveawayPage() {
  const entrants = await getGiveawayEntrants();
  const open = giveawayOpen();

  return (
    <>
      <h1 className="text-3xl">Giveaway</h1>
      <AdminSection
        title={`Christmas draw · ₹${GIVEAWAY.prizeRupees}`}
        description={`${pluralize(entrants.length, "student")} registered. ${
          open
            ? `Registrations close at the end of ${GIVEAWAY.closesLabel} (India time).`
            : "Registrations are closed: pick the winner from this list."
        }`}
      >
        {entrants.length === 0 ? (
          <EmptyState>No one has registered yet.</EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-2xl border-2 bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b-2 bg-muted/50 text-xs font-extrabold text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">College</th>
                  <th className="px-4 py-3">Branch · Sem</th>
                  <th className="px-4 py-3">Registered</th>
                </tr>
              </thead>
              <tbody>
                {entrants.map((e, i) => (
                  <tr key={e.userId} className="border-b last:border-b-0">
                    <td className="px-4 py-3 font-mono text-muted-foreground">{i + 1}</td>
                    <td className="px-4 py-3 font-bold">{e.name ?? "—"}</td>
                    <td className="px-4 py-3">
                      {e.email ? (
                        <a href={`mailto:${e.email}`} className="underline underline-offset-2">
                          {e.email}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3">{e.college ?? "—"}</td>
                    <td className="px-4 py-3">
                      {e.branch ?? "—"}
                      {e.semester ? ` · ${e.semester}` : ""}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                      {registeredAt.format(new Date(e.registeredAt))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminSection>
    </>
  );
}

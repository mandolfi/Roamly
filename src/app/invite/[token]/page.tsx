import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { Button, Card } from "@/components/ui";
import { requireUser } from "@/server/session";
import { getStore } from "@/server/store";
import { hashToken } from "@/app/account/actions";

async function accept(token: string) {
  "use server";
  const user = await requireUser(`/invite/${token}`);
  const store = await getStore();
  if (await store.householdIdForUser(user.id)) redirect(`/invite/${token}`);
  const hid = await store.acceptInvite(await hashToken(token), user.id);
  redirect(hid ? "/year" : `/invite/${token}?errore=1`);
}

export default async function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ errore?: string }> }) {
  const { token } = await params;
  const { errore } = await searchParams;
  const user = await requireUser(`/invite/${token}`);
  const own = await (await getStore()).householdIdForUser(user.id);
  return (
    <Shell>
      <div className="mx-auto max-w-md px-4 py-10">
        <Card className="p-6 text-sm">
          <h1 className="text-xl font-extrabold">Invito in famiglia</h1>
          {errore ? <p className="mt-2">Il link non è valido o è scaduto. Chiedi un nuovo invito.</p> : (
            <>
              <p className="mt-2">Entrando, vedrai e modificherai gli stessi piani di viaggio di chi ti ha invitato.</p>
              {own
                ? <p className="mt-2 text-muted">Questo account ha già una famiglia sua. Per unirti a questa, entra con un altro account Google oppure elimina prima la tua famiglia dalla pagina Account.</p>
                : <form action={accept.bind(null, token)} className="mt-4"><Button variant="primary">Unisciti</Button></form>}
            </>
          )}
          <Link href="/year" className="mt-4 inline-block text-blue2 underline">Torna al planner</Link>
        </Card>
      </div>
    </Shell>
  );
}

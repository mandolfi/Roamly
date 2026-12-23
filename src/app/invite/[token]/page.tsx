import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { Button, Card } from "@/components/ui";
import { requireUser } from "@/server/session";
import { getStore } from "@/server/store";
import { hashToken } from "@/app/account/actions";
import { getT } from "@/i18n";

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
  const { t } = await getT();
  const own = await (await getStore()).householdIdForUser(user.id);
  return (
    <Shell>
      <div className="mx-auto max-w-md px-4 py-10">
        <Card className="p-6 text-sm">
          <h1 className="text-xl font-extrabold">{t("Invitation to the family")}</h1>
          {errore ? <p className="mt-2">{t("The link is not valid or has expired. Ask for a new invitation.")}</p> : (
            <>
              <p className="mt-2">{t("By joining you will see and edit the same travel plans as the person who invited you.")}</p>
              {own
                ? <p className="mt-2 text-muted">{t("This account already has its own family. To join this one, sign in with another Google account or first delete your family from the Account page.")}</p>
                : <form action={accept.bind(null, token)} className="mt-4"><Button variant="primary">{t("Join")}</Button></form>}
            </>
          )}
          <Link href="/year" className="mt-4 inline-block text-blue2 underline">{t("Back to the planner")}</Link>
        </Card>
      </div>
    </Shell>
  );
}

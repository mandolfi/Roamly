import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { Button, Card, Notice } from "@/components/ui";
import { getT } from "@/i18n";
import { devMode, supabaseEnv } from "@/lib/supabase/env";
import { getUser, safeNext } from "@/server/session";
import { signInWithGoogle } from "./actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; errore?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getUser()) redirect(next);
  const { t } = await getT();
  return (
    <Shell>
      <main className="mx-auto max-w-md px-4 py-16">
        <Card className="p-6">
          <h1 className="text-xl font-bold">{t("login.title")}</h1>
          <p className="mt-2 text-muted">{t("login.why")}</p>
          {sp.errore && <div className="mt-4"><Notice>{t("login.error")}</Notice></div>}
          <div className="mt-6 space-y-3">
            {supabaseEnv() ? (
              <form action={signInWithGoogle}>
                <input type="hidden" name="next" value={next} />
                <Button variant="primary" className="w-full !py-2.5">
                  <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true"><path fill="#fff" d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z"/></svg>
                  {t("login.google")}
                </Button>
              </form>
            ) : (
              <Notice>{t("login.disabled")}</Notice>
            )}
            {devMode() && (
              <form action="/auth/dev" method="post">
                <input type="hidden" name="next" value={next} />
                <Button className="w-full">{t("login.dev")}</Button>
              </form>
            )}
          </div>
        </Card>
      </main>
    </Shell>
  );
}

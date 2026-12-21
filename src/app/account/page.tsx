import Link from "next/link";
import { Compass, LogOut, Users } from "lucide-react";
import InviteLinkNotice from "./invite-link-notice";
import GdprActions from "./gdpr-actions";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createHousehold, createInvitation, signOut } from "./actions";
import { PageHero, SectionCard, SectionTitle, btnGhost, btnOcean, btnPrimary } from "@/components/page-hero";
import { IMAGES } from "@/lib/images";

const fieldCls =
  "mt-1.5 w-full rounded-2xl border border-ink/10 bg-white px-3.5 py-3 text-sm text-ink outline-none transition focus:border-ocean focus:ring-2 focus:ring-ocean/25";
const fieldLabelCls = "text-xs font-semibold text-ink/55";

export default async function AccountPage() {
  if (!hasSupabaseEnv()) {
    return (
      <main className="px-4 pb-20 pt-8 text-ink sm:px-6">
        <div className="mx-auto max-w-3xl">
          <PageHero
            image={IMAGES.city}
            size="sm"
            eyebrow="YOUR ACCOUNT"
            title="Account setup pending"
            subtitle="Configure Supabase environment variables and Google OAuth before using accounts."
          >
            <Link className={btnPrimary} href="/login">Back to sign in</Link>
          </PageHero>
          <GdprActions cloudConfigured={false} />
        </div>
      </main>
    );
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return (
      <main className="px-4 pb-20 pt-8 text-ink sm:px-6">
        <div className="mx-auto max-w-3xl">
          <PageHero image={IMAGES.city} size="md" eyebrow="YOUR ACCOUNT" title="Sign in first">
            <Link className={btnPrimary} href="/login">Continue with Google</Link>
          </PageHero>
        </div>
      </main>
    );
  }
  const { data: memberships } = await supabase
    .from("household_members")
    .select("household_id, role, display_name, households(name)")
    .eq("user_id", user.id);
  return (
    <main className="px-4 pb-20 pt-8 text-ink sm:px-6">
      <div className="mx-auto max-w-4xl">
        <header className="flex items-center justify-between gap-3 pb-5">
          <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-ocean text-white"><Compass size={18} /></span>
            roamly<span className="-ml-2 text-coral">.</span>
          </Link>
          <form action={signOut}>
            <button className={`${btnGhost} !min-h-10 px-4 text-xs`}>
              <LogOut size={14} /> Sign out
            </button>
          </form>
        </header>

        <PageHero
          image={IMAGES.city}
          size="sm"
          eyebrow="YOUR ACCOUNT"
          title="Welcome to Roamly."
          subtitle={user.email}
        >
          <div className="flex flex-wrap gap-2.5">
            <Link href="/profile" className={btnPrimary}>Family profile &amp; leave</Link>
            <Link href="/travel-profile" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white/15 px-5 py-2.5 text-sm font-bold text-white backdrop-blur-md transition hover:bg-white/25">
              Travel preferences
            </Link>
          </div>
        </PageHero>

        <SectionCard className="mt-6">
          <SectionTitle icon={<Users size={17} />}>Your households</SectionTitle>
          {memberships?.length ? (
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {memberships.map((m) => {
                const h = m.households as unknown as { name: string } | null;
                return (
                  <li key={m.household_id} className="flex items-center gap-3.5 rounded-[1.4rem] bg-sand/70 p-4">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ocean text-base font-extrabold text-white">
                      {(h?.name ?? "H").slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <strong className="block truncate">{h?.name ?? "Household"}</strong>
                      <span className="text-xs font-semibold text-ink/50">{m.role} · {m.display_name}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 max-w-xl text-sm leading-6 text-ink/60">
              Create the shared space for your family. Your household data is protected by database access policies.
            </p>
          )}

          {!memberships?.length ? (
            <form action={createHousehold} className="mt-5 grid gap-4 rounded-[1.4rem] bg-sand/60 p-5 sm:grid-cols-2">
              <label className={`${fieldLabelCls} sm:col-span-2`}>
                Household name
                <input name="name" required minLength={2} maxLength={80} placeholder="The Smith family" className={fieldCls} />
              </label>
              <label className={fieldLabelCls}>
                Your name
                <input name="displayName" placeholder="Your name" className={fieldCls} />
              </label>
              <label className={fieldLabelCls}>
                Home city
                <input name="city" placeholder="Munich" className={fieldCls} />
              </label>
              <label className={fieldLabelCls}>
                Country code
                <input name="country" maxLength={2} placeholder="DE" className={`${fieldCls} uppercase`} />
              </label>
              <div className="flex items-end">
                <button className={`${btnPrimary} w-full`}>Create household</button>
              </div>
            </form>
          ) : null}

          <p className="mt-4 text-[11px] leading-5 text-ink/45">
            Apply all migrations in supabase/migrations (see docs/SETUP_CHECKLIST.md) before using household features.
            Invitation links expire after seven days and can be accepted only by the invited email address.
            Roamly does not send invitation emails yet; copy the generated link and share it yourself.
          </p>

          {memberships?.filter((m) => m.role === "owner").map((m) => (
            <form key={m.household_id} action={createInvitation} className="mt-4 grid gap-3 rounded-[1.4rem] bg-sand/60 p-5 sm:grid-cols-[1fr_1fr_auto]">
              <input type="hidden" name="householdId" value={m.household_id} />
              <label className={fieldLabelCls}>
                Adult email
                <input required type="email" name="email" placeholder="partner@example.com" className={fieldCls} />
              </label>
              <label className={fieldLabelCls}>
                Display name
                <input name="displayName" placeholder="Partner" className={fieldCls} />
              </label>
              <button className={`${btnOcean} self-end`}>Create invite</button>
            </form>
          ))}
          <InviteLinkNotice />
        </SectionCard>
        <GdprActions cloudConfigured={true} />
      </div>
    </main>
  );
}

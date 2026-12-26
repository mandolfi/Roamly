import { connection } from "next/server";
import { redirect } from "next/navigation";
import { defaultYear } from "@/lib/default-year";

export default async function AnnoIndex() {
  await connection(); // the target year depends on today's date
  redirect(`/year/${defaultYear(new Date())}`);
}

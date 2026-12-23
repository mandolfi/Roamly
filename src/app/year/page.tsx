import { connection } from "next/server";
import { redirect } from "next/navigation";

export default async function AnnoIndex() {
  await connection(); // the target year depends on today's date
  const now = new Date();
  redirect(`/year/${now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear()}`);
}

import { redirect } from "next/navigation";

export default function AnnoIndex() {
  const now = new Date();
  redirect(`/anno/${now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear()}`);
}

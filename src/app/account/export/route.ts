import { NextResponse } from "next/server";
import { getUser } from "@/server/session";
import { monthRuns } from "@/server/agent/meter";
import { getStore } from "@/server/store";

export async function GET() {
  const user = await getUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const store = await getStore();
  const hid = await store.householdIdForUser(user.id);
  if (!hid) return new NextResponse("No family", { status: 404 });
  const data = { ...((await store.exportAll(hid)) as object), agentRunsThisMonth: await monthRuns(store, hid) };
  // Confirmation originals travel with the export, encoded.
  const files = await Promise.all((await store.listFiles(hid)).map(async (path) => ({ path, base64: (await store.getFile(hid, path))?.toString("base64") })));
  return new NextResponse(JSON.stringify({ ...data, confirmationFiles: files }, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="roamly-export.json"` },
  });
}

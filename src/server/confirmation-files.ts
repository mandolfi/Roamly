/** One original per booking, named after it. */
export const fileName = (bookingId: string, kind: "pdf" | "text") => `${bookingId.replace(/[^\w-]/g, "_")}.${kind === "pdf" ? "pdf" : "txt"}`;

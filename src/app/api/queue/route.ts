import { NextResponse } from "next/server";
import { getQueueStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const snap = await getQueueStore().readBoard();
    return NextResponse.json(snap);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load queue.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

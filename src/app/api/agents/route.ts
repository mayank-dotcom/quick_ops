import { NextResponse } from "next/server";
import { getQueueStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const snap = await getQueueStore().readBoard();
    return NextResponse.json({ agents: snap.agents });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load agents.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

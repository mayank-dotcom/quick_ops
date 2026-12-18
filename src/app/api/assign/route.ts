import { NextResponse } from "next/server";
import { getQueueStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const res = await getQueueStore().runAssignment();
    return NextResponse.json(res);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Assignment run failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

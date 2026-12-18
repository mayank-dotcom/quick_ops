import { NextRequest, NextResponse } from "next/server";
import { checkNewItem } from "@/lib/checkInput";
import { getQueueStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const prioParam = req.nextUrl.searchParams.get("priority");
    const statusParam = req.nextUrl.searchParams.get("assignment");

    let list = (await getQueueStore().readBoard()).requests;

    if (prioParam && prioParam !== "all") {
      const p = Number(prioParam);
      if (p !== 1 && p !== 2 && p !== 3) {
        return NextResponse.json({ error: "Invalid priority filter." }, { status: 400 });
      }
      list = list.filter((item) => item.priority === p);
    }

    if (statusParam && statusParam !== "all") {
      if (statusParam !== "assigned" && statusParam !== "unassigned") {
        return NextResponse.json({ error: "Invalid assignment filter." }, { status: 400 });
      }
      list = list.filter((item) =>
        statusParam === "assigned" ? item.assigneeId !== null : item.assigneeId === null
      );
    }

    return NextResponse.json({ requests: list });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load requests.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed JSON body." }, { status: 400 });
  }

  const checked = checkNewItem(raw);
  if (!checked.ok) {
    return NextResponse.json(
      { error: checked.message, fields: checked.fields },
      { status: 400 }
    );
  }

  try {
    const store = getQueueStore();
    const created = await store.addRequest(checked.data);
    const snap = await store.readBoard();
    return NextResponse.json({ request: created, ...snap }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not save request.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

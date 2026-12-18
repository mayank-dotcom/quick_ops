import { QueueBoard } from "@/components/QueueBoard";
import { getQueueStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  try {
    const snap = await getQueueStore().readBoard();
    return <QueueBoard initialAgents={snap.agents} initialRequests={snap.requests} />;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Database connection failed.";
    return <QueueBoard initialAgents={[]} initialRequests={[]} initialError={msg} />;
  }
}

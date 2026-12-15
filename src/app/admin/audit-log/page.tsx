import { createClient } from "@/lib/supabase/server";
import { getProfilesByIds } from "@/lib/db/profiles";
import { listAuditLogs } from "@/lib/db/audit-logs";
import { relativeTime } from "@/lib/format/relative-time";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { GroupedList, GroupedRow } from "@/components/ui/grouped-list";
import { EmptyState } from "@/components/ui/empty-state";
import { LockIcon } from "@/components/ui/icons";

export default async function AuditLogPage() {
  const supabase = await createClient();
  const logs = await listAuditLogs(supabase);
  const actorIds = [...new Set(logs.map((l) => l.actor_id).filter((id): id is string => Boolean(id)))];
  const actors = actorIds.length > 0 ? await getProfilesByIds(supabase, actorIds) : [];
  const usernameById = new Map(actors.map((p) => [p.id, p.username]));

  return (
    <PageShell width="2xl">
      <PageHeader title="Audit log" description="Every admin action, newest first." />

      {logs.length === 0 ? (
        <EmptyState card icon={<LockIcon />} title="Nothing yet" body="Admin actions are recorded here as they happen." />
      ) : (
        <GroupedList>
          {logs.map((log) => (
            <GroupedRow
              key={log.id}
              label={
                <>
                  <span className="font-medium">
                    @{log.actor_id ? (usernameById.get(log.actor_id) ?? "unknown") : "system"}
                  </span>{" "}
                  <span className="text-muted">{log.action}</span>
                </>
              }
              detail={log.target_type ?? undefined}
              value={<span suppressHydrationWarning>{relativeTime(log.created_at)}</span>}
            />
          ))}
        </GroupedList>
      )}
    </PageShell>
  );
}

import { useState } from "react";
import { useResource, useFilters, useDebounce } from "../../hooks/useResource";
import { timestamp } from "../../lib/formatters";
import {
  PageHeader,
  SearchInput,
  Modal,
  QueryState,
  Details,
  Button,
} from "../../components/common/UI";
import ResourceTable from "../../components/tables/ResourceTable";
export default function Audit() {
  const { filters, params, set } = useFilters(),
    [action, setAction] = useState(""),
    [id, setId] = useState();
  const q = useResource("/audit-logs", {
      ...params,
      action: useDebounce(action),
    }),
    detail = useResource(id ? `/audit-logs/${id}` : null);
  return (
    <>
      <PageHeader
        title="Audit logs"
        eyebrow="ADMINISTRATION"
        description="A read-only record of library and administrative activity."
      />
      <div className="toolbar">
        <SearchInput
          value={action}
          onChange={(v) => {
            setAction(v);
            set("page", 1);
          }}
          placeholder="Exact action, e.g. BOOK_ISSUED"
        />
        <input
          placeholder="Actor UUID"
          aria-label="Actor UUID"
          value={filters.actorId || ""}
          onChange={(e) => set("actorId", e.target.value)}
        />
        <input
          placeholder="Entity type, e.g. Loan"
          aria-label="Entity type"
          value={filters.entityType || ""}
          onChange={(e) => set("entityType", e.target.value)}
        />
        {["from", "to"].map((key) => (
          <label className="date-filter" key={key}>
            {key === "from" ? "From" : "To"}
            <input
              type="date"
              value={filters[key] || ""}
              onChange={(e) => set(key, e.target.value)}
            />
          </label>
        ))}
      </div>
      <ResourceTable
        query={q}
        onPage={(v) => set("page", v)}
        columns={[
          {
            key: "createdAt",
            title: "Time",
            render: (r) => timestamp(r.createdAt),
          },
          {
            key: "actor",
            title: "Actor",
            render: (r) => (
              <span>
                {r.actor?.name || "System"}
                <small>{r.actor?.role}</small>
              </span>
            ),
          },
          { key: "action", title: "Action" },
          { key: "entityType", title: "Entity" },
          {
            key: "actions",
            title: "",
            render: (r) => (
              <Button variant="ghost" onClick={() => setId(r.id)}>
                View details
              </Button>
            ),
          },
        ]}
      />
      <Modal open={!!id} onClose={() => setId(undefined)} title="Audit entry">
        <QueryState query={detail}>
          {(d) => (
            <Details
              items={[
                ["Action", d.action],
                ["Actor", d.actor?.name || "System"],
                ["Actor ID", d.actorId],
                ["Time", timestamp(d.createdAt)],
                ["Entity type", d.entityType],
                ["Entity ID", d.entityId],
                ["Record ID", d.id],
              ]}
            />
          )}
        </QueryState>
      </Modal>
    </>
  );
}

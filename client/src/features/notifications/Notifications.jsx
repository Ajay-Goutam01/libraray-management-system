import { useResource, useFilters, useWrite } from "../../hooks/useResource";
import { timestamp } from "../../lib/formatters";
import {
  PageHeader,
  Button,
  SelectFilter,
  Status,
} from "../../components/common/UI";
import ResourceTable from "../../components/tables/ResourceTable";
export default function Notifications() {
  const { filters, params, set } = useFilters();
  const q = useResource("/me/notifications", params),
    unread = useResource("/me/notifications/unread-count"),
    m = useWrite();
  const count = unread.data?.count;
  return (
    <>
      <PageHeader
        title="Notifications"
        description={count == null ? "Updates for your library account." : `${count} unread notification${count === 1 ? "" : "s"}`}
      >
        <Button
          variant="secondary"
          busy={m.isPending}
          disabled={count === 0}
          onClick={() =>
            m.mutate({
              method: "patch",
              path: "/me/notifications/read-all",
              data: {},
            })
          }
        >
          Mark all as read
        </Button>
      </PageHeader>
      <div className="toolbar">
        <SelectFilter
          label="Read state"
          value={filters.isRead}
          onChange={(v) => set("isRead", v)}
          options={[
            { value: "false", label: "Unread" },
            { value: "true", label: "Read" },
          ]}
        />
        <SelectFilter
          label="Type"
          value={filters.type}
          onChange={(value) => set("type", value)}
          options={["BOOK_ISSUED", "BOOK_RETURNED", "DUE_SOON", "OVERDUE", "FINE_CREATED", "FINE_PAID", "RESERVATION_READY", "GENERAL"]}
        />
      </div>
      <ResourceTable
        query={q}
        onPage={(v) => set("page", v)}
        columns={[
          {
            key: "title",
            title: "Notification",
            render: (r) => (
              <div>
                <strong>{r.title}</strong>
                <small>{r.message}</small>
              </div>
            ),
          },
          {
            key: "createdAt",
            title: "Received",
            render: (r) => timestamp(r.createdAt),
          },
          { key: "type", title: "Type", render: (r) => <Status value={r.type} /> },
          {
            key: "state",
            title: "State",
            render: (r) => <Status value={r.isRead ? "READ" : "UNREAD"} />,
          },
          {
            key: "actions",
            title: "",
            render: (r) =>
              !r.isRead && (
                <Button
                  variant="ghost"
                  disabled={m.isPending}
                  onClick={() =>
                    m.mutate({
                      method: "patch",
                      path: `/me/notifications/${r.id}/read`,
                      data: {},
                    })
                  }
                >
                  Mark read
                </Button>
              ),
          },
        ]}
      />
    </>
  );
}

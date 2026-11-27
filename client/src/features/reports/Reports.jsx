import { useState } from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "../../lib/api";
import { useResource, useFilters, useDebounce } from "../../hooks/useResource";
import { date, money } from "../../lib/formatters";
import { copyStatuses } from "../../lib/forms";
import {
  PageHeader,
  Button,
  SelectFilter,
  SearchInput,
  Status,
  Stat,
} from "../../components/common/UI";
import ResourceTable from "../../components/tables/ResourceTable";
const columns = {
  loans: [
    { key: "student", title: "Student", render: (r) => r.student.user.name },
    {
      key: "book",
      title: "Book",
      render: (r) => (
        <Link className="text-link" to={`/admin/loans/${r.id}`}>
          {r.bookCopy.book.title}
        </Link>
      ),
    },
    { key: "dueDate", title: "Due", render: (r) => date(r.dueDate) },
    {
      key: "status",
      title: "Status",
      render: (r) => <Status value={r.status} />,
    },
    {
      key: "estimatedFine",
      title: "Estimated fine",
      render: (r) => money(r.estimatedFine),
    },
  ],
  fines: [
    { key: "student", title: "Student", render: (r) => r.student.user.name },
    {
      key: "amount",
      title: "Fine",
      render: (r) => (
        <Link className="text-link" to={`/admin/fines/${r.id}`}>
          {money(r.amount)}
        </Link>
      ),
    },
    { key: "paidAmount", title: "Paid", render: (r) => money(r.paidAmount) },
    {
      key: "waivedAmount",
      title: "Waived",
      render: (r) => money(r.waivedAmount),
    },
    {
      key: "status",
      title: "Status",
      render: (r) => <Status value={r.status} />,
    },
  ],
  inventory: [
    { key: "book", title: "Book", render: (r) => r.book.title },
    {
      key: "accessionNumber",
      title: "Accession",
      render: (r) => (
        <Link to={`/admin/inventory/${r.id}`} className="text-link">
          {r.accessionNumber}
        </Link>
      ),
    },
    {
      key: "status",
      title: "Status",
      render: (r) => <Status value={r.status} />,
    },
    { key: "condition", title: "Condition" },
  ],
  students: [
    {
      key: "student",
      title: "Student",
      render: (r) => (
        <Link to={`/admin/students/${r.user.id}`} className="text-link">
          {r.user.name}
        </Link>
      ),
    },
    { key: "enrollmentNumber", title: "Enrollment" },
    { key: "department", title: "Department" },
    { key: "semester", title: "Semester" },
    {
      key: "status",
      title: "Status",
      render: (r) => <Status value={r.user.status} />,
    },
  ],
};
export default function Reports() {
  const [kind, setKind] = useState("loans");
  return <ReportView key={kind} kind={kind} setKind={setKind} />;
}
function ReportView({ kind, setKind }) {
  const { filters, params, set } = useFilters(),
    [search, setSearch] = useState(""),
    [exporting, setExporting] = useState(false);
  const category = useResource("/categories", { limit: 100 });
  const q = useResource(`/reports/${kind}`, {
    ...params,
    search: useDebounce(search),
  });
  async function download() {
    setExporting(true);
    try {
      const r = await api.get(`/reports/${kind}`, {
        params: { ...params, search, format: "csv" },
        responseType: "blob",
      });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `libra-${kind}-page-${params.page}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Report page downloaded");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setExporting(false);
    }
  }
  return (
    <>
      <PageHeader
        title="Reports"
        eyebrow="INSIGHTS"
        description="Filter, review and export your library’s operational records."
      >
        <Button
          variant="secondary"
          busy={exporting}
          disabled={!q.data?.items.length}
          onClick={download}
        >
          <Download size={17} />
          Export this page
        </Button>
      </PageHeader>
      <div className="tabs">
        {["loans", "overdue", "fines", "inventory", "students"].map((k) => (
          <button
            key={k}
            className={k === kind ? "active" : ""}
            onClick={() => setKind(k)}
          >
            {k[0].toUpperCase() + k.slice(1)}
          </button>
        ))}
      </div>
      <section className="card">
        <div className="toolbar">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              set("page", 1);
            }}
            placeholder="Search report records"
          />
          <label className="date-filter">
            From
            <input
              type="date"
              value={filters.from || ""}
              onChange={(e) => set("from", e.target.value)}
            />
          </label>
          <label className="date-filter">
            To
            <input
              type="date"
              value={filters.to || ""}
              onChange={(e) => set("to", e.target.value)}
            />
          </label>
          {kind !== "inventory" && (
            <>
              <input
                placeholder="Department"
                aria-label="Department"
                value={filters.department || ""}
                onChange={(e) => set("department", e.target.value)}
              />
              <SelectFilter
                label="Semester"
                value={filters.semester}
                onChange={(v) => set("semester", v)}
                options={Array.from({ length: 20 }, (_, i) => String(i + 1))}
              />
            </>
          )}
          {kind !== "students" && (
            <SelectFilter
              label="Categories"
              value={filters.categoryId}
              onChange={(v) => set("categoryId", v)}
              options={(category.data?.items || []).map((c) => ({
                value: c.id,
                label: c.name,
              }))}
            />
          )}{" "}
          {kind !== "overdue" && (
            <SelectFilter
              label="Status"
              value={
                filters[
                  {
                    loans: "loanStatus",
                    fines: "fineStatus",
                    inventory: "inventoryStatus",
                    students: "studentStatus",
                  }[kind]
                ]
              }
              onChange={(v) =>
                set(
                  {
                    loans: "loanStatus",
                    fines: "fineStatus",
                    inventory: "inventoryStatus",
                    students: "studentStatus",
                  }[kind],
                  v,
                )
              }
              options={
                {
                  loans: ["ACTIVE", "RETURNED", "LOST"],
                  fines: ["UNPAID", "PARTIALLY_PAID", "PAID", "WAIVED"],
                  inventory: copyStatuses,
                  students: ["ACTIVE", "SUSPENDED", "INACTIVE"],
                }[kind]
              }
            />
          )}
        </div>
        <p className="muted">
          {q.data
            ? `${date(q.data.range.from)} – ${date(q.data.range.to)}`
            : "Default: last 31 days"}{" "}
          · Maximum date range: 366 days. Dates filter{" "}
          {["loans", "overdue"].includes(kind)
            ? "issue dates"
            : "record creation dates"}
          .
        </p>
      </section>
      {q.data && (
        <div className="stats-grid">
          <Stat label="Matching records" value={q.data.summary.total} />
          {kind === "fines"
            ? ["paidAmount", "waivedAmount", "outstanding"].map((k) => (
                <Stat
                  key={k}
                  label={
                    {
                      paidAmount: "Paid",
                      waivedAmount: "Waived",
                      outstanding: "Outstanding",
                    }[k]
                  }
                  value={money(q.data.summary[k])}
                />
              ))
            : q.data.summary.byStatus
                ?.slice(0, 3)
                .map((v) => (
                  <Stat
                    key={v.status}
                    label={v.status.toLowerCase()}
                    value={v.count}
                  />
                ))}
        </div>
      )}
      <ResourceTable
        query={q}
        onPage={(v) => set("page", v)}
        columns={columns[kind === "overdue" ? "loans" : kind]}
      />
      <p className="muted">
        CSV exports include only the selected page, up to 100 records. Summary
        totals cover all matching records.
      </p>
    </>
  );
}

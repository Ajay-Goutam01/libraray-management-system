import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  useResource,
  useFilters,
  useDebounce,
  useWrite,
} from "../../hooks/useResource";
import { money, date } from "../../lib/formatters";
import { schemaFor, returnFields, field, noteSchema } from "../../lib/forms";
import {
  PageHeader,
  Button,
  SearchInput,
  SelectFilter,
  QueryState,
  Status,
  Modal,
  Details,
} from "../../components/common/UI";
import EntityForm from "../../components/forms/EntityForm";
import ResourceTable from "../../components/tables/ResourceTable";
export function ReturnReceipt({ loan }) {
  const fines = useResource('/fines', {
    loanId: loan.id,
    limit: 1,
  });
  return (
    <>
      <p className="success-note">
        Return recorded. The copy and loan have been updated.
      </p>
      <Details
        items={[
          ["Book", loan.bookCopy.book.title],
          ["Student", loan.student.user.name],
          ["Returned", date(loan.returnedAt)],
          ["Condition", loan.bookCopy.condition],
          ["Loan status", <Status value={loan.status} />],
        ]}
      />
      <QueryState query={fines}>
        {(d) => {
          const fine = d.items.find((f) => f.loanId === loan.id);
          return fine ? (
            <div className="receipt-total">
              <span>Finalized fine</span>
              <strong>{money(fine.amount)}</strong>
              <Link to={`/admin/fines/${fine.id}`} className="text-link">
                View fine and record payment →
              </Link>
            </div>
          ) : (
            <p className="notice">
              No finalized fine recorded for this return.
            </p>
          );
        }}
      </QueryState>
    </>
  );
}
export function LoanActionDialog({ loan, action, onClose }) {
  const m = useWrite(),
    [receipt, setReceipt] = useState();
  return (
    <Modal
      open={!!loan}
      onClose={onClose}
      title={
        receipt
          ? "Return receipt"
          : `${action === "return" ? "Return" : action === "renew" ? "Renew" : "Mark lost"} · ${loan?.bookCopy?.accessionNumber}`
      }
      description={
        receipt
          ? "The operation is complete."
          : action === "mark-lost"
            ? "Confirm this copy is lost. No replacement charge will be invented."
            : "The server checks current policies before applying this action."
      }
    >
      {receipt ? (
        <ReturnReceipt loan={receipt} />
      ) : (
        loan && (
          <>
            <Details
              items={[
                ["Book", loan.bookCopy.book.title],
                ["Student", loan.student.user.name],
                ["Due date", date(loan.dueDate)],
                ["Estimated fine", money(loan.estimatedFine)],
                ["Condition", loan.bookCopy.condition],
              ]}
            />
            <EntityForm
              schema={
                action === "return"
                  ? schemaFor("/loans/{id}/return")
                  : noteSchema
              }
              fields={
                action === "return"
                  ? returnFields
                  : [field("notes", "Notes", { type: "textarea", wide: true })]
              }
              values={
                action === "return"
                  ? { condition: loan.bookCopy.condition || "GOOD" }
                  : {}
              }
              onCancel={onClose}
              submitLabel={
                action === "return"
                  ? "Confirm return"
                  : action === "renew"
                    ? "Confirm renewal"
                    : "Confirm lost book"
              }
              onSubmit={async (data) => {
                const result = await m.mutateAsync({
                  path: `/loans/${loan.id}/${action}`,
                  data,
                });
                toast.success("Loan updated");
                if (action === "return") setReceipt(result);
                else onClose();
              }}
            />
          </>
        )
      )}
    </Modal>
  );
}
export const loanColumns = [
  {
    key: "book",
    title: "Book / accession",
    render: (r) => (
      <Link className="text-link" to={`/admin/loans/${r.id}`}>
        {r.bookCopy.book.title}
        <small>{r.bookCopy.accessionNumber}</small>
      </Link>
    ),
  },
  {
    key: "student",
    title: "Student",
    render: (r) => (
      <Link to={`/admin/students/${r.student.user.id}`}>
        {r.student.user.name}
        <small>{r.student.enrollmentNumber}</small>
      </Link>
    ),
  },
  { key: "issuedAt", title: "Issued", render: (r) => date(r.issuedAt) },
  {
    key: "dueDate",
    title: "Due date",
    render: (r) => (
      <span className={r.overdueDays ? "text-danger" : ""}>
        {date(r.dueDate)}
        {r.overdueDays > 0 && <small>{r.overdueDays} days overdue</small>}
      </span>
    ),
  },
  {
    key: "status",
    title: "Status",
    render: (r) => <Status value={r.status} />,
  },
  {
    key: "fine",
    title: "Estimated fine",
    render: (r) => money(r.estimatedFine),
  },
];
export default function Loans({ mode = "active" }) {
  const { filters, params, set } = useFilters(),
    [search, setSearch] = useState(""),
    [selection, setSelection] = useState();
  const path = mode === "overdue" ? "/loans/overdue" : "/loans";
  const q = useResource(path, {
    ...params,
    ...(["active", "return"].includes(mode) ? { status: "ACTIVE" } : {}),
    search: useDebounce(search),
  });
  return (
    <>
      <PageHeader
        eyebrow="CIRCULATION"
        title={
          {
            active: "Active loans",
            overdue: "Overdue loans",
            history: "Loan history",
            return: "Return a book",
          }[mode]
        }
        description={
          mode === "return"
            ? "Find an active loan by student, book or accession number."
            : "Track borrowing, due dates and circulation history."
        }
      />
      <div className="toolbar">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            set("page", 1);
          }}
          placeholder="Search student, book or accession"
        />
        {mode === "history" && (
          <SelectFilter
            label="Status"
            value={filters.status}
            onChange={(v) => set("status", v)}
            options={["ACTIVE", "RETURNED", "LOST"]}
          />
        )}
        <label className="date-filter">
          Issued from
          <input
            type="date"
            value={filters.issuedFrom || ""}
            onChange={(e) => set("issuedFrom", e.target.value)}
          />
        </label>
        <label className="date-filter">
          Due before
          <input
            type="date"
            value={filters.dueTo || ""}
            onChange={(e) => set("dueTo", e.target.value)}
          />
        </label>
      </div>
      <ResourceTable
        query={q}
        onPage={(v) => set("page", v)}
        columns={[
          ...loanColumns,
          {
            key: "actions",
            title: "Actions",
            render: (r) =>
              r.status === "ACTIVE" ? (
                <div className="actions">
                  <Button
                    variant="secondary"
                    onClick={() => setSelection({ loan: r, action: "return" })}
                  >
                    Return
                  </Button>
                  {mode !== "return" && (
                    <Button
                      variant="ghost"
                      onClick={() => setSelection({ loan: r, action: "renew" })}
                    >
                      Renew
                    </Button>
                  )}
                </div>
              ) : (
                <Link to={`/admin/loans/${r.id}`}>Details →</Link>
              ),
          },
        ]}
      />
      {selection && (
        <LoanActionDialog
          {...selection}
          onClose={() => setSelection(undefined)}
        />
      )}
    </>
  );
}
export function LoanDetail() {
  const { id } = useParams(),
    q = useResource(`/loans/${id}`),
    [action, setAction] = useState();
  return (
    <QueryState query={q}>
      {(l) => (
        <>
          <PageHeader
            title={l.bookCopy.book.title}
            eyebrow="LOAN DETAILS"
            description={l.bookCopy.accessionNumber}
          >
            {l.status === "ACTIVE" && (
              <>
                <Button variant="secondary" onClick={() => setAction("renew")}>
                  Renew
                </Button>
                <Button variant="danger" onClick={() => setAction("mark-lost")}>
                  Mark lost
                </Button>
                <Button onClick={() => setAction("return")}>Return book</Button>
              </>
            )}
          </PageHeader>
          <section className="card">
            <Details
              items={[
                [
                  "Student",
                  <Link to={`/admin/students/${l.student.user.id}`}>
                    {l.student.user.name}
                  </Link>,
                ],
                ["Enrollment", l.student.enrollmentNumber],
                ["Status", <Status value={l.status} />],
                ["Issued", date(l.issuedAt)],
                ["Due date", date(l.dueDate)],
                ["Returned", date(l.returnedAt)],
                ["Renewals", l.renewalCount],
                ["Overdue days", l.overdueDays],
                ["Captured daily fine", money(l.fineRatePerDay)],
                ["Estimated active fine", money(l.estimatedFine)],
                ["Notes", l.notes],
              ]}
            />
          </section>
          {l.status === "RETURNED" && (
            <section className="card">
              <ReturnReceipt loan={l} />
            </section>
          )}
          {action && (
            <LoanActionDialog
              loan={l}
              action={action}
              onClose={() => setAction(undefined)}
            />
          )}
        </>
      )}
    </QueryState>
  );
}

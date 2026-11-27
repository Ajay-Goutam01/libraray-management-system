import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Details,
  Modal,
  PageHeader,
  QueryState,
  SearchInput,
  SelectFilter,
  Status,
  Button,
} from "../../components/common/UI";
import ResourceTable from "../../components/tables/ResourceTable";
import { useDebounce, useFilters, useResource } from "../../hooks/useResource";
import { date, label, money, timestamp } from "../../lib/formatters";
import { dueText, loanStatus } from "./loanStatus";
import FineMetrics from "./FineMetrics";

function LoanBook({ loan }) {
  const { book, accessionNumber } = loan.bookCopy;
  return (
    <div>
      {book.isArchived ? (
        <strong>{book.title}</strong>
      ) : (
        <Link className="text-link" to={`/student/books/${book.id}`}>
          {book.title}
        </Link>
      )}
      <small>
        {book.author} · {accessionNumber}
      </small>
    </div>
  );
}

export default function StudentLoans({ history = false }) {
  const { filters, params, set } = useFilters({ search: "" });
  const search = useDebounce(filters.search.trim());
  const query = useResource(history ? "/me/history" : "/me/loans", {
    ...params,
    search: search || undefined,
    overdue:
      filters.status && filters.status !== "ACTIVE"
        ? undefined
        : filters.overdue,
    issuedFrom: params.issuedFrom && `${params.issuedFrom}T00:00:00.000+05:30`,
    issuedTo: params.issuedTo && `${params.issuedTo}T23:59:59.999+05:30`,
  });
  const title = history ? "Borrowing History" : "My Borrowed Books";
  const columns = [
    {
      key: "book",
      title: "Book & copy",
      render: (loan) => <LoanBook loan={loan} />,
    },
    { key: "issuedAt", title: "Issued", render: (loan) => date(loan.issuedAt) },
    {
      key: "dueDate",
      title: "Due date",
      render: (loan) => (
        <>
          {date(loan.dueDate)}
          {loan.status === "ACTIVE" && <small>{dueText(loan)}</small>}
        </>
      ),
    },
    {
      key: "status",
      title: "Status",
      render: (loan) => <Status value={loanStatus(loan)} />,
    },
  ];
  if (history)
    columns.push(
      {
        key: "returnedAt",
        title: "Returned",
        render: (loan) => date(loan.returnedAt),
      },
      {
        key: "fine",
        title: "Finalized fine",
        render: (loan) =>
          loan.fine ? (
            <Link className="text-link" to={`/student/fines?loanId=${loan.id}`}>
              {money(loan.fine.amount)}
            </Link>
          ) : (
            "—"
          ),
      },
    );
  else
    columns.push(
      {
        key: "estimate",
        title: "Estimated fine",
        render: (loan) => money(loan.estimatedFine),
      },
      {
        key: "renewal",
        title: "Renewal",
        render: (loan) =>
          loan.renewalEligible
            ? "May be eligible · ask a librarian"
            : "Currently ineligible",
      },
    );
  return (
    <>
      <PageHeader
        title={title}
        description={
          history
            ? "Review your current, returned and lost loan records."
            : "Check due dates before visiting the library."
        }
      />
      {!history && (
        <p className="notice">
          Contact the library desk to request a renewal. Staff confirm
          eligibility under the current library policy.
        </p>
      )}
      <div className="toolbar student-filters">
        <SearchInput
          value={filters.search}
          onChange={(value) => set("search", value.slice(0, 200))}
          placeholder="Search book or accession number"
        />
        {history && (
          <SelectFilter
            label="Loan status"
            value={filters.status}
            onChange={(value) => set("status", value)}
            options={["ACTIVE", "RETURNED", "LOST"]}
          />
        )}
        {(!history || !filters.status || filters.status === "ACTIVE") && (
          <label className="student-checkbox">
            <input
              type="checkbox"
              checked={filters.overdue === "true"}
              onChange={(event) =>
                set("overdue", event.target.checked ? "true" : undefined)
              }
            />{" "}
            Overdue only
          </label>
        )}
        {history &&
          [
            ["issuedFrom", "Issued from"],
            ["issuedTo", "Issued through"],
            ["dueFrom", "Due from"],
            ["dueTo", "Due through"],
          ].map(([name, title]) => (
            <label className="student-field" key={name}>
              <span>{title}</span>
              <input
                type="date"
                value={filters[name] || ""}
                onChange={(event) => set(name, event.target.value)}
              />
            </label>
          ))}
      </div>
      <ResourceTable
        query={query}
        caption={title}
        columns={columns}
        onPage={(page) => set("page", page)}
      />
    </>
  );
}

export function StudentFines() {
  const { filters, params, set } = useFilters();
  const [url] = useSearchParams();
  const rawLoanId = url.get("loanId");
  const loanId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(
    rawLoanId ?? "",
  )
    ? rawLoanId
    : undefined;
  const [detail, setDetail] = useState(null);
  const dashboard = useResource("/me/dashboard");
  const query = useResource("/me/fines", { ...params, loanId });
  return (
    <>
      <PageHeader
        title="My Fines"
        description="Review balances and charges on your library account."
      >
        <Link className="btn secondary" to="/student/payments">
          Payment History
        </Link>
      </PageHeader>
      <div className="student-stack">
        <QueryState query={dashboard}>
          {(data) => <FineMetrics fines={data.fines} />}
        </QueryState>
        <p className="notice">
          Settle finalized fines at the library desk. Estimates for overdue
          books can change until the books are returned.
        </p>
        <div className="toolbar student-filters">
          {loanId && (
            <Link className="btn secondary" to="/student/fines">
              Show all loans
            </Link>
          )}
          <SelectFilter
            label="Fine status"
            value={filters.status}
            onChange={(value) => set("status", value)}
            options={["UNPAID", "PARTIALLY_PAID", "PAID", "WAIVED"]}
          />
        </div>
        <ResourceTable
          query={query}
          caption="Finalized fines"
          onPage={(page) => set("page", page)}
          columns={[
            {
              key: "book",
              title: "Book & loan",
              render: (fine) => (
                <>
                  <strong>{fine.loan.bookCopy.book.title}</strong>
                  <small>
                    Issued {date(fine.loan.issuedAt)} ·{" "}
                    {fine.loan.bookCopy.accessionNumber}
                  </small>
                </>
              ),
            },
            {
              key: "amount",
              title: "Original fine",
              render: (fine) => money(fine.amount),
            },
            {
              key: "paid",
              title: "Paid",
              render: (fine) => money(fine.paidAmount),
            },
            {
              key: "waived",
              title: "Waived",
              render: (fine) => money(fine.waivedAmount),
            },
            {
              key: "balance",
              title: "Balance",
              render: (fine) => money(fine.outstanding),
            },
            {
              key: "status",
              title: "Status",
              render: (fine) => <Status value={fine.status} />,
            },
            {
              key: "detail",
              title: "Details",
              render: (fine) => (
                <Button variant="ghost" onClick={() => setDetail(fine)}>
                  View fine
                </Button>
              ),
            },
          ]}
        />
      </div>
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title="Fine details"
        description={detail?.loan.bookCopy.book.title}
      >
        {detail && (
          <Details
            items={[
              ["Accession number", detail.loan.bookCopy.accessionNumber],
              ["Loan issued", date(detail.loan.issuedAt)],
              ["Fine recorded", date(detail.createdAt)],
              ["Status", label(detail.status)],
              ["Original fine", money(detail.amount)],
              ["Paid", money(detail.paidAmount)],
              ["Waived", money(detail.waivedAmount)],
              ["Balance", money(detail.outstanding)],
              ["Waiver reason", detail.waiverReason],
            ]}
          />
        )}
      </Modal>
    </>
  );
}

export function StudentPayments() {
  const { params, set } = useFilters();
  const query = useResource("/me/payments", params);
  return (
    <>
      <PageHeader
        title="Payment History"
        description="Payments recorded by staff at the library desk."
      />
      <ResourceTable
        query={query}
        caption="Library payments"
        onPage={(page) => set("page", page)}
        columns={[
          {
            key: "date",
            title: "Payment date",
            render: (payment) => timestamp(payment.paidAt),
          },
          {
            key: "book",
            title: "Book & fine",
            render: (payment) => (
              <Link
                className="text-link"
                to={`/student/fines?loanId=${payment.fine.loanId}`}
              >
                {payment.fine.loan.bookCopy.book.title}
              </Link>
            ),
          },
          {
            key: "amount",
            title: "Amount paid",
            render: (payment) => money(payment.amount),
          },
          {
            key: "method",
            title: "Method",
            render: (payment) =>
              payment.paymentMethod === "UPI"
                ? "UPI"
                : label(payment.paymentMethod),
          },
          { key: "referenceNumber", title: "Reference" },
        ]}
      />
    </>
  );
}

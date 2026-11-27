import { useState, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  useResource,
  useFilters,
  useDebounce,
  useWrite,
} from "../../hooks/useResource";
import { useAuth } from "../auth/AuthContext";
import { money, date, timestamp, cents } from "../../lib/formatters";
import { schemaFor, field } from "../../lib/forms";
import {
  PageHeader,
  SearchInput,
  SelectFilter,
  Status,
  Button,
  QueryState,
  Details,
  Modal,
  Stat,
} from "../../components/common/UI";
import EntityForm from "../../components/forms/EntityForm";
import ResourceTable from "../../components/tables/ResourceTable";
export default function Fines() {
  const { filters, params, set } = useFilters(),
    [search, setSearch] = useState("");
  const q = useResource("/fines", { ...params, search: useDebounce(search) });
  return (
    <>
      <PageHeader
        title="Fines & payments"
        eyebrow="CIRCULATION"
        description="Manage finalized fines and record manual settlements."
      />
      <div className="toolbar">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            set("page", 1);
          }}
          placeholder="Search student name or enrollment"
        />
        <SelectFilter
          label="Status"
          value={filters.status}
          onChange={(v) => set("status", v)}
          options={["UNPAID", "PARTIALLY_PAID", "PAID", "WAIVED"]}
        />
      </div>
      <ResourceTable
        query={q}
        onPage={(v) => set("page", v)}
        columns={[
          {
            key: "id",
            title: "Fine",
            render: (r) => (
              <Link className="text-link" to={`/admin/fines/${r.id}`}>
                {r.id.slice(0, 8).toUpperCase()}
              </Link>
            ),
          },
          {
            key: "createdAt",
            title: "Created",
            render: (r) => date(r.createdAt),
          },
          { key: "amount", title: "Original", render: (r) => money(r.amount) },
          {
            key: "paidAmount",
            title: "Paid",
            render: (r) => money(r.paidAmount),
          },
          {
            key: "waivedAmount",
            title: "Waived",
            render: (r) => money(r.waivedAmount),
          },
          {
            key: "outstanding",
            title: "Outstanding",
            render: (r) => <strong>{money(r.outstanding)}</strong>,
          },
          {
            key: "status",
            title: "Status",
            render: (r) => <Status value={r.status} />,
          },
          {
            key: "actions",
            title: "",
            render: (r) => (
              <Link className="text-link" to={`/admin/fines/${r.id}`}>
                View & settle →
              </Link>
            ),
          },
        ]}
      />
    </>
  );
}
export function PaymentForm({ fine, onPaid, onClose }) {
  const m = useWrite(),
    attempt = useRef(null);
  const schema = schemaFor("/fines/{id}/payments")
    .omit({ idempotencyKey: true })
    .refine(
      (v) => cents(v.amount) > 0n && cents(v.amount) <= cents(fine.outstanding),
      {
        path: ["amount"],
        message: "Enter an amount within the outstanding balance",
      },
    );
  return (
    <EntityForm
      schema={schema}
      fields={[
        field("amount", "Amount (INR)", {
          required: true,
          hint: `Outstanding: ${money(fine.outstanding)}`,
        }),
        field("paymentMethod", "Payment method", {
          type: "select",
          options: ["CASH", "UPI", "BANK_TRANSFER", "OTHER"],
          required: true,
        }),
        field("referenceNumber", "Reference number"),
        field("notes", "Notes", { type: "textarea", wide: true }),
      ]}
      values={{ amount: String(fine.outstanding), paymentMethod: "CASH" }}
      onCancel={onClose}
      submitLabel="Record payment"
      notice="Record an offline settlement received by library staff. No online payment is initiated."
      onSubmit={async (data) => {
        const fingerprint = JSON.stringify(data);
        if (!attempt.current || attempt.current.fingerprint !== fingerprint)
          attempt.current = { fingerprint, key: crypto.randomUUID() };
        const receipt = await m.mutateAsync({
          path: `/fines/${fine.id}/payments`,
          data: { ...data, idempotencyKey: attempt.current.key },
        });
        toast.success("Payment recorded");
        onPaid(receipt);
      }}
    />
  );
}
export function FineDetail() {
  const { id } = useParams(),
    q = useResource(`/fines/${id}`),
    { user } = useAuth();
  const loan = useResource(q.data ? `/loans/${q.data.loanId}` : null);
  const { params, set } = useFilters();
  const payments = useResource(`/fines/${id}/payments`, params);
  const [dialog, setDialog] = useState(),
    [receipt, setReceipt] = useState();
  const m = useWrite();
  return (
    <QueryState query={q}>
      {(f) => (
        <>
          <PageHeader
            title={`Fine ${f.id.slice(0, 8).toUpperCase()}`}
            description="Finalized fine and settlement history"
            eyebrow="MANUAL SETTLEMENTS"
          >
            {Number(f.outstanding) > 0 && (
              <>
                {user.role === "ADMIN" && (
                  <Button
                    variant="secondary"
                    onClick={() => setDialog("waive")}
                  >
                    Waive balance
                  </Button>
                )}
                <Button onClick={() => setDialog("payment")}>
                  Record payment
                </Button>
              </>
            )}
          </PageHeader>
          <div className="stats-grid">
            {[
              ["Original amount", f.amount],
              ["Paid", f.paidAmount],
              ["Waived", f.waivedAmount],
              ["Outstanding", f.outstanding],
            ].map(([label, v]) => (
              <Stat key={label} label={label} value={money(v)} />
            ))}
          </div>
          <section className="card">
            <QueryState query={loan}>
              {(l) => (
                <Details
                  items={[
                    [
                      "Student",
                      <Link to={`/admin/students/${l.student.user.id}`}>
                        {l.student.user.name}
                      </Link>,
                    ],
                    ["Enrollment", l.student.enrollmentNumber],
                    ["Book", l.bookCopy.book.title],
                    [
                      "Loan",
                      <Link className="text-link" to={`/admin/loans/${l.id}`}>
                        View borrowing record →
                      </Link>,
                    ],
                    ["Fine status", <Status value={f.status} />],
                    ["Created", date(f.createdAt)],
                    ["Waiver reason", f.waiverReason],
                  ]}
                />
              )}
            </QueryState>
          </section>
          <h2 className="section-title">Payment history</h2>
          <ResourceTable
            query={payments}
            onPage={(v) => set("page", v)}
            columns={[
              {
                key: "paidAt",
                title: "Received",
                render: (r) => timestamp(r.paidAt),
              },
              {
                key: "amount",
                title: "Amount",
                render: (r) => money(r.amount),
              },
              {
                key: "paymentMethod",
                title: "Method",
                render: (r) => <Status value={r.paymentMethod} />,
              },
              { key: "referenceNumber", title: "Reference" },
              { key: "notes", title: "Notes" },
            ]}
          />
          <Modal
            open={!!dialog}
            onClose={() => setDialog(undefined)}
            title={
              dialog === "waive"
                ? "Waive outstanding balance"
                : "Record manual payment"
            }
          >
            {dialog === "payment" ? (
              <PaymentForm
                fine={f}
                onClose={() => setDialog(undefined)}
                onPaid={(r) => {
                  setDialog(undefined);
                  setReceipt(r);
                }}
              />
            ) : (
              dialog === "waive" && (
                <EntityForm
                  schema={schemaFor("/fines/{id}/waive")}
                  fields={[
                    field("reason", "Waiver reason", {
                      type: "textarea",
                      wide: true,
                      required: true,
                    }),
                  ]}
                  onCancel={() => setDialog(undefined)}
                  submitLabel={`Confirm waiver of ${money(f.outstanding)}`}
                  notice="This administrative action settles the entire remaining balance and is audited."
                  onSubmit={async (data) => {
                    await m.mutateAsync({ path: `/fines/${id}/waive`, data });
                    setDialog(undefined);
                    toast.success("Fine balance waived");
                  }}
                />
              )
            )}
          </Modal>
          <Modal
            open={!!receipt}
            onClose={() => setReceipt(undefined)}
            title="Payment receipt"
            description="The manual settlement has been recorded successfully."
          >
            {receipt && (
              <Details
                items={[
                  ["Receipt", receipt.id],
                  ["Amount", money(receipt.amount)],
                  ["Method", receipt.paymentMethod],
                  ["Reference", receipt.referenceNumber],
                  ["Received", timestamp(receipt.paidAt)],
                ]}
              />
            )}
          </Modal>
        </>
      )}
    </QueryState>
  );
}

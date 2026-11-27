import { useState } from "react";
import { toast } from "sonner";
import { useResource, useWrite } from "../../hooks/useResource";
import { schemaFor, field } from "../../lib/forms";
import { PageHeader, QueryState, Confirm } from "../../components/common/UI";
import EntityForm from "../../components/forms/EntityForm";
const fields = [
  field("maxBorrowLimit", "Maximum books per student", {
    type: "number",
    min: 1,
    max: 100,
  }),
  field("loanDurationDays", "Loan duration (days)", {
    type: "number",
    min: 1,
    max: 365,
  }),
  field("finePerDay", "Daily overdue fine (INR)"),
  field("maxOutstandingFine", "Maximum outstanding fine (INR)"),
  field("maxRenewals", "Maximum renewals", { type: "number", min: 0, max: 20 }),
  field("renewalDurationDays", "Renewal duration (days)", {
    type: "number",
    min: 1,
    max: 365,
  }),
  field(
    "blockOnUnpaidFines",
    "Block borrowing above the outstanding fine threshold",
    { type: "checkbox", wide: true },
  ),
  field("blockOnOverdueLoans", "Block borrowing with overdue loans", {
    type: "checkbox",
    wide: true,
  }),
];
export default function Settings() {
  const q = useResource("/settings"),
    m = useWrite(),
    [pending, setPending] = useState();
  return (
    <>
      <PageHeader
        title="Library settings"
        eyebrow="ADMINISTRATION"
        description="Set the borrowing policies for your institution."
      />
      <section className="card settings-card">
        <h2>Borrowing & fine policies</h2>
        <p className="notice">
          Changes apply to future policy checks. Existing loan due dates and
          captured fine rates remain unchanged.
        </p>
        <QueryState query={q}>
          {(s) => (
            <EntityForm
              key={s.updatedAt}
              schema={schemaFor('/settings','patch').pick(Object.fromEntries(fields.map(f=>[f.name,true]))).required()}
              fields={fields}
              values={Object.fromEntries(
                fields.map((f) => [f.name, s[f.name]]),
              )}
              onSubmit={async (values) => setPending(values)}
              submitLabel="Review changes"
            />
          )}
        </QueryState>
      </section>
      <Confirm
        open={!!pending}
        onClose={() => setPending(undefined)}
        title="Save library policies?"
        description="These settings affect future circulation operations. The change will be recorded in the audit log."
        busy={m.isPending}
        onConfirm={async () => {
          try {
            await m.mutateAsync({
              method: "patch",
              path: "/settings",
              data: pending,
            });
            setPending(undefined);
            toast.success("Library policies saved");
          } catch {
            /* mutation feedback */
          }
        }}
      />
    </>
  );
}

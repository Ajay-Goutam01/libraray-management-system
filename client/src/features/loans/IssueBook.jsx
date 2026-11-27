import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { useResource, useWrite } from "../../hooks/useResource";
import { date } from "../../lib/formatters";
import {
  PageHeader,
  Button,
  QueryState,
  Details,
  Confirm,
  Status,
  InlineError,
} from "../../components/common/UI";
import RecordLookup from "../../components/forms/RecordLookup";
export default function IssueBook() {
  const [student, setStudent] = useState(),
    [book, setBook] = useState(),
    [copy, setCopy] = useState(),
    [confirm, setConfirm] = useState(false),
    [receipt, setReceipt] = useState(),
    [notes, setNotes] = useState("");
  const m = useWrite();
  const loans = useResource(student ? `/students/${student.id}/loans` : null, {
    status: "ACTIVE",
    limit: 5,
  });
  const settings = useResource("/settings");
  const reset = () => {
    setStudent(undefined);
    setBook(undefined);
    setCopy(undefined);
    setReceipt(undefined);
    setNotes("");
    m.reset();
  };
  return (
    <>
      <PageHeader
        title="Issue a book"
        eyebrow="CIRCULATION"
        description="Connect a student with their next great read."
      />
      <div className="workflow-steps">
        {["Select student", "Select book & copy", "Review & issue"].map(
          (v, i) => (
            <span
              key={v}
              className={
                (i === 0 && !student) ||
                (i === 1 && student && !copy) ||
                (i === 2 && copy)
                  ? "active"
                  : ""
              }
            >
              <b>{i + 1}</b>
              {v}
            </span>
          ),
        )}
      </div>
      {receipt ? (
        <section className="card receipt">
          <Check className="success-icon" />
          <h2>Book issued successfully</h2>
          <Details
            items={[
              ["Student", receipt.student.user.name],
              ["Enrollment", receipt.student.enrollmentNumber],
              ["Book", receipt.bookCopy.book.title],
              ["Accession", receipt.bookCopy.accessionNumber],
              ["Issued", date(receipt.issuedAt)],
              ["Due date", date(receipt.dueDate)],
            ]}
          />
          <div className="actions">
            <Button onClick={reset}>Issue another book</Button>
            <Link className="btn secondary" to={`/admin/loans/${receipt.id}`}>
              View loan
            </Link>
          </div>
        </section>
      ) : (
        <div className="issue-grid">
          <section className="card">
            <div className="section-heading">
              <h2>
                {!student
                  ? "Find a student"
                  : !book
                    ? "Choose a book"
                    : !copy
                      ? "Choose an available copy"
                      : "Review issue"}
              </h2>
            </div>
            {!student ? (
              <RecordLookup
                path="/students"
                label="Search name, email or enrollment"
                render={(s) => (
                  <div>
                    <strong>{s.name}</strong>
                    <small>
                      {s.studentProfile?.enrollmentNumber} ·{" "}
                      {s.studentProfile?.department}
                    </small>
                  </div>
                )}
                onSelect={setStudent}
              />
            ) : !book ? (
              <RecordLookup
                path="/books"
                params={{ isArchived: "false", availability: "true" }}
                label="Search title, author or ISBN"
                render={(b) => (
                  <div>
                    <strong>{b.title}</strong>
                    <small>
                      {b.author} · {b.inventory.available} available
                    </small>
                  </div>
                )}
                onSelect={setBook}
              />
            ) : !copy ? (
              <RecordLookup
                path="/inventory/copies"
                params={{ bookId: book.id, status: "AVAILABLE" }}
                label="Search accession or barcode"
                render={(c) => (
                  <div>
                    <strong>{c.accessionNumber}</strong>
                    <small>
                      {c.condition} · {c.barcode || "No barcode"}
                    </small>
                  </div>
                )}
                onSelect={setCopy}
              />
            ) : (
              <>
                <Details
                  items={[
                    ["Student", student.name],
                    ["Enrollment", student.studentProfile.enrollmentNumber],
                    ["Book", book.title],
                    ["Physical copy", copy.accessionNumber],
                    ["Condition", copy.condition],
                  ]}
                />
                <label className="field">
                  <span>Issue notes (optional)</span>
                  <textarea
                    value={notes}
                    maxLength={2000}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </label>
                <p className="notice">
                  The server validates borrowing policies, reservations and copy
                  availability. The due date will be assigned on issue.
                </p>
                <InlineError error={m.error} />
                <Button
                  disabled={
                    student.status !== "ACTIVE" || student.mustChangePassword
                  }
                  onClick={() => setConfirm(true)}
                >
                  Review and issue <ArrowRight size={16} />
                </Button>
              </>
            )}
          </section>
          <aside className="card">
            <h2>Borrower summary</h2>
            {student ? (
              <>
                <div className="person-summary">
                  <strong>{student.name}</strong>
                  <small>{student.studentProfile.enrollmentNumber}</small>
                  <Status value={student.status} />
                </div>
                <QueryState query={loans}>
                  {(d) => (
                    <Details
                      items={[
                        ["Active loans", d.pagination.total],
                        [
                          "Borrowing limit",
                          settings.data?.maxBorrowLimit ?? "—",
                        ],
                      ]}
                    />
                  )}
                </QueryState>
                {student.mustChangePassword && (
                  <p className="inline-error">
                    Student must change their temporary password before
                    borrowing.
                  </p>
                )}
                {student.status !== "ACTIVE" && (
                  <p className="inline-error">This account is not active.</p>
                )}
                <Link
                  className="text-link"
                  to={`/admin/students/${student.id}`}
                >
                  View borrowing and fine history →
                </Link>
                <div className="actions stack-gap">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setStudent(undefined);
                      setBook(undefined);
                      setCopy(undefined);
                    }}
                  >
                    Change student
                  </Button>
                  {book && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setBook(undefined);
                        setCopy(undefined);
                      }}
                    >
                      Change book
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <p className="muted">
                Select a student to see their borrowing information.
              </p>
            )}
          </aside>
        </div>
      )}
      <Confirm
        open={confirm}
        onClose={() => !m.isPending && setConfirm(false)}
        title="Confirm book issue"
        description={`Issue ${copy?.accessionNumber} to ${student?.name}?`}
        busy={m.isPending}
        onConfirm={async () => {
          try {
            const result = await m.mutateAsync({
              path: "/loans/issue",
              data: {
                studentId: student.studentProfile.id,
                bookCopyId: copy.id,
                notes,
              },
            });
            setReceipt(result);
            setConfirm(false);
            toast.success("Book issued");
          } catch {
            setConfirm(false);
          }
        }}
      />
    </>
  );
}

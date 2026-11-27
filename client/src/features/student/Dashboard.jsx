import { Link } from "react-router-dom";
import { BookOpen, CalendarDays, Clock, TriangleAlert } from "lucide-react";
import {
  Empty,
  PageHeader,
  QueryState,
  Stat,
  Status,
  Table,
} from "../../components/common/UI";
import { useResource } from "../../hooks/useResource";
import { date, label, timestamp } from "../../lib/formatters";
import { dueText, loanStatus } from "./loanStatus";
import FineMetrics from "./FineMetrics";

const reasons = {
  ACCOUNT_INACTIVE: "Your account is inactive.",
  PASSWORD_CHANGE_REQUIRED: "Change your password to continue.",
  BORROW_LIMIT: "You have reached your borrowing limit.",
  OVERDUE_RESTRICTION: "Return overdue books before borrowing more.",
  FINE_RESTRICTION: "Your outstanding fines exceed the borrowing threshold.",
};

export default function StudentDashboard() {
  const query = useResource("/me/dashboard");
  return (
    <>
      <PageHeader
        title="My Library"
        description="Track your books, due dates and library account."
      >
        <Link className="btn primary" to="/student/books">
          <BookOpen size={17} /> Browse Books
        </Link>
      </PageHeader>
      <QueryState query={query}>
        {({
          profile,
          borrowing,
          fines,
          currentLoans,
          currentLoansTruncated,
          recentHistory,
          notifications,
        }) => (
          <div className="student-stack">
            <section className="card student-capacity">
              <div>
                <h2>Welcome, {profile.user.name}</h2>
                <p className="muted">
                  {profile.enrollmentNumber} · {profile.department}
                </p>
              </div>
              <div>
                <strong>
                  {borrowing.active} of {borrowing.maxBorrowLimit} books
                  borrowed
                </strong>
                <progress
                  aria-label="Borrowing capacity used"
                  max={borrowing.maxBorrowLimit}
                  value={borrowing.active}
                />
                <small>
                  {borrowing.remainingCapacity} borrowing slots available
                </small>
              </div>
              <div className={borrowing.eligible ? "success-note" : "notice"}>
                <strong>
                  {borrowing.eligible
                    ? "Eligible to borrow"
                    : "Borrowing restricted"}
                </strong>
                {!borrowing.eligible && (
                  <ul>
                    {borrowing.reasons.map((reason) => (
                      <li key={reason}>{reasons[reason] ?? label(reason)}</li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
            <div className="student-metrics">
              <Stat
                label="Currently borrowed"
                value={borrowing.active}
                icon={BookOpen}
              />
              <Stat
                label="Due today"
                value={borrowing.dueToday}
                icon={CalendarDays}
              />
              <Stat
                label="Due in the next 7 days"
                value={borrowing.dueWithinSevenDays}
                icon={Clock}
              />
              <Stat
                label="Overdue"
                value={borrowing.overdue}
                icon={TriangleAlert}
              />
            </div>
            <FineMetrics fines={fines} />
            <section className="card table-card">
              <div className="student-section-head">
                <h2>Currently borrowed</h2>
                <Link className="text-link" to="/student/loans">
                  All borrowed books
                </Link>
              </div>
              {currentLoans.length ? (
                <Table
                  caption="Current borrowed books"
                  rows={currentLoans.slice(0, 6)}
                  columns={[
                    {
                      key: "book",
                      title: "Book",
                      render: (loan) => (
                        <>
                          <strong>{loan.bookCopy.book.title}</strong>
                          <small>{loan.bookCopy.book.author}</small>
                        </>
                      ),
                    },
                    {
                      key: "due",
                      title: "Due date",
                      render: (loan) => (
                        <>
                          {date(loan.dueDate)}
                          <small>{dueText(loan)}</small>
                        </>
                      ),
                    },
                    {
                      key: "state",
                      title: "Status",
                      render: (loan) => <Status value={loanStatus(loan)} />,
                    },
                  ]}
                />
              ) : (
                <Empty
                  title="No books currently borrowed"
                  message="Browse the catalog to find your next book."
                />
              )}
              {(currentLoansTruncated || currentLoans.length > 6) && (
                <p className="student-section-note">
                  Showing the next six due dates.
                </p>
              )}
            </section>
            <div className="student-split">
              <section className="card">
                <div className="student-section-head">
                  <h2>Recent borrowing</h2>
                  <Link className="text-link" to="/student/history">
                    View history
                  </Link>
                </div>
                {recentHistory.length ? (
                  <ul className="student-feed">
                    {recentHistory.slice(0, 5).map((loan) => (
                      <li key={loan.id}>
                        <strong>{loan.bookCopy.book.title}</strong>
                        <small>
                          Issued {date(loan.issuedAt)}
                          {loan.returnedAt &&
                            ` · Returned ${date(loan.returnedAt)}`}
                        </small>
                        <Status value={loan.status} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty
                    title="No borrowing activity yet"
                    message="Your borrowing records will appear here."
                  />
                )}
              </section>
              <section className="card">
                <div className="student-section-head">
                  <h2>Recent notifications</h2>
                  <Link className="text-link" to="/student/notifications">
                    {notifications.unreadCount} unread
                  </Link>
                </div>
                {notifications.recent.length ? (
                  <ul className="student-feed">
                    {notifications.recent.slice(0, 5).map((item) => (
                      <li key={item.id}>
                        <strong>
                          {item.title}
                          {!item.isRead && (
                            <span className="student-unread">Unread</span>
                          )}
                        </strong>
                        <p>{item.message}</p>
                        <small>{timestamp(item.createdAt)}</small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty
                    title="No notifications yet"
                    message="Library updates will appear here."
                  />
                )}
              </section>
            </div>
          </div>
        )}
      </QueryState>
    </>
  );
}

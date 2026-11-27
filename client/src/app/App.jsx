import { lazy, Suspense } from "react";
import {
  Routes,
  Route,
  Navigate,
  Outlet,
  Link,
  useLocation,
} from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";
import {
  AuthBoundary,
  Login,
  ChangePassword,
} from "../features/auth/AuthPages";
import { homeFor, isStaff } from "../lib/permissions";
import { Loading, PageHeader } from "../components/common/UI";
import AdminLayout from "../layouts/AdminLayout";
import StudentLayout from "../layouts/StudentLayout";
const StudentDashboard = lazy(() => import("../features/student/Dashboard"));
const studentCatalog = () => import("../features/student/Catalog");
const StudentCatalog = lazy(studentCatalog);
const StudentBook = lazy(() => studentCatalog().then(m => ({ default: m.StudentBook })));
const studentCirculation = () => import("../features/student/Circulation");
const StudentLoans = lazy(studentCirculation);
const StudentFines = lazy(() => studentCirculation().then(m => ({ default: m.StudentFines })));
const StudentPayments = lazy(() => studentCirculation().then(m => ({ default: m.StudentPayments })));
const studentAccount = () => import("../features/student/Account");
const StudentProfile = lazy(studentAccount);
const StudentSessions = lazy(() => studentAccount().then(m => ({ default: m.StudentSessions })));
const Dashboard = lazy(() => import("../features/dashboard/Dashboard"));
const Students = lazy(() => import("../features/students/Students"));
const StudentDetail = lazy(() =>
  import("../features/students/Students").then((m) => ({
    default: m.StudentDetail,
  })),
);
const Books = lazy(() => import("../features/books/Books"));
const BookDetail = lazy(() =>
  import("../features/books/Books").then((m) => ({ default: m.BookDetail })),
);
const Categories = lazy(() => import("../features/categories/Categories"));
const Inventory = lazy(() => import("../features/inventory/Inventory"));
const CopyDetail = lazy(() =>
  import("../features/inventory/Inventory").then((m) => ({
    default: m.CopyDetail,
  })),
);
const Loans = lazy(() => import("../features/loans/Loans"));
const LoanDetail = lazy(() =>
  import("../features/loans/Loans").then((m) => ({ default: m.LoanDetail })),
);
const IssueBook = lazy(() => import("../features/loans/IssueBook"));
const Fines = lazy(() => import("../features/fines/Fines"));
const FineDetail = lazy(() =>
  import("../features/fines/Fines").then((m) => ({ default: m.FineDetail })),
);
const Reports = lazy(() => import("../features/reports/Reports"));
const Audit = lazy(() => import("../features/audit/Audit"));
const Settings = lazy(() => import("../features/settings/Settings"));
const Notifications = lazy(
  () => import("../features/notifications/Notifications"),
);
export function Protected({ role, allowPasswordChange = false }) {
  const { user } = useAuth(),
    location = useLocation();
  if (!user)
    return (
      <Navigate
        to={
          location.pathname.startsWith("/student")
            ? "/student/login"
            : "/admin/login"
        }
        replace
      />
    );
  if (user.mustChangePassword && !allowPasswordChange)
    return <Navigate to="/change-password" replace />;
  if (
    (role === "staff" && !isStaff(user)) ||
    (role === "ADMIN" && user.role !== "ADMIN") ||
    (role === "STUDENT" && user.role !== "STUDENT")
  )
    return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}
function Landing() {
  const { user } = useAuth();
  return <Navigate to={user ? homeFor(user) : "/admin/login"} replace />;
}
function ErrorPage({ forbidden = false }) {
  const { user } = useAuth();
  return (
    <main className="standalone">
      <div className="card">
        <PageHeader
          title={forbidden ? "Access restricted" : "Page not found"}
          description={
            forbidden
              ? "Your account does not have permission to access this page."
              : "The page you are looking for is unavailable."
          }
        />
        <Link
          className="btn primary"
          to={user ? homeFor(user) : "/admin/login"}
        >
          Back to your workspace
        </Link>
      </div>
    </main>
  );
}
export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route
          path="/admin/login"
          element={<Login key="staff" portal="staff" />}
        />
        <Route
          path="/student/login"
          element={<Login key="student" portal="student" />}
        />
        <Route
          element={
            <AuthBoundary>
              <Outlet />
            </AuthBoundary>
          }
        >
          <Route path="/" element={<Landing />} />
          <Route element={<Protected allowPasswordChange />}>
            <Route path="/change-password" element={<ChangePassword />} />
          </Route>
          <Route element={<Protected role="staff" />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="students" element={<Students />} />
              <Route path="students/:id" element={<StudentDetail />} />
              <Route path="books" element={<Books />} />
              <Route path="books/:id" element={<BookDetail />} />
              <Route path="categories" element={<Categories />} />
              <Route path="inventory" element={<Inventory />} />
              <Route path="inventory/:id" element={<CopyDetail />} />
              <Route path="issue" element={<IssueBook />} />
              <Route
                path="return"
                element={<Loans key="return" mode="return" />}
              />
              <Route path="loans" element={<Loans key="active" />} />
              <Route path="loans/:id" element={<LoanDetail />} />
              <Route
                path="overdue"
                element={<Loans key="overdue" mode="overdue" />}
              />
              <Route
                path="history"
                element={<Loans key="history" mode="history" />}
              />
              <Route path="fines" element={<Fines />} />
              <Route path="fines/:id" element={<FineDetail />} />
              <Route path="reports" element={<Reports />} />
              <Route path="notifications" element={<Notifications />} />
              <Route element={<Protected role="ADMIN" />}>
                <Route path="audit" element={<Audit />} />
                <Route path="settings" element={<Settings />} />
              </Route>
            </Route>
          </Route>
          <Route element={<Protected role="STUDENT" />}>
            <Route path="/student" element={<StudentLayout />}>
              <Route index element={<StudentDashboard />} />
              <Route path="books" element={<StudentCatalog />} />
              <Route path="books/:id" element={<StudentBook />} />
              <Route path="loans" element={<StudentLoans key="current" />} />
              <Route path="history" element={<StudentLoans key="history" history />} />
              <Route path="fines" element={<StudentFines />} />
              <Route path="payments" element={<StudentPayments />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="profile" element={<StudentProfile />} />
              <Route path="sessions" element={<StudentSessions />} />
            </Route>
          </Route>
          <Route path="/unauthorized" element={<ErrorPage forbidden />} />
          <Route path="*" element={<ErrorPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

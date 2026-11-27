import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Bell,
  BookOpen,
  Clock,
  History,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Monitor,
  Receipt,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../features/auth/AuthContext";
import { useResource } from "../hooks/useResource";
import { errorMessage } from "../lib/api";
import { initials, timestamp } from "../lib/formatters";
import { Button, Empty, Modal, QueryState } from "../components/common/UI";

const groups = [
  [
    "Library",
    [
      ["Dashboard", "/student", LayoutDashboard],
      ["Browse Books", "/student/books", Library],
      ["My Borrowed Books", "/student/loans", BookOpen],
      ["Borrowing History", "/student/history", History],
      ["My Fines", "/student/fines", IndianRupee],
      ["Payment History", "/student/payments", Receipt],
    ],
  ],
  [
    "Account",
    [
      ["Notifications", "/student/notifications", Bell],
      ["My Profile", "/student/profile", UserRound],
      ["Change Password", "/change-password", KeyRound],
      ["Active Sessions", "/student/sessions", Monitor],
    ],
  ],
];

function StudentNav({ close }) {
  return (
    <>
      <Link to="/student" onClick={close} className="brand">
        <span className="brand-mark">
          <BookOpen size={21} />
        </span>
        <span className="brand-name">
          libra<span className="brand-dot">.</span>
        </span>
      </Link>
      <nav aria-label="Student navigation">
        {groups.map(([name, links]) => (
          <div className="nav-group" key={name}>
            <div className="nav-label">{name}</div>
            {links.map(([title, path, Icon]) => (
              <NavLink
                to={path}
                end={path === "/student"}
                onClick={close}
                key={path}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{title}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
    </>
  );
}

function NotificationPanel({ open, close }) {
  const query = useResource(
    "/me/notifications",
    { limit: 5 },
    { enabled: open },
  );
  return (
    <Modal
      open={open}
      onClose={close}
      title="Recent notifications"
      description="Updates from your library."
    >
      <QueryState query={query}>
        {({ items }) =>
          items.length ? (
            <ul className="student-feed">
              {items.map((item) => (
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
          )
        }
      </QueryState>
      <Link
        className="btn secondary"
        to="/student/notifications"
        onClick={close}
      >
        All notifications
      </Link>
    </Modal>
  );
}

export default function StudentLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawer, setDrawer] = useState(false);
  const [panel, setPanel] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const unread = useResource("/me/notifications/unread-count");
  const count = unread.data?.count;

  async function signOut() {
    setLeaving(true);
    try {
      await logout();
      navigate("/student/login", { replace: true });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLeaving(false);
    }
  }

  return (
    <div className="app-shell student-portal">
      <a className="skip-link" href="#student-main">
        Skip to content
      </a>
      <aside className="sidebar">
        <StudentNav />
      </aside>
      <Dialog.Root open={drawer} onOpenChange={setDrawer}>
        <div className="workspace">
          <header className="topbar">
            <Dialog.Trigger
              className="icon-btn student-mobile-menu"
              aria-label="Open student navigation"
            >
              <Menu size={21} />
            </Dialog.Trigger>
            <span className="student-workspace">
              <Clock size={16} aria-hidden="true" /> Student portal
            </span>
            <div className="actions student-top-actions">
              <button
                type="button"
                className="icon-btn student-bell"
                aria-label={
                  count == null
                    ? "Open notifications"
                    : `Open notifications, ${count} unread`
                }
                aria-haspopup="dialog"
                onClick={() => setPanel(true)}
              >
                <Bell size={19} />
                {count > 0 && (
                  <sup aria-hidden="true">{count > 99 ? "99+" : count}</sup>
                )}
              </button>
              <Link
                className="avatar"
                to="/student/profile"
                aria-label={`Profile for ${user.name}`}
                title={user.name}
              >
                {initials(user.name)}
              </Link>
              <Button variant="secondary" busy={leaving} onClick={signOut}>
                <LogOut size={16} /> Sign out
              </Button>
            </div>
          </header>
          <main className="main-content" id="student-main" tabIndex={-1}>
            <Outlet />
          </main>
          <footer className="workspace-footer">
            <span>Libra · Student portal</span>
            <span>Asia/Kolkata</span>
          </footer>
        </div>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="mobile-sidebar">
            <Dialog.Title className="sr-only">Student navigation</Dialog.Title>
            <Dialog.Description className="sr-only">
              Library and account pages
            </Dialog.Description>
            <Dialog.Close
              className="icon-btn mobile-close"
              aria-label="Close student navigation"
            >
              <X size={20} />
            </Dialog.Close>
            <StudentNav close={() => setDrawer(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <NotificationPanel open={panel} close={() => setPanel(false)} />
    </div>
  );
}

import { useState } from "react";
import {
  NavLink,
  Outlet,
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import {
  BookOpen,
  LayoutDashboard,
  Users,
  Library,
  Tags,
  Boxes,
  BookPlus,
  BookCheck,
  Clock,
  History,
  TriangleAlert,
  IndianRupee,
  ChartNoAxesCombined,
  ClipboardList,
  Settings,
  Menu,
  PanelLeftClose,
  LogOut,
  KeyRound,
  ChevronDown,
  Bell,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../features/auth/AuthContext";
import { initials, label } from "../lib/formatters";
import { errorMessage } from "../lib/api";
const groups = [
  [
    "Workspace",
    [
      ["Overview", "/admin", LayoutDashboard],
      ["Students", "/admin/students", Users],
      ["Books", "/admin/books", Library],
      ["Categories", "/admin/categories", Tags],
      ["Inventory", "/admin/inventory", Boxes],
    ],
  ],
  [
    "Circulation",
    [
      ["Issue book", "/admin/issue", BookPlus],
      ["Return book", "/admin/return", BookCheck],
      ["Active loans", "/admin/loans", Clock],
      ["Overdue loans", "/admin/overdue", TriangleAlert],
      ["Loan history", "/admin/history", History],
      ["Fines & payments", "/admin/fines", IndianRupee],
    ],
  ],
  [
    "Management",
    [
      ["Reports", "/admin/reports", ChartNoAxesCombined],
      ["Audit logs", "/admin/audit", ClipboardList, "ADMIN"],
      ["Settings", "/admin/settings", Settings, "ADMIN"],
    ],
  ],
];
export function Sidebar({ close }) {
  const { user } = useAuth();
  return (
    <>
      <Link className="brand" to="/admin" onClick={close}>
        <span className="brand-mark">
          <BookOpen size={21} />
        </span>
        <span className="brand-name">
          libra<span className="brand-dot">.</span>
        </span>
      </Link>
      <div className="workspace-label">LIBRARY WORKSPACE</div>
      <nav aria-label="Main navigation">
        {groups.map(([title, links]) => (
          <div className="nav-group" key={title}>
            <div className="nav-label">{title}</div>
            {links
              .filter((l) => !l[3] || l[3] === user.role)
              .map(([text, to, Icon]) => (
                <NavLink
                  title={text}
                  key={to}
                  to={to}
                  end={to === "/admin" || to === "/admin/loans"}
                  onClick={close}
                >
                  <Icon size={18} />
                  <span>{text}</span>
                </NavLink>
              ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="live-dot" />
        <span>Libra Library System</span>
      </div>
    </>
  );
}
export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false),
    [mobile, setMobile] = useState(false),
    [leaving, setLeaving] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation(),
    navigate = useNavigate();
  const current =
    groups
      .flatMap((g) => g[1])
      .filter((l) => location.pathname.startsWith(l[1]))
      .sort((a, b) => b[1].length - a[1].length)[0]?.[0] || "Workspace";
  return (
    <div className={`app-shell ${collapsed ? "collapsed" : ""}`}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar">
        <Sidebar />
      </aside>
      <Dialog.Root open={mobile} onOpenChange={setMobile}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="mobile-sidebar">
            <Dialog.Title className="sr-only">Navigation</Dialog.Title>
            <Dialog.Description className="sr-only">
              Library workspace navigation
            </Dialog.Description>
            <Dialog.Close
              className="mobile-close icon-btn"
              aria-label="Close navigation"
            >
              <X />
            </Dialog.Close>
            <Sidebar close={() => setMobile(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <div className="workspace">
        <header className="topbar">
          <button
            className="icon-btn desktop-only"
            aria-label="Toggle sidebar"
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeftClose size={19} />
          </button>
          <button
            className="icon-btn mobile-only"
            aria-label="Open navigation"
            onClick={() => setMobile(true)}
          >
            <Menu size={21} />
          </button>
          <div className="breadcrumbs">
            <span>Workspace</span>
            <span>/</span>
            <strong>{current}</strong>
          </div>
          <div className="topbar-right">
            <Link
              to="/admin/notifications"
              className="icon-btn"
              aria-label="Notifications"
            >
              <Bell size={20} />
            </Link>
            <Dropdown.Root>
              <Dropdown.Trigger className="profile-menu">
                <span className="avatar">{initials(user.name)}</span>
                <span className="profile-text">
                  <strong>{user.name}</strong>
                  <small>{label(user.role)}</small>
                </span>
                <ChevronDown size={15} />
              </Dropdown.Trigger>
              <Dropdown.Portal>
                <Dropdown.Content
                  className="dropdown"
                  sideOffset={8}
                  align="end"
                >
                  <Dropdown.Label>{user.email}</Dropdown.Label>
                  <Dropdown.Item onSelect={() => navigate("/change-password")}>
                    <KeyRound size={16} />
                    Change password
                  </Dropdown.Item>
                  <Dropdown.Item
                    disabled={leaving}
                    onSelect={async () => {
                      setLeaving(true);
                      try {
                        await logout();
                        navigate("/admin/login", { replace: true });
                      } catch (e) {
                        toast.error(errorMessage(e));
                      } finally {
                        setLeaving(false);
                      }
                    }}
                  >
                    <LogOut size={16} />
                    {leaving ? "Signing out…" : "Sign out"}
                  </Dropdown.Item>
                </Dropdown.Content>
              </Dropdown.Portal>
            </Dropdown.Root>
          </div>
        </header>
        <main id="main" className="main-content">
          <Outlet />
        </main>
        <footer className="workspace-footer">
          <span>Libra · Library Management System</span>
          <span>All dates in Asia/Kolkata</span>
        </footer>
      </div>
    </div>
  );
}

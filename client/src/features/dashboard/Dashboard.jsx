import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Users,
  Library,
  Boxes,
  Clock,
  ArrowUpRight,
  BookPlus,
  BookCheck,
} from "lucide-react";
import { useResource } from "../../hooks/useResource";
import { useAuth } from "../auth/AuthContext";
import {
  PageHeader,
  QueryState,
  Stat,
  Table,
  Status,
  Empty,
} from "../../components/common/UI";
import { money, date, timestamp } from "../../lib/formatters";
const colors = [
  "#2563eb",
  "#93c5fd",
  "#fbbf24",
  "#dc2626",
  "#94a3b8",
  "#64748b",
  "#cbd5e1",
];
export default function Dashboard() {
  const { user } = useAuth();
  const [range, setRange] = useState({}),
    [period, setPeriod] = useState("weekly");
  const q = useResource("/dashboard/admin", { ...range, limit: 6 });
  return (
    <>
      <PageHeader
        eyebrow="YOUR LIBRARY, AT A GLANCE"
        title="Library overview"
        description={`Welcome back, ${user.name.split(" ")[0]}. Here’s what’s happening in your library.`}
      >
        <Link className="btn secondary" to="/admin/return">
          <BookCheck size={17} />
          Return book
        </Link>
        <Link className="btn primary" to="/admin/issue">
          <BookPlus size={17} />
          Issue book
        </Link>
      </PageHeader>
      {q.isError && (range.from || range.to) && <button className="btn secondary" onClick={()=>setRange({})}>Reset date range</button>}
      <QueryState query={q}>
        {(d) => (
          <>
            <div className="stats-grid">
              <Stat
                label="Registered students"
                value={d.students.total.toLocaleString("en-IN")}
                detail={`${d.students.active} active · ${d.students.suspended} suspended`}
                icon={Users}
              />
              <Stat
                label="Book titles"
                value={d.books.totalUnique.toLocaleString("en-IN")}
                detail={`${d.books.totalCopies} physical copies`}
                icon={Library}
              />
              <Stat
                label="Available copies"
                value={d.inventoryDistribution.AVAILABLE}
                detail={`${d.inventoryDistribution.BORROWED} currently borrowed`}
                icon={Boxes}
              />
              <Stat
                label="Active loans"
                value={d.loans.active}
                detail={`${d.loans.overdue} overdue · requires attention`}
                icon={Clock}
              />
            </div>
            <div className="insight-strip">
              <div>
                <span className="live-dot" />
                <strong>Today’s circulation</strong>
              </div>
              <span>
                <b>{d.loans.issuedToday}</b> books issued
              </span>
              <span>
                <b>{d.loans.returnedToday}</b> books returned
              </span>
              <Link to="/admin/overdue">
                Review overdue loans <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className="charts-grid">
              <section className="card">
                <div className="section-heading">
                  <div>
                    <h2>Circulation activity</h2>
                    <p>Books issued and returned</p>
                  </div>
                  <select
                    aria-label="Chart grouping"
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                  >
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
                <div className="range-controls">
                  <label>
                    From{" "}
                    <input
                      type="date"
                      value={range.from || ""}
                      onChange={(e) =>
                        setRange({
                          ...range,
                          from: e.target.value || undefined,
                        })
                      }
                    />
                  </label>
                  <label>
                    To{" "}
                    <input
                      type="date"
                      value={range.to || ""}
                      onChange={(e) =>
                        setRange({ ...range, to: e.target.value || undefined })
                      }
                    />
                  </label>
                </div>
                {d.activity[period].length ? (
                  <div
                    className="chart"
                    role="img"
                    aria-label="Circulation activity chart"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={d.activity[period]}
                        margin={{ top: 12, right: 10, left: -20, bottom: 0 }}
                      >
                        <CartesianGrid vertical={false} stroke="#e8edf3" />
                        <XAxis
                          dataKey="period"
                          tick={{ fontSize: 11 }}
                          tickFormatter={(x) => x.slice(5)}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip />
                        <Area
                          isAnimationActive={false}
                          name="Issued"
                          type="monotone"
                          dataKey="issued"
                          stroke="#2563eb"
                          fill="#dbeafe"
                          strokeWidth={2}
                        />
                        <Area
                          isAnimationActive={false}
                          name="Returned"
                          type="monotone"
                          dataKey="returned"
                          stroke="#16a34a"
                          fill="#dcfce7"
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <Empty title="No circulation in this period" />
                )}
                <div className="chart-legend">
                  <span>
                    <i style={{ background: "#2563eb" }} />
                    Issued
                  </span>
                  <span>
                    <i style={{ background: "#16a34a" }} />
                    Returned
                  </span>
                </div>
              </section>
              <section className="card">
                <div className="section-heading">
                  <div>
                    <h2>Inventory distribution</h2>
                    <p>Every physical copy, accounted for</p>
                  </div>
                </div>
                <div className="donut">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        isAnimationActive={false}
                        data={Object.entries(d.inventoryDistribution).map(
                          ([name, value]) => ({ name, value }),
                        )}
                        dataKey="value"
                        innerRadius={62}
                        outerRadius={87}
                        paddingAngle={2}
                      >
                        {Object.keys(d.inventoryDistribution).map((name, i) => (
                          <Cell key={name} fill={colors[i % colors.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="donut-center">
                    <strong>{d.books.totalCopies}</strong>
                    <small>Total copies</small>
                  </div>
                </div>
                <div className="inventory-legend">
                  {Object.entries(d.inventoryDistribution).map(
                    ([name, value], i) => (
                      <div key={name}>
                        <i style={{ background: colors[i % colors.length] }} />
                        <span>{name.toLowerCase()}</span>
                        <b>{value}</b>
                      </div>
                    ),
                  )}
                </div>
              </section>
            </div>
            <div className="stats-grid finance-stats">
              <Stat
                label="Outstanding finalized fines"
                value={money(d.fines.outstanding)}
                detail="Unsettled balance on finalized fines"
              />
              <Stat
                label="Collected fines"
                value={money(d.fines.totalCollected)}
                detail="Manually recorded settlements"
              />
              <Stat
                label="Estimated overdue fines"
                value={money(d.fines.estimatedActiveOverdue)}
                detail="Active loans · not yet finalized"
              />
              <Stat
                label="Overdue loans"
                value={d.loans.overdue}
                detail="Due dates are inclusive"
              />
            </div>
            <div className="bottom-grid">
              <section className="card table-card">
                <div className="section-heading">
                  <div>
                    <h2>Recent transactions</h2>
                    <p>Latest activity across your library</p>
                  </div>
                  <Link to="/admin/history">
                    View all <ArrowUpRight size={15} />
                  </Link>
                </div>
                <Table
                  columns={[
                    {
                      key: "book",
                      title: "Book",
                      render: (r) => (
                        <Link to={`/admin/loans/${r.id}`} className="text-link">
                          {r.bookCopy.book.title}
                        </Link>
                      ),
                    },
                    {
                      key: "student",
                      title: "Student",
                      render: (r) => (
                        <div>
                          {r.student.user.name}
                          <small>{r.student.enrollmentNumber}</small>
                        </div>
                      ),
                    },
                    {
                      key: "issuedAt",
                      title: "Issued",
                      render: (r) => date(r.issuedAt),
                    },
                    {
                      key: "status",
                      title: "Status",
                      render: (r) => <Status value={r.status} />,
                    },
                  ]}
                  rows={d.recentTransactions}
                />
              </section>
              <section className="card">
                <div className="section-heading">
                  <div>
                    <h2>Most borrowed</h2>
                    <p>Popular in this date range</p>
                  </div>
                </div>
                {d.popularBooks.length ? (
                  d.popularBooks.map((b, i) => (
                    <Link
                      className="popular-book"
                      key={b.id}
                      to={`/admin/books/${b.id}`}
                    >
                      <span className="rank">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span>
                        <strong>{b.title}</strong>
                        <small>{b.author}</small>
                      </span>
                      <b>{b.borrowCount}</b>
                    </Link>
                  ))
                ) : (
                  <Empty />
                )}
              </section>
            </div>
            <p className="updated-note">
              Updated {timestamp(new Date(q.dataUpdatedAt).toISOString())}
            </p>
          </>
        )}
      </QueryState>
    </>
  );
}

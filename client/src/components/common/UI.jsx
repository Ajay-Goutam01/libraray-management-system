import { useState } from "react";
import { Link } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import {
  X,
  Search,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  AlertCircle,
  Inbox,
  LoaderCircle,
} from "lucide-react";
import { errorMessage } from "../../lib/api";
import { label } from "../../lib/formatters";
export function Button({ variant = "primary", busy, children, ...props }) {
  return (
    <button
      className={`btn ${variant}`}
      {...props}
      disabled={busy || props.disabled}
    >
      {busy && <LoaderCircle size={16} className="spin" />}
      {children}
    </button>
  );
}
export function PageHeader({ title, description, children, eyebrow }) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}
export function Status({ value }) {
  return (
    <span className={`status status-${String(value).toLowerCase()}`}>
      {label(value) || "—"}
    </span>
  );
}
export function Loading() {
  return (
    <div role="status" aria-label="Loading" className="skeleton-grid">
      {[1, 2, 3].map((i) => (
        <div key={i} className="skeleton" />
      ))}
    </div>
  );
}
export function ErrorState({ error, retry }) {
  return (
    <div role="alert" className="state">
      <AlertCircle />
      <h3>We couldn’t load this information</h3>
      <p>{errorMessage(error)}</p>
      {retry && (
        <Button variant="secondary" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  );
}
export function Empty({
  title = "No records found",
  message = "Try adjusting your search or filters.",
}) {
  return (
    <div className="state">
      <Inbox />
      <h3>{title}</h3>
      <p>{message}</p>
    </div>
  );
}
export function QueryState({ query, children }) {
  if (query.isPending) return <Loading />;
  if (query.isError)
    return <ErrorState error={query.error} retry={query.refetch} />;
  return typeof children === "function" ? children(query.data) : children;
}
export function SearchInput({ value, onChange, placeholder = "Search…" }) {
  return (
    <label className="search">
      <Search size={17} />
      <span className="sr-only">{placeholder}</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
export function SelectFilter({ label: name, value, onChange, options }) {
  return (
    <label className="filter">
      <span className="sr-only">{name}</span>
      <select
        aria-label={name}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">All {name.toLowerCase()}</option>
        {options.map((o) => (
          <option key={o.value ?? o} value={o.value ?? o}>
            {o.label ?? label(o)}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Table({ columns, rows = [], caption = "Records" }) {
  return rows.length ? (
    <div className="table-scroll">
      <table>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col">
                {c.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id || i}>
              {columns.map((c) => (
                <td key={c.key}>
                  {c.render ? c.render(r) : (r[c.key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty />
  );
}
export function Pagination({ data, onPage }) {
  if (!data) return null;
  const pages = Math.max(
    1,
    data.totalPages ?? Math.ceil(data.total / data.limit),
  );
  return (
    <div className="pagination">
      <span>
        {data.total.toLocaleString("en-IN")} records · Page {data.page} of{" "}
        {pages}
      </span>
      <div className="actions">
        <Button
          variant="secondary"
          aria-label="Previous page"
          disabled={data.page <= 1}
          onClick={() => onPage(data.page - 1)}
        >
          <ChevronLeft size={16} />
        </Button>
        <Button
          variant="secondary"
          aria-label="Next page"
          disabled={data.page >= pages}
          onClick={() => onPage(data.page + 1)}
        >
          <ChevronRight size={16} />
        </Button>
      </div>
    </div>
  );
}
export function Modal({ open, onClose, title, description, children }) {
  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <div className="dialog-head">
            <div>
              <Dialog.Title>{title}</Dialog.Title>
              <Dialog.Description>
                {description || "Review the details below."}
              </Dialog.Description>
            </div>
            <Dialog.Close className="icon-btn" aria-label="Close dialog">
              <X size={20} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Confirm({
  open,
  onClose,
  title,
  description,
  onConfirm,
  busy,
  danger = false,
}) {
  return (
    <Modal {...{ open, onClose, title, description }}>
      <div className="dialog-actions">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button
          variant={danger ? "danger" : "primary"}
          busy={busy}
          onClick={onConfirm}
        >
          Confirm
        </Button>
      </div>
    </Modal>
  );
}
export function Cover({ book }) {
  const [failed, setFailed] = useState(false);
  return book.coverImageUrl && !failed ? (
    <img
      className="cover"
      src={book.coverImageUrl}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  ) : (
    <div className="cover placeholder">
      <BookOpen size={20} />
    </div>
  );
}
export function BookCell({ book }) {
  return (
    <div className="book-cell">
      <Cover book={book} />
      <div>
        <Link className="text-link" to={`/admin/books/${book.id}`}>
          {book.title}
        </Link>
        <small>{book.author}</small>
      </div>
    </div>
  );
}
export function Stat({ label: title, value, detail, icon: Icon }) {
  return (
    <div className="stat">
      <div className="stat-top">
        <span>{title}</span>
        {Icon && <Icon size={17} />}
      </div>
      <strong>{value ?? "—"}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}
export function Details({ items }) {
  return (
    <dl className="details">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
export function InlineError({ error }) {
  return error ? (
    <div className="inline-error" role="alert">
      {errorMessage(error)}
    </div>
  ) : null;
}

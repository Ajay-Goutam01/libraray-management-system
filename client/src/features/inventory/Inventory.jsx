import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import {
  useResource,
  useFilters,
  useDebounce,
  useWrite,
} from "../../hooks/useResource";
import { schemaFor, field, conditions, copyStatuses } from "../../lib/forms";
import { date } from "../../lib/formatters";
import {
  PageHeader,
  Button,
  SearchInput,
  SelectFilter,
  Status,
  QueryState,
  Stat,
  Modal,
  Details,
} from "../../components/common/UI";
import EntityForm from "../../components/forms/EntityForm";
import ResourceTable from "../../components/tables/ResourceTable";
import RecordLookup from "../../components/forms/RecordLookup";
export function CopyCreator({ bookId, onClose }) {
  const [bulk, setBulk] = useState(false),
    m = useWrite();
  return (
    <>
      <div className="tabs">
        <button
          onClick={() => setBulk(false)}
          className={!bulk ? "active" : ""}
        >
          Individual copy
        </button>
        <button onClick={() => setBulk(true)} className={bulk ? "active" : ""}>
          Bulk copies
        </button>
      </div>
      <EntityForm
        key={String(bulk)}
        schema={schemaFor(`/books/{id}/copies${bulk ? "/bulk" : ""}`)}
        fields={[
          ...(bulk
            ? [
                field("quantity", "Quantity", {
                  type: "number",
                  min: 1,
                  max: 100,
                  required: true,
                }),
                field("prefix", "Accession prefix"),
              ]
            : [
                field("accessionNumber", "Accession number", {
                  required: true,
                }),
                field("barcode", "Barcode"),
              ]),
          field("condition", "Condition", {
            type: "select",
            options: conditions,
          }),
          field("acquiredAt", "Acquired date", { type: "date" }),
        ]}
        values={
          bulk ? { quantity: 1, condition: "GOOD" } : { condition: "GOOD" }
        }
        onCancel={onClose}
        submitLabel="Create copies"
        onSubmit={async (data) => {
          await m.mutateAsync({
            path: `/books/${bookId}/copies${bulk ? "/bulk" : ""}`,
            data,
          });
          toast.success("Copies created");
          onClose();
        }}
      />
    </>
  );
}
export function CopyTable({ bookId }) {
  const { params, set } = useFilters();
  const q = useResource(`/books/${bookId}/copies`, params);
  return (
    <ResourceTable
      query={q}
      onPage={(v) => set("page", v)}
      columns={copyColumns(false)}
    />
  );
}
function copyColumns(withBook = true) {
  return [
    ...(withBook
      ? [
          {
            key: "book",
            title: "Book",
            render: (r) => (
              <Link to={`/admin/books/${r.bookId}`} className="text-link">
                {r.book?.title}
              </Link>
            ),
          },
        ]
      : []),
    {
      key: "accessionNumber",
      title: "Accession number",
      render: (r) => (
        <Link className="text-link" to={`/admin/inventory/${r.id}`}>
          {r.accessionNumber}
        </Link>
      ),
    },
    { key: "barcode", title: "Barcode" },
    {
      key: "condition",
      title: "Condition",
      render: (r) => <Status value={r.condition} />,
    },
    {
      key: "status",
      title: "Status",
      render: (r) => <Status value={r.status} />,
    },
  ];
}
export default function Inventory() {
  const { filters, params, set } = useFilters(),
    [search, setSearch] = useState(""),
    [create, setCreate] = useState(false),
    [book, setBook] = useState();
  const q = useResource("/inventory/copies", {
      ...params,
      search: useDebounce(search),
    }),
    summary = useResource("/inventory/summary");
  return (
    <>
      <PageHeader
        title="Physical inventory"
        eyebrow="COLLECTIONS"
        description="Track the condition and availability of every copy."
      >
        <Button onClick={() => setCreate(true)}>
          <Plus size={17} />
          Add copies
        </Button>
      </PageHeader>
      <QueryState query={summary}>
        {(s) => (
          <div className="stats-grid">
            {["AVAILABLE", "BORROWED", "DAMAGED", "LOST"].map((k) => (
              <Stat
                key={k}
                label={k.toLowerCase()}
                value={s.byStatus[k] || 0}
              />
            ))}
          </div>
        )}
      </QueryState>
      <div className="toolbar">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            set("page", 1);
          }}
          placeholder="Search accession, barcode or book title"
        />
        <SelectFilter
          label="Status"
          value={filters.status}
          onChange={(v) => set("status", v)}
          options={copyStatuses}
        />
      </div>
      <ResourceTable
        query={q}
        onPage={(v) => set("page", v)}
        columns={copyColumns()}
      />
      <Modal
        open={create}
        onClose={() => {
          setCreate(false);
          setBook(undefined);
        }}
        title={book ? `Add copies · ${book.title}` : "Choose a book"}
      >
        {book ? (
          <CopyCreator
            bookId={book.id}
            onClose={() => {
              setCreate(false);
              setBook(undefined);
            }}
          />
        ) : (
          <RecordLookup
            path="/books"
            label="Search book title, author or ISBN"
            params={{ isArchived: "false" }}
            render={(b) => (
              <div>
                <strong>{b.title}</strong>
                <small>{b.author}</small>
              </div>
            )}
            onSelect={setBook}
          />
        )}
      </Modal>
    </>
  );
}
export function CopyDetail() {
  const { id } = useParams(),
    q = useResource(`/inventory/copies/${id}`),
    m = useWrite();
  const [editing, setEditing] = useState();
  return (
    <QueryState query={q}>
      {(c) => {
        const locked = ["BORROWED", "RESERVED", "LOST"].includes(c.status);
        return (
          <>
            <PageHeader
              title={c.accessionNumber}
              description={c.book.title}
              eyebrow="PHYSICAL COPY"
            >
              <Button
                variant="secondary"
                disabled={locked}
                onClick={() => setEditing("details")}
              >
                Edit condition & barcode
              </Button>
              <Button disabled={locked} onClick={() => setEditing("status")}>
                Change status
              </Button>
            </PageHeader>
            <section className="card">
              <Details
                items={[
                  ["Status", <Status value={c.status} />],
                  ["Condition", <Status value={c.condition} />],
                  ["Barcode", c.barcode],
                  ["Shelf", c.book.shelfLocation],
                  ["Acquired", date(c.acquiredAt)],
                  [
                    "Book",
                    <Link className="text-link" to={`/admin/books/${c.bookId}`}>
                      {c.book.title}
                    </Link>,
                  ],
                ]}
              />
              {locked && (
                <p className="notice">
                  This copy is controlled by the circulation workflow. Manual
                  changes are unavailable.
                </p>
              )}
            </section>
            <Modal
              open={!!editing}
              onClose={() => setEditing(undefined)}
              title={editing === "status" ? "Change copy status" : "Edit copy"}
            >
              {editing && (
                <EntityForm
                  schema={schemaFor(
                    `/inventory/copies/{id}${editing === "status" ? "/status" : ""}`,
                    "patch",
                  )}
                  fields={
                    editing === "status"
                      ? [
                          field("status", "Status", {
                            type: "select",
                            options: [
                              "AVAILABLE",
                              "MAINTENANCE",
                              "DAMAGED",
                              "WITHDRAWN",
                            ],
                            required: true,
                          }),
                        ]
                      : [
                          field("condition", "Condition", {
                            type: "select",
                            options: conditions,
                          }),
                          field("barcode", "Barcode"),
                        ]
                  }
                  values={
                    editing === "status"
                      ? { status: c.status }
                      : { condition: c.condition, barcode: c.barcode || "" }
                  }
                  onCancel={() => setEditing(undefined)}
                  onSubmit={async (data) => {
                    await m.mutateAsync({
                      method: "patch",
                      path: `/inventory/copies/${id}${editing === "status" ? "/status" : ""}`,
                      data,
                    });
                    setEditing(undefined);
                    toast.success("Copy updated");
                  }}
                  notice="The server checks active loans and reservations before applying changes."
                />
              )}
            </Modal>
          </>
        );
      }}
    </QueryState>
  );
}

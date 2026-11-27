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
import { schemaFor, bookFields } from "../../lib/forms";
import {
  PageHeader,
  Button,
  BookCell,
  SearchInput,
  SelectFilter,
  Modal,
  Confirm,
  QueryState,
  Details,
  Cover,
  Stat,
} from "../../components/common/UI";
import EntityForm from "../../components/forms/EntityForm";
import ResourceTable from "../../components/tables/ResourceTable";
import { CopyTable, CopyCreator } from "../inventory/Inventory";
export function BookEditor({ book, onClose }) {
  const [search, setSearch] = useState("");
  const categories = useResource("/categories", {
    search: useDebounce(search),
    limit: 100,
  });
  const m = useWrite();
  return (
    <>
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Find a category for this book"
      />
      <QueryState query={categories}>
        {(d) => (
          <EntityForm
            fields={bookFields([
              ...d.items,
              ...(book?.category &&
              !d.items.some((c) => c.id === book.category.id)
                ? [book.category]
                : []),
            ])}
            schema={schemaFor(
              book ? "/books/{id}" : "/books",
              book ? "patch" : "post",
            )}
            values={
              book
                ? Object.fromEntries(
                    bookFields([]).map((f) => [f.name, book[f.name] ?? ""]),
                  )
                : {
                    language: "English",
                    edition: "1",
                    publicationYear: new Date().getFullYear(),
                  }
            }
            onCancel={onClose}
            submitLabel={book ? "Save book" : "Create book"}
            onSubmit={async (data) => {
              await m.mutateAsync({
                method: book ? "patch" : "post",
                path: book ? `/books/${book.id}` : "/books",
                data,
              });
              toast.success(book ? "Book updated" : "Book created");
              onClose();
            }}
          />
        )}
      </QueryState>
    </>
  );
}
export default function Books() {
  const { filters, params, set } = useFilters({ isArchived: "false" }),
    [search, setSearch] = useState(""),
    [create, setCreate] = useState(false);
  const q = useResource("/books", { ...params, search: useDebounce(search) });
  const categories = useResource("/categories", { limit: 100 });
  return (
    <>
      <PageHeader
        eyebrow="COLLECTIONS"
        title="Books"
        description="Build and maintain your library’s collection."
      >
        <Button onClick={() => setCreate(true)}>
          <Plus size={17} />
          Add book
        </Button>
      </PageHeader>
      <div className="toolbar">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            set("page", 1);
          }}
          placeholder="Search title, author or ISBN"
        />
        <SelectFilter
          label="Categories"
          value={filters.categoryId}
          onChange={(v) => set("categoryId", v)}
          options={(categories.data?.items || []).map((c) => ({
            value: c.id,
            label: c.name,
          }))}
        />
        <SelectFilter
          label="Availability"
          value={filters.availability}
          onChange={(v) => set("availability", v)}
          options={[
            { value: "true", label: "Available" },
            { value: "false", label: "No available copies" },
          ]}
        />
        <SelectFilter
          label="Archive state"
          value={filters.isArchived}
          onChange={(v) => set("isArchived", v)}
          options={[
            { value: "false", label: "Current collection" },
            { value: "true", label: "Archived" },
          ]}
        />
      </div>
      <ResourceTable
        query={q}
        onPage={(v) => set("page", v)}
        columns={[
          { key: "book", title: "Book", render: (r) => <BookCell book={r} /> },
          { key: "isbn", title: "ISBN" },
          {
            key: "category",
            title: "Category",
            render: (r) => r.category?.name,
          },
          {
            key: "inventory",
            title: "Copies",
            render: (r) => (
              <span>
                <b>{r.inventory.available}</b> available / {r.inventory.total}{" "}
                total
              </span>
            ),
          },
          { key: "shelfLocation", title: "Shelf" },
          {
            key: "actions",
            title: "",
            render: (r) => (
              <Link className="text-link" to={`/admin/books/${r.id}`}>
                View book →
              </Link>
            ),
          },
        ]}
      />
      <Modal open={create} onClose={() => setCreate(false)} title="Add book">
        <BookEditor onClose={() => setCreate(false)} />
      </Modal>
    </>
  );
}
export function BookDetail() {
  const { id } = useParams(),
    q = useResource(`/books/${id}`);
  const [edit, setEdit] = useState(false),
    [archive, setArchive] = useState(false),
    [copy, setCopy] = useState(false);
  const m = useWrite();
  return (
    <QueryState query={q}>
      {(b) => (
        <>
          <PageHeader
            title={b.title}
            description={b.author}
            eyebrow={b.isArchived ? "ARCHIVED BOOK" : "BOOK DETAILS"}
          >
            <Button variant="secondary" onClick={() => setEdit(true)}>
              Edit book
            </Button>
            <Button variant="secondary" onClick={() => setArchive(true)}>
              {b.isArchived ? "Restore" : "Archive"}
            </Button>
            <Button onClick={() => setCopy(true)}>
              <Plus size={16} />
              Add copies
            </Button>
          </PageHeader>
          <div className="card book-detail">
            <Cover book={b} />
            <div>
              <Details
                items={[
                  ["ISBN", b.isbn],
                  ["Category", b.category?.name],
                  ["Publisher", b.publisher],
                  ["Publication year", b.publicationYear],
                  ["Edition", b.edition],
                  ["Language", b.language],
                  ["Shelf", b.shelfLocation],
                ]}
              />
              <p>{b.description}</p>
            </div>
          </div>
          <div className="stats-grid">
            {["total", "available", "borrowed", "lost"].map((k) => (
              <Stat
                key={k}
                label={`${k[0].toUpperCase() + k.slice(1)} copies`}
                value={b.inventory[k]}
              />
            ))}
          </div>
          <h2 className="section-title">Physical copies</h2>
          <CopyTable bookId={id} />
          <Modal open={edit} onClose={() => setEdit(false)} title="Edit book">
            <BookEditor book={b} onClose={() => setEdit(false)} />
          </Modal>
          <Modal
            open={copy}
            onClose={() => setCopy(false)}
            title="Add physical copies"
          >
            <CopyCreator bookId={id} onClose={() => setCopy(false)} />
          </Modal>
          <Confirm
            open={archive}
            onClose={() => setArchive(false)}
            title={`${b.isArchived ? "Restore" : "Archive"} this book?`}
            description={
              b.isArchived
                ? "The title will be visible in the student catalog again."
                : "Books with active loans or reservations cannot be archived."
            }
            busy={m.isPending}
            onConfirm={async () => {
              try {
                await m.mutateAsync({
                  method: "patch",
                  path: `/books/${id}/${b.isArchived ? "restore" : "archive"}`,
                  data: {},
                });
                setArchive(false);
                toast.success("Collection updated");
              } catch {
                /* mutation feedback */
              }
            }}
          />
        </>
      )}
    </QueryState>
  );
}

import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LayoutGrid, List } from "lucide-react";
import {
  Button,
  Cover,
  Details,
  Empty,
  Modal,
  PageHeader,
  Pagination,
  QueryState,
  SearchInput,
  SelectFilter,
  Status,
  Table,
} from "../../components/common/UI";
import RecordLookup from "../../components/forms/RecordLookup";
import { useDebounce, useFilters, useResource } from "../../hooks/useResource";

function Availability({ book }) {
  const available = book.inventory.available;
  return (
    <div>
      <Status value={available > 0 ? "AVAILABLE" : "UNAVAILABLE"} />
      <small>
        {available} of {book.inventory.total} copies available
      </small>
    </div>
  );
}

export default function Catalog() {
  const [view, setView] = useState("grid");
  const [category, setCategory] = useState(null);
  const [choosing, setChoosing] = useState(false);
  const { filters, params, set } = useFilters({ search: "", language: "" });
  const search = useDebounce(filters.search.trim());
  const language = useDebounce(filters.language.trim());
  const query = useResource("/books", {
    ...params,
    search: search || undefined,
    language: language || undefined,
  });
  const selectCategory = (selected) => {
    setCategory(selected);
    set("categoryId", selected?.id);
    setChoosing(false);
  };

  return (
    <>
      <PageHeader
        title="Browse Books"
        description="Search the catalog and check which copies are available."
      >
        <div
          className="student-view-switch"
          role="group"
          aria-label="Catalog view"
        >
          <button
            className="icon-btn"
            type="button"
            aria-label="Grid view"
            aria-pressed={view === "grid"}
            onClick={() => setView("grid")}
          >
            <LayoutGrid size={18} />
          </button>
          <button
            className="icon-btn"
            type="button"
            aria-label="List view"
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
          >
            <List size={18} />
          </button>
        </div>
      </PageHeader>
      <div className="toolbar student-filters">
        <SearchInput
          value={filters.search}
          onChange={(value) => set("search", value.slice(0, 200))}
          placeholder="Search title, author or ISBN"
        />
        <label className="student-field">
          <span>Language</span>
          <input
            value={filters.language}
            onChange={(e) => set("language", e.target.value)}
            maxLength={100}
            placeholder="Any language"
          />
        </label>
        <SelectFilter
          label="Availability"
          value={filters.availability}
          onChange={(value) => set("availability", value)}
          options={[
            { value: "true", label: "Available now" },
            { value: "false", label: "Unavailable" },
          ]}
        />
        <Button variant="secondary" onClick={() => setChoosing(true)}>
          {category?.name || "Filter by category"}
        </Button>
        {category && (
          <Button variant="ghost" onClick={() => selectCategory(null)}>
            Clear category
          </Button>
        )}
      </div>
      <Modal
        open={choosing}
        onClose={() => setChoosing(false)}
        title="Choose a category"
        description="Search and select a catalog category."
      >
        {choosing && (
          <RecordLookup
            path="/categories"
            label="Search categories"
            onSelect={selectCategory}
            render={(item) => item.name}
          />
        )}
      </Modal>
      <QueryState query={query}>
        {({ items, pagination }) => (
          <>
            {!items.length ? (
              <Empty
                title="No books found"
                message="Try changing your search or filters."
              />
            ) : view === "grid" ? (
              <div className="student-book-grid">
                {items.map((book) => (
                  <article className="card student-book-card" key={book.id}>
                    <Link
                      className="student-cover-link"
                      to={`/student/books/${book.id}`}
                      aria-label={`View ${book.title}`}
                    >
                      <Cover book={book} />
                    </Link>
                    <div className="student-book-info">
                      <small>{book.category?.name || "Uncategorized"}</small>
                      <h2>
                        <Link to={`/student/books/${book.id}`}>
                          {book.title}
                        </Link>
                      </h2>
                      <p>{book.author}</p>
                      <Availability book={book} />
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <section className="card table-card">
                <Table
                  caption="Book catalog"
                  rows={items}
                  columns={[
                    {
                      key: "title",
                      title: "Book",
                      render: (book) => (
                        <div className="book-cell">
                          <Cover book={book} />
                          <div>
                            <Link
                              className="text-link"
                              to={`/student/books/${book.id}`}
                            >
                              {book.title}
                            </Link>
                            <small>{book.author}</small>
                          </div>
                        </div>
                      ),
                    },
                    {
                      key: "category",
                      title: "Category",
                      render: (book) => book.category?.name,
                    },
                    { key: "language", title: "Language" },
                    {
                      key: "availability",
                      title: "Availability",
                      render: (book) => <Availability book={book} />,
                    },
                  ]}
                />
              </section>
            )}
            <Pagination
              data={pagination}
              onPage={(page) => set("page", page)}
            />
          </>
        )}
      </QueryState>
    </>
  );
}

export function StudentBook() {
  const { id } = useParams();
  const query = useResource(`/books/${id}`);
  return (
    <>
      <Link className="text-link student-back" to="/student/books">
        ← Back to catalog
      </Link>
      <QueryState query={query}>
        {(book) => (
          <>
            <PageHeader title={book.title} description={book.author} />
            <section className="card student-book-detail">
              <Cover book={book} />
              <div>
                <Availability book={book} />
                <Details
                  items={[
                    ["Category", book.category?.name],
                    ["ISBN", book.isbn],
                    ["Publisher", book.publisher],
                    ["Edition", book.edition],
                    ["Language", book.language],
                    ["Published", book.publicationYear],
                    ["Shelf location", book.shelfLocation],
                  ]}
                />
                <h2>Description</h2>
                <p>
                  {book.description ||
                    "The catalog has no description for this title."}
                </p>
              </div>
            </section>
          </>
        )}
      </QueryState>
    </>
  );
}

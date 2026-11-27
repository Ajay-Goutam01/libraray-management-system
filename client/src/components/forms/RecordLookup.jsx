import { useState } from "react";
import { useResource, useDebounce } from "../../hooks/useResource";
import { SearchInput, QueryState, Pagination, Empty } from "../common/UI";
export default function RecordLookup({
  path,
  label,
  render,
  onSelect,
  params = {},
}) {
  const [search, setSearch] = useState(""),
    [page, setPage] = useState(1);
  const q = useResource(path, {
    ...params,
    search: useDebounce(search),
    page,
    limit: 5,
  });
  return (
    <div className="record-lookup">
      <SearchInput
        placeholder={label}
        value={search}
        onChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
      />
      <QueryState query={q}>
        {(d) => (
          <>
            {d.items.length ? (
              d.items.map((r) => (
                <button
                  type="button"
                  key={r.id}
                  className="lookup-option"
                  onClick={() => onSelect(r)}
                >
                  {render(r)}
                  <span>Select →</span>
                </button>
              ))
            ) : (
              <Empty />
            )}
            <Pagination data={d.pagination} onPage={setPage} />
          </>
        )}
      </QueryState>
    </div>
  );
}

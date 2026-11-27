import { QueryState, Table, Pagination } from "../common/UI";
export default function ResourceTable({ query, columns, onPage, caption }) {
  return (
    <section className="card table-card">
      <QueryState query={query}>
        {(data) => (
          <>
            <Table columns={columns} rows={data.items} caption={caption} />
            <Pagination data={data.pagination} onPage={onPage} />
          </>
        )}
      </QueryState>
    </section>
  );
}

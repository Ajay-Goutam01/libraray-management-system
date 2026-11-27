import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import {
  useResource,
  useDebounce,
  useFilters,
  useWrite,
} from "../../hooks/useResource";
import { schemaFor, field } from "../../lib/forms";
import {
  PageHeader,
  SearchInput,
  Button,
  Modal,
  Confirm,
} from "../../components/common/UI";
import EntityForm from "../../components/forms/EntityForm";
import ResourceTable from "../../components/tables/ResourceTable";
export default function Categories() {
  const [search, setSearch] = useState(""),
    [editing, setEditing] = useState(),
    [remove, setRemove] = useState();
  const { params, set } = useFilters();
  const q = useResource("/categories", {
      ...params,
      search: useDebounce(search),
    }),
    m = useWrite();
  return (
    <>
      <PageHeader
        title="Categories"
        eyebrow="COLLECTIONS"
        description="Keep your collection organized and discoverable."
      >
        <Button onClick={() => setEditing({})}>
          <Plus size={17} />
          Add category
        </Button>
      </PageHeader>
      <div className="toolbar">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            set("page", 1);
          }}
          placeholder="Search categories"
        />
      </div>
      <ResourceTable
        query={q}
        onPage={(v) => set("page", v)}
        columns={[
          {
            key: "name",
            title: "Category",
            render: (r) => <strong>{r.name}</strong>,
          },
          { key: "description", title: "Description" },
          { key: "bookCount", title: "Book titles" },
          {
            key: "actions",
            title: "Actions",
            render: (r) => (
              <div className="actions">
                <Button variant="ghost" onClick={() => setEditing(r)}>
                  Edit
                </Button>
                <Button variant="ghost" onClick={() => setRemove(r)}>
                  Delete
                </Button>
              </div>
            ),
          },
        ]}
      />
      <Modal
        open={!!editing}
        onClose={() => setEditing(undefined)}
        title={editing?.id ? "Edit category" : "Add category"}
      >
        {editing && (
          <EntityForm
            schema={schemaFor(
              editing.id ? "/categories/{id}" : "/categories",
              editing.id ? "patch" : "post",
            )}
            fields={[
              field("name", "Name", { required: true, wide: true }),
              field("description", "Description", {
                type: "textarea",
                wide: true,
              }),
            ]}
            values={{
              name: editing.name || "",
              description: editing.description || "",
            }}
            onCancel={() => setEditing(undefined)}
            onSubmit={async (data) => {
              await m.mutateAsync({
                method: editing.id ? "patch" : "post",
                path: editing.id ? `/categories/${editing.id}` : "/categories",
                data,
              });
              setEditing(undefined);
              toast.success("Category saved");
            }}
          />
        )}
      </Modal>
      <Confirm
        open={!!remove}
        onClose={() => setRemove(undefined)}
        title="Delete category?"
        description={`Delete ${remove?.name}? Categories associated with books cannot be removed.`}
        busy={m.isPending}
        danger
        onConfirm={async () => {
          try {
            await m.mutateAsync({
              method: "delete",
              path: `/categories/${remove.id}`,
            });
            setRemove(undefined);
            toast.success("Category deleted");
          } catch {
            /* feedback handled */
          }
        }}
      />
    </>
  );
}

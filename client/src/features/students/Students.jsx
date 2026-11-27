import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Plus, UserRound } from "lucide-react";
import { toast } from "sonner";
import {
  useResource,
  useFilters,
  useDebounce,
  useWrite,
} from "../../hooks/useResource";
import { write } from "../../lib/api";
import { refreshLibrary } from "../../lib/queryClient";
import { schemaFor, studentFields } from "../../lib/forms";
import { date, dateInput, initials, money } from "../../lib/formatters";
import {
  PageHeader,
  Button,
  SearchInput,
  SelectFilter,
  Status,
  Modal,
  Confirm,
  Details,
  QueryState,
} from "../../components/common/UI";
import EntityForm from "../../components/forms/EntityForm";
import ResourceTable from "../../components/tables/ResourceTable";
export function StudentEditor({ student, onClose, onCreated }) {
  return (
    <EntityForm
      fields={studentFields}
      schema={schemaFor(
        student ? "/students/{id}" : "/students",
        student ? "patch" : "post",
      )}
      values={
        student
          ? {
              name: student.name,
              email: student.email,
              ...Object.fromEntries(
                studentFields
                  .filter((f) => !["name", "email"].includes(f.name))
                  .map((f) => [f.name, student.studentProfile?.[f.name] ?? ""]),
              ),
              admissionDate: dateInput(student.studentProfile?.admissionDate),
            }
          : { semester: 1 }
      }
      onSubmit={async (values) => {
        const result = await write(
          student ? "patch" : "post",
          student ? `/students/${student.id}` : "/students",
          values,
        );
        await refreshLibrary();
        toast.success(student ? "Student updated" : "Student created");
        onCreated?.(result);
        onClose();
      }}
      onCancel={onClose}
      submitLabel={student ? "Save student" : "Create student"}
      notice={
        !student
          ? "A temporary password will be generated and shown once. The student must change it on first login."
          : undefined
      }
    />
  );
}
export function SecretDialog({ secret, onClose }) {
  return (
    <Modal
      open={!!secret}
      onClose={onClose}
      title="Temporary password"
      description="Share this privately with the student. It is shown only until you close this dialog."
    >
      <label className="field">
        <span>Temporary password</span>
        <input readOnly value={secret || ""} autoComplete="off" />
      </label>
      <div className="dialog-actions">
        <Button onClick={onClose}>I’ve saved it securely</Button>
      </div>
    </Modal>
  );
}
export default function Students() {
  const { filters, params, set } = useFilters(),
    [search, setSearch] = useState(""),
    [create, setCreate] = useState(false),
    [secret, setSecret] = useState();
  const q = useResource("/students", {
    ...params,
    search: useDebounce(search),
  });
  return (
    <>
      <PageHeader
        eyebrow="PEOPLE"
        title="Students"
        description="Manage student accounts and library access."
      >
        <Button onClick={() => setCreate(true)}>
          <Plus size={17} />
          Add student
        </Button>
      </PageHeader>
      <div className="toolbar">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            set("page", 1);
          }}
          placeholder="Search name, enrollment or email"
        />
        <input
          aria-label="Department"
          placeholder="Department"
          value={filters.department || ""}
          onChange={(e) => set("department", e.target.value)}
        />
        <SelectFilter
          label="Semester"
          value={filters.semester}
          onChange={(v) => set("semester", v)}
          options={Array.from({ length: 20 }, (_, i) => String(i + 1))}
        />
        <SelectFilter
          label="Status"
          value={filters.status}
          onChange={(v) => set("status", v)}
          options={["ACTIVE", "SUSPENDED", "INACTIVE"]}
        />
      </div>
      <ResourceTable
        query={q}
        onPage={(v) => set("page", v)}
        columns={[
          {
            key: "name",
            title: "Student",
            render: (r) => (
              <Link className="person-cell" to={`/admin/students/${r.id}`}>
                <span className="avatar">{initials(r.name)}</span>
                <span>
                  <strong>{r.name}</strong>
                  <small>{r.email}</small>
                </span>
              </Link>
            ),
          },
          {
            key: "enrollment",
            title: "Enrollment",
            render: (r) => r.studentProfile?.enrollmentNumber,
          },
          {
            key: "department",
            title: "Department",
            render: (r) => r.studentProfile?.department,
          },
          {
            key: "semester",
            title: "Semester",
            render: (r) => r.studentProfile?.semester,
          },
          {
            key: "status",
            title: "Status",
            render: (r) => <Status value={r.status} />,
          },
          {
            key: "actions",
            title: "",
            render: (r) => (
              <Link className="text-link" to={`/admin/students/${r.id}`}>
                View profile →
              </Link>
            ),
          },
        ]}
      />
      <Modal open={create} onClose={() => setCreate(false)} title="Add student">
        <StudentEditor
          onClose={() => setCreate(false)}
          onCreated={(r) => setSecret(r.temporaryPassword)}
        />
      </Modal>
      <SecretDialog secret={secret} onClose={() => setSecret(undefined)} />
    </>
  );
}
export function StudentDetail() {
  const { id } = useParams(),
    q = useResource(`/students/${id}`);
  const [edit, setEdit] = useState(false),
    [action, setAction] = useState(),
    [secret, setSecret] = useState(),
    [pending, setPending] = useState(false),
    [tab, setTab] = useState("loans");
  const { filters, params, set } = useFilters();
  const history = useResource(`/students/${id}/${tab}`, params);
  const mutation = useWrite();
  return (
    <QueryState query={q}>
      {(s) => (
        <>
          <PageHeader
            title={s.name}
            description={s.studentProfile?.enrollmentNumber}
            eyebrow="STUDENT PROFILE"
          >
            <Button variant="secondary" onClick={() => setEdit(true)}>
              Edit student
            </Button>
            <Button
              variant="secondary"
              onClick={() => setAction("reset-password")}
            >
              Reset password
            </Button>
            <Button
              variant={s.status === "ACTIVE" ? "danger" : "primary"}
              onClick={() => setAction("status")}
            >
              {s.status === "ACTIVE" ? "Suspend account" : "Reactivate account"}
            </Button>
          </PageHeader>
          <section className="card">
            <div className="profile-heading">
              <span className="avatar large">
                <UserRound />
              </span>
              <div>
                <Status value={s.status} />
                <p>
                  {s.mustChangePassword
                    ? "Password change required at next login"
                    : "Account password is set"}
                </p>
              </div>
            </div>
            <Details
              items={[
                ["Email", s.email],
                ["Department", s.studentProfile?.department],
                ["Course", s.studentProfile?.course],
                ["Semester", s.studentProfile?.semester],
                ["Academic year", s.studentProfile?.academicYear],
                ["Phone", s.studentProfile?.phone],
                ["Admission date", date(s.studentProfile?.admissionDate)],
              ]}
            />
          </section>
          <div className="tabs">
            {["loans", "fines"].map((t) => (
              <button
                key={t}
                className={tab === t ? "active" : ""}
                onClick={() => {
                  setTab(t);
                  set("page", 1);
                }}
              >
                {t === "loans" ? "Borrowing history" : "Fine history"}
              </button>
            ))}
          </div>
          <ResourceTable
            query={history}
            onPage={(v) => set("page", v)}
            columns={
              tab === "loans"
                ? [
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
                      key: "dueDate",
                      title: "Due date",
                      render: (r) => date(r.dueDate),
                    },
                    {
                      key: "status",
                      title: "Status",
                      render: (r) => <Status value={r.status} />,
                    },
                  ]
                : [
                    {
                      key: "id",
                      title: "Fine",
                      render: (r) => (
                        <Link className="text-link" to={`/admin/fines/${r.id}`}>
                          View fine
                        </Link>
                      ),
                    },
                    {
                      key: "amount",
                      title: "Amount",
                      render: (r) => money(r.amount),
                    },
                    {
                      key: "outstanding",
                      title: "Outstanding",
                      render: (r) => money(r.outstanding),
                    },
                    {
                      key: "status",
                      title: "Status",
                      render: (r) => <Status value={r.status} />,
                    },
                  ]
            }
            key={`${tab}-${filters.page}`}
          />
          <Modal
            open={edit}
            onClose={() => setEdit(false)}
            title="Edit student"
          >
            <StudentEditor student={s} onClose={() => setEdit(false)} />
          </Modal>
          <Confirm
            open={!!action}
            onClose={() => !pending && setAction(undefined)}
            title={
              action === "status"
                ? "Change student access?"
                : "Reset student password?"
            }
            description="This action revokes the student’s existing sessions."
            busy={pending || mutation.isPending}
            danger={action === "status" && s.status === "ACTIVE"}
            onConfirm={async () => {
              setPending(true);
              try {
                if (action === "reset-password") {
                  const result = await write(
                    "post",
                    `/students/${id}/reset-password`,
                    {},
                  );
                  setSecret(result.temporaryPassword);
                  await refreshLibrary();
                } else
                  await mutation.mutateAsync({
                    method: "patch",
                    path: `/students/${id}/status`,
                    data: {
                      status: s.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                    },
                  });
                setAction(undefined);
                toast.success("Student account updated");
              } catch (e) {
                if (action === "reset-password")
                  toast.error(
                    e.response?.data?.message || "Password reset failed",
                  );
              } finally {
                setPending(false);
              }
            }}
          />
          <SecretDialog secret={secret} onClose={() => setSecret(undefined)} />
        </>
      )}
    </QueryState>
  );
}

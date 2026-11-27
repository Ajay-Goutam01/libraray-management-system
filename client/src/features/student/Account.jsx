import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Button,
  Confirm,
  Details,
  PageHeader,
  QueryState,
  Status,
  Table,
} from "../../components/common/UI";
import EntityForm from "../../components/forms/EntityForm";
import { useAuth } from "../auth/AuthContext";
import { useResource, useWrite } from "../../hooks/useResource";
import { errorMessage } from "../../lib/api";
import { field, schemaFor } from "../../lib/forms";
import { date, timestamp } from "../../lib/formatters";

const profileFields = [
  field("name", "Name", { required: true }),
  field("phone", "Phone", { type: "tel" }),
];
const profileForm = schemaFor("/me/profile", "patch").required({ name: true });

export default function StudentProfile() {
  const query = useResource("/me/profile");
  const mutation = useWrite();
  return (
    <>
      <PageHeader
        title="My Profile"
        description="Review your academic information and update your contact details."
      >
        <Link to="/change-password" className="btn secondary">
          Change Password
        </Link>
      </PageHeader>
      <QueryState query={query}>
        {(student) => (
          <div className="student-stack">
            <section className="card">
              <h2>Your student account</h2>
              <Details
                items={[
                  ["Email", student.email],
                  ["Enrollment", student.studentProfile.enrollmentNumber],
                  ["Department", student.studentProfile.department],
                  ["Course", student.studentProfile.course],
                  ["Semester", student.studentProfile.semester],
                  ["Academic year", student.studentProfile.academicYear],
                  [
                    "Admission date",
                    date(student.studentProfile.admissionDate),
                  ],
                  ["Role", "Student"],
                  ["Account status", <Status value={student.status} />],
                ]}
              />
            </section>
            <section className="card">
              <h2>Contact details</h2>
              <EntityForm
                key={JSON.stringify([
                  student.name,
                  student.studentProfile.phone,
                ])}
                fields={profileFields}
                schema={profileForm}
                values={{
                  name: student.name,
                  phone: student.studentProfile.phone ?? "",
                }}
                submitLabel="Save contact details"
                onSubmit={async ({ name, phone }) => {
                  await mutation.mutateAsync({
                    method: "patch",
                    path: "/me/profile",
                    data: { name, phone: phone || null },
                  });
                  toast.success("Contact details saved");
                }}
              />
            </section>
          </div>
        )}
      </QueryState>
    </>
  );
}

export function StudentSessions() {
  const query = useResource("/auth/sessions");
  const mutation = useWrite();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);
  const [ending, setEnding] = useState(false);
  async function revoke() {
    setEnding(true);
    try {
      if (selected.current) {
        await logout();
        navigate("/student/login", { replace: true });
        return;
      }
      await mutation.mutateAsync({
        method: "delete",
        path: `/auth/sessions/${selected.id}`,
      });
      setSelected(null);
      await query.refetch();
      toast.success("Session revoked");
    } catch (error) {
      if (selected.current) toast.error(errorMessage(error));
    } finally {
      setEnding(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Active Sessions"
        description="Review devices signed in to your library account."
      />
      <section className="card table-card">
        <QueryState query={query}>
          {({ sessions }) => (
            <Table
              caption="Active sessions"
              rows={sessions}
              columns={[
                {
                  key: "device",
                  title: "Browser / device",
                  render: (session) => (
                    <>
                      <span className="student-device">
                        {session.userAgent || "Unknown browser"}
                      </span>
                      {session.current && <small>Current session</small>}
                    </>
                  ),
                },
                {
                  key: "createdAt",
                  title: "Signed in",
                  render: (session) => timestamp(session.createdAt),
                },
                {
                  key: "expiresAt",
                  title: "Expires",
                  render: (session) => timestamp(session.expiresAt),
                },
                {
                  key: "action",
                  title: "Action",
                  render: (session) => (
                    <Button
                      variant="secondary"
                      onClick={() => setSelected(session)}
                    >
                      {session.current
                        ? "Sign out this device"
                        : "Revoke session"}
                    </Button>
                  ),
                },
              ]}
            />
          )}
        </QueryState>
      </section>
      <Confirm
        open={!!selected}
        onClose={() => !ending && setSelected(null)}
        title={
          selected?.current ? "Sign out this device?" : "Revoke this session?"
        }
        description="This device will need to sign in again to use the library."
        onConfirm={revoke}
        busy={ending}
      />
    </>
  );
}

import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { loanStatus } from "../src/features/student/loanStatus";
import StudentProfile, {
  StudentSessions,
} from "../src/features/student/Account";

const fixtures = vi.hoisted(() => ({
  logout: vi.fn(),
  mutate: vi.fn(),
  queries: {},
}));
vi.mock("../src/features/auth/AuthContext", () => ({
  useAuth: () => ({ logout: fixtures.logout }),
}));
vi.mock("../src/hooks/useResource", () => ({
  useResource: (path) => ({ data: fixtures.queries[path], refetch: vi.fn() }),
  useWrite: () => ({ mutateAsync: fixtures.mutate }),
}));

it.each([
  ["ACTIVE", 2, 0, "OVERDUE"],
  ["ACTIVE", 0, 0, "DUE_TODAY"],
  ["ACTIVE", 0, 7, "DUE_SOON"],
  ["ACTIVE", 0, 8, "ACTIVE"],
  ["RETURNED", 0, 0, "RETURNED"],
])(
  "classifies %s using the server's overdue days (%s) and remaining days (%s)",
  (status, overdueDays, daysRemaining, expected) => {
    expect(loanStatus({ status, overdueDays, daysRemaining })).toBe(expected);
  },
);

it("sends only editable name and phone when saving the student profile", async () => {
  fixtures.queries["/me/profile"] = {
    name: "Demo Student",
    email: "student@example.invalid",
    status: "ACTIVE",
    studentProfile: {
      enrollmentNumber: "DEMO-1",
      department: "Science",
      phone: "123",
    },
  };
  render(
    <MemoryRouter>
      <StudentProfile />
    </MemoryRouter>,
  );
  expect(screen.getByText("DEMO-1")).toBeVisible();
  expect(screen.queryByRole("textbox", { name: "Enrollment" })).toBeNull();
  fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Save contact details" }));
  await waitFor(() =>
    expect(fixtures.mutate).toHaveBeenCalledWith({
      method: "patch",
      path: "/me/profile",
      data: { name: "Demo Student", phone: null },
    }),
  );
});

it("uses the standard logout flow to terminate the current session", async () => {
  fixtures.mutate.mockClear();
  fixtures.queries["/auth/sessions"] = {
    sessions: [{ id: "current", current: true, userAgent: "Test browser" }],
  };
  render(
    <MemoryRouter>
      <StudentSessions />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Sign out this device" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  await waitFor(() => expect(fixtures.logout).toHaveBeenCalledOnce());
  expect(fixtures.mutate).not.toHaveBeenCalled();
});

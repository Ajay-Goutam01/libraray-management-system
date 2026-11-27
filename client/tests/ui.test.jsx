import { it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Pagination,
  Empty,
  ErrorState,
  Confirm,
} from "../src/components/common/UI";
import { Sidebar } from "../src/layouts/AdminLayout";
import { Protected } from "../src/app/App";
import { PaymentForm } from "../src/features/fines/Fines";
const auth = vi.hoisted(() => ({
  user: { id: "test", name: "Test", role: "LIBRARIAN" },
}));
const mutate = vi.hoisted(() => vi.fn());
vi.mock("../src/features/auth/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("../src/hooks/useResource", async (original) => ({
  ...(await original()),
  useWrite: () => ({ mutateAsync: mutate }),
}));
it("bounds server-side pagination controls", () => {
  const change = vi.fn();
  render(
    <Pagination data={{ page: 1, limit: 20, total: 21 }} onPage={change} />,
  );
  expect(screen.getByLabelText("Previous page")).toBeDisabled();
  fireEvent.click(screen.getByLabelText("Next page"));
  expect(change).toHaveBeenCalledWith(2);
});
it("shows useful empty and retry states", () => {
  render(
    <>
      <Empty />
      <ErrorState error={new Error("Offline")} retry={() => {}} />
    </>,
  );
  expect(screen.getByText("No records found")).toBeVisible();
  expect(screen.getByText("Offline")).toBeVisible();
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
});
it("hides audit and policy management from librarians", () => {
  auth.user = { role: "LIBRARIAN" };
  render(
    <MemoryRouter>
      <Sidebar />
    </MemoryRouter>,
  );
  expect(screen.queryByText("Audit logs")).not.toBeInTheDocument();
  expect(screen.queryByText("Settings")).not.toBeInTheDocument();
  expect(screen.getByText("Issue book")).toBeVisible();
});
it("blocks staff routes for student accounts", () => {
  auth.user = { role: "STUDENT" };
  render(
    <MemoryRouter initialEntries={["/admin"]}>
      <Routes>
        <Route element={<Protected role="staff" />}>
          <Route path="/admin" element={<div>Staff content</div>} />
        </Route>
        <Route path="/unauthorized" element={<div>Denied</div>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByText("Denied")).toBeVisible();
});
it("redirects mandatory password changes before library content", () => {
  auth.user = { role: "LIBRARIAN", mustChangePassword: true };
  render(
    <MemoryRouter initialEntries={["/admin"]}>
      <Routes>
        <Route element={<Protected role="staff" />}>
          <Route path="/admin" element={<div>Staff content</div>} />
        </Route>
        <Route path="/change-password" element={<div>Change required</div>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByText("Change required")).toBeVisible();
});
it("provides an accessible confirmation dialog", async () => {
  const confirm = vi.fn();
  render(
    <Confirm
      open
      title="Return copy?"
      description="Confirm this return."
      onClose={() => {}}
      onConfirm={confirm}
    />,
  );
  expect(screen.getByRole("dialog", { name: "Return copy?" })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
  expect(confirm).toHaveBeenCalledOnce();
});
it("reuses the payment idempotency key after a network failure", async () => {
  mutate.mockReset();
  mutate
    .mockRejectedValueOnce(new Error("Network interrupted"))
    .mockResolvedValueOnce({ id: "receipt" });
  const paid = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PaymentForm
        fine={{ id: "fine", outstanding: "10.00" }}
        onPaid={paid}
        onClose={() => {}}
      />
    </QueryClientProvider>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Record payment" }));
  await screen.findByText("Network interrupted");
  await userEvent.click(screen.getByRole("button", { name: "Record payment" }));
  expect(mutate.mock.calls).toHaveLength(2);
  expect(mutate.mock.calls[0][0].data.idempotencyKey).toBe(
    mutate.mock.calls[1][0].data.idempotencyKey,
  );
  expect(paid).toHaveBeenCalledWith({ id: "receipt" });
});

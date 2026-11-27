export const isStaff = (user) => ["ADMIN", "LIBRARIAN"].includes(user?.role);
export const isAdmin = (user) => user?.role === "ADMIN";
export const homeFor = (user) =>
  user?.mustChangePassword
    ? "/change-password"
    : user?.role === "STUDENT"
      ? "/student"
      : "/admin";

import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  BookOpen,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  Library,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "./AuthContext";
import { homeFor } from "../../lib/permissions";
import { schemaFor, field } from "../../lib/forms";
import { write } from "../../lib/api";
import {
  Button,
  InlineError,
  Loading,
  ErrorState,
} from "../../components/common/UI";
import EntityForm from "../../components/forms/EntityForm";
export function Login({ portal }) {
  const staff = portal === "staff";
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(),
    [visible, setVisible] = useState(false);
  const identifier = staff ? "email" : "identifier";
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(
      schemaFor(`/auth/${staff ? "admin" : "student"}/login`),
    ),
  });
  if (user) return <Navigate to={homeFor(user)} replace />;
  return (
    <div className="auth-page">
      <aside className="auth-brand">
        <Link to="/admin/login" className="brand">
          <span className="brand-mark">
            <BookOpen />
          </span>
          <span>
            libra<span className="brand-dot">.</span>
          </span>
        </Link>
        <div className="auth-story">
          <div className="eyebrow">A place for knowledge</div>
          <h1>
            Good libraries.
            <br />
            Great possibilities.
          </h1>
          <p>
            A thoughtful workspace for the people, books and ideas that move
            your institution forward.
          </p>
          <div className="book-art" aria-hidden="true">
            <div>
              THE ART OF
              <br />
              <b>LEARNING</b>
            </div>
            <div>
              Ideas
              <br />
              <b>
                worth
                <br />
                sharing.
              </b>
            </div>
            <div>
              <Library size={44} />
              <span>
                LIBRA
                <br />
                COLLECTIONS
              </span>
            </div>
          </div>
        </div>
        <small>Library Management System · Secure institutional access</small>
      </aside>
      <main className="auth-main">
        <div className="auth-form">
          <div className="portal-tag">
            <ShieldCheck size={16} />
            {staff ? "Staff workspace" : "Student portal"}
          </div>
          <h2>Welcome back</h2>
          <p>
            Sign in to{" "}
            {staff
              ? "manage your library with confidence."
              : "your library account."}
          </p>
          <form
            onSubmit={handleSubmit(async (values) => {
              setError(null);
              try {
                navigate(homeFor(await login(portal, values)), {
                  replace: true,
                });
              } catch (e) {
                setError(e);
              }
            })}
            noValidate
          >
            <label className="field">
              <span>
                {staff ? "Email address" : "Email or enrollment number"}
              </span>
              <input
                autoComplete="username"
                type={staff ? "email" : "text"}
                placeholder={
                  staff
                    ? "you@institution.edu"
                    : "Your email or enrollment number"
                }
                {...register(identifier)}
                aria-invalid={!!errors[identifier]}
              />
              <small className="field-error">
                {errors[identifier]?.message}
              </small>
            </label>
            <label className="field">
              <span>Password</span>
              <div className="password-input">
                <input
                  autoComplete="current-password"
                  type={visible ? "text" : "password"}
                  {...register("password")}
                  aria-invalid={!!errors.password}
                />
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <small className="field-error">{errors.password?.message}</small>
            </label>
            <InlineError error={error} />
            <Button busy={isSubmitting} type="submit">
              Sign in <ArrowRight size={17} />
            </Button>
          </form>
          <p className="auth-switch">
            {staff ? "Looking for your books?" : "Library staff?"}{" "}
            <Link to={staff ? "/student/login" : "/admin/login"}>
              {staff ? "Student sign in" : "Staff sign in"}{" "}
              <ArrowRight size={14} />
            </Link>
          </p>
          <div className="auth-help">
            Need access or a password reset?
            <br />
            Contact your library administrator.
          </div>
        </div>
        <footer>Libra · A better library experience</footer>
      </main>
    </div>
  );
}
export function ChangePassword() {
  const { user, clear } = useAuth();
  const navigate = useNavigate();
  const schema = schemaFor("/auth/change-password", "patch")
    .refine((v) => v.newPassword === v.confirmPassword, {
      path: ["confirmPassword"],
      message: "Passwords must match",
    })
    .refine((v) => v.currentPassword !== v.newPassword, {
      path: ["newPassword"],
      message: "Choose a different password",
    });
  return (
    <main className="standalone">
      <div className="card">
        <BookOpen className="blue" />
        <h1>
          {user?.mustChangePassword
            ? "Set your new password"
            : "Change password"}
        </h1>
        <p>
          Choose a strong password. All sessions will end after this change.
        </p>
        <EntityForm
          schema={schema}
          fields={["currentPassword", "newPassword", "confirmPassword"].map(
            (name, i) =>
              field(
                name,
                ["Current password", "New password", "Confirm password"][i],
                { type: "password", required: true, wide: true },
              ),
          )}
          onSubmit={async (data) => {
            await write("patch", "/auth/change-password", data);
            const target =
              user.role === "STUDENT" ? "/student/login" : "/admin/login";
            clear();
            toast.success("Password changed. Sign in again.");
            navigate(target, { replace: true });
          }}
          submitLabel="Change password"
        />
        {!user?.mustChangePassword && (
          <Link to={homeFor(user)}>Back to workspace</Link>
        )}
      </div>
    </main>
  );
}
export function AuthBoundary({ children }) {
  const { loading, error, restore } = useAuth();
  return loading ? (
    <div className="standalone">
      <Loading />
    </div>
  ) : error ? (
    <ErrorState error={error} retry={restore} />
  ) : (
    children
  );
}

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, InlineError } from "../common/UI";
export default function EntityForm({
  fields,
  schema,
  values = {},
  onSubmit,
  onCancel,
  submitLabel = "Save changes",
  notice,
}) {
  const [error, setError] = useState(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ resolver: zodResolver(schema), defaultValues: values });
  return (
    <form
      onSubmit={handleSubmit(async (data) => {
        setError(null);
        try {
          await onSubmit(data);
        } catch (e) {
          setError(e);
        }
      })}
      noValidate
    >
      <div className="form-grid">
        {fields.map((f) => (
          <label
            className={`field ${f.wide ? "wide" : ""}`}
            key={f.name}
            htmlFor={`field-${f.name}`}
          >
            <span>
              {f.label}
              {f.required && <span aria-hidden="true"> *</span>}
            </span>
            {f.type === "select" ? (
              <select
                id={`field-${f.name}`}
                {...register(f.name)}
                aria-invalid={!!errors[f.name]}
                aria-describedby={
                  errors[f.name] ? `error-${f.name}` : undefined
                }
              >
                <option value="">Select {f.label.toLowerCase()}</option>
                {f.options.map((o) => (
                  <option key={o.value ?? o} value={o.value ?? o}>
                    {o.label ?? o}
                  </option>
                ))}
              </select>
            ) : f.type === "textarea" ? (
              <textarea id={`field-${f.name}`} rows={3} {...register(f.name)} aria-invalid={!!errors[f.name]} aria-describedby={errors[f.name]?`error-${f.name}`:undefined}/>
            ) : f.type === "checkbox" ? (
              <input
                id={`field-${f.name}`}
                type="checkbox"
                {...register(f.name)}
              />
            ) : (
              <input
                id={`field-${f.name}`}
                type={f.type || "text"}
                step={f.step}
                min={f.min}
                max={f.max}
                autoComplete={f.type === "password" ? "new-password" : "off"}
                {...register(f.name, {
                  ...(f.type === "number" ? { valueAsNumber: true } : {}),
                })}
                aria-invalid={!!errors[f.name]}
                aria-describedby={
                  errors[f.name] ? `error-${f.name}` : undefined
                }
              />
            )}
            <small
              id={`error-${f.name}`}
              className={errors[f.name] ? "field-error" : ""}
            >
              {errors[f.name]?.message || f.hint}
            </small>
          </label>
        ))}
      </div>
      {notice && <p className="notice">{notice}</p>}
      <InlineError error={error} />
      <div className="dialog-actions">
        <span className="muted">{isDirty ? "Unsaved changes" : ""}</span>
        {onCancel && (
          <Button
            type="button"
            variant="secondary"
            disabled={isSubmitting}
            onClick={onCancel}
          >
            Cancel
          </Button>
        )}
        <Button type="submit" busy={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

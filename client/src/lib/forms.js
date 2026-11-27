import { z } from "zod";
import contracts from "./contracts.json";
export const conditions = ["NEW", "GOOD", "FAIR", "POOR", "DAMAGED"];
export const copyStatuses = [
  "AVAILABLE",
  "BORROWED",
  "RESERVED",
  "LOST",
  "DAMAGED",
  "MAINTENANCE",
  "WITHDRAWN",
];
export function schemaFor(path, method = "post") {
  const contract = contracts[`${method} ${path}`];
  if (!contract) throw new Error("Missing form contract");
  return z
    .object(
      Object.fromEntries(
        Object.entries(contract.properties).map(([key, s]) => {
          let v;
          if (s.enum) v = z.enum(s.enum);
          else if (s.type === "boolean") v = z.boolean();
          else if (s.type === "integer" || s.type === "number") {
            v = z.number({ invalid_type_error: "Enter a number" });
            if (s.type === "integer") v = v.int();
            if (s.minimum != null) v = v.min(s.minimum);
            if (s.maximum != null) v = v.max(s.maximum);
          } else {
            v = z.string();
            if (s.minLength) v = v.min(s.minLength);
            if (s.maxLength) v = v.max(s.maxLength);
            if (s.format === "email") v = v.email();
            if (s.format === "uuid") v = v.uuid("Choose a valid record");
            if (s.format === "uri") v = v.url();
            if (s.format === "date-time")
              v = v.refine(
                (x) => !Number.isNaN(Date.parse(x)),
                "Enter a valid date",
              );
            if (s.pattern)
              v = v.regex(
                new RegExp(s.pattern),
                "Enter a valid decimal amount",
              );
            if (/password/i.test(key))
              v = v.refine(
                (x) => new TextEncoder().encode(x).length <= 72,
                "Use at most 72 UTF-8 bytes",
              );
          }
          if (s.nullable) v = v.nullable();
          if (!contract.required?.includes(key))
            v = z.preprocess(
              (x) => (x === "" ? (s.nullable ? null : undefined) : x),
              v.optional(),
            );
          return [key, v];
        }),
      ),
    )
    .strict();
}
export const field = (name, label, extra = {}) => ({ name, label, ...extra });
export const studentFields = [
  field("name", "Full name", { required: true }),
  field("email", "Email", { type: "email", required: true }),
  field("enrollmentNumber", "Enrollment number", { required: true }),
  field("department", "Department", { required: true }),
  field("course", "Course", { required: true }),
  field("semester", "Semester", {
    type: "number",
    min: 1,
    max: 20,
    required: true,
  }),
  field("academicYear", "Academic year", { required: true }),
  field("admissionDate", "Admission date", { type: "date", required: true }),
  field("phone", "Phone"),
];
export const bookFields = (categories) => [
  field("title", "Title", { required: true, wide: true }),
  field("author", "Author", { required: true }),
  field("isbn", "ISBN"),
  field("publisher", "Publisher", { required: true }),
  field("publicationYear", "Publication year", {
    type: "number",
    required: true,
  }),
  field("edition", "Edition", { required: true }),
  field("language", "Language", { required: true }),
  field("categoryId", "Category", {
    type: "select",
    options: categories.map((c) => ({ value: c.id, label: c.name })),
    required: true,
  }),
  field("shelfLocation", "Shelf location", { required: true }),
  field("coverImageUrl", "Cover image URL", { type: "url", wide: true }),
  field("description", "Description", {
    type: "textarea",
    wide: true,
    required: true,
  }),
];
export const returnFields = [
  field("condition", "Returned condition", {
    type: "select",
    options: conditions,
  }),
  field("notes", "Notes", { type: "textarea", wide: true }),
];
export const noteSchema = z.object({ notes: z.string().max(2000).optional() });

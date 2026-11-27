# Frontend API contract

Generated from the implemented route registry and request validators. Regenerate with `npm run docs:generate`. OpenAPI is served at `/api-docs.json`; Swagger UI at `/api-docs`. No reservation or student-renewal API exists.

## Transport and authentication

Use relative `/api/v1` paths behind a same-origin frontend proxy. For local direct API requests use `credentials: 'include'` and set CLIENT_URL to the exact frontend origin. Obtain `GET /api/v1/auth/csrf` first, retain `data.csrfToken`, and send it as `X-CSRF-Token` on every POST/PATCH/DELETE. The matching `library_csrf` cookie is also required. Re-fetch CSRF after login. Send JSON content type for bodies. CSRF failure is HTTP 403, including login without CSRF.

Staff login body: `{ "email": "staff@example.com", "password": "<entered password>" }`. Student login uses `identifier` (email or enrollment number) and `password`. Staff and student portals reject the other role. Never store tokens in localStorage. Successful login and refresh set HttpOnly `library_access` (path /) and `library_refresh` (path /api/v1/auth). Cookies use SameSite=Lax, Secure in production, no Domain; CSRF cookie is readable. Cookie lifetimes are fixed at access 15 minutes and refresh 7 days; database sessions also expire after 7 days. ACCESS_TOKEN_EXPIRY changes JWT expiry only. REFRESH_TOKEN_EXPIRY currently does not alter the opaque session or cookie lifetime; keep defaults until coordinated lifetime configuration is implemented.

On a 401, call POST /api/v1/auth/refresh with CSRF and credentials once, serialized across requests; retry the original request once. A rotated refresh token replaces the previous cookie. Reusing the immediately previous token revokes its family; older rotated tokens are invalid but their historical hashes are not retained for family lookup. Do not refresh recursively on login failure. Logout revokes the current session and clears auth cookies. Password change revokes every session: log in again. A user with mustChangePassword=true must use the change-password screen before library APIs; auth/me and auth/change-password remain available.

ADMIN has all permissions. LIBRARIAN can manage students, books, inventory, circulation and payments and read reports/settings/dashboard; only ADMIN can waive fines, update settings and read audit logs. STUDENT can read the catalog and use /me APIs; identity always comes from the authenticated session. STAFF below means ADMIN or LIBRARIAN. ISSUE_BOOK, RETURN_BOOK, MANAGE_FINES and VIEW_REPORTS mean staff. WAIVE_FINE, MANAGE_SETTINGS and VIEW_AUDIT_LOGS mean ADMIN.

## Common formats

Success: `{ "success": true, "message": "Operation successful", "data": {} }`. Error: `{ "success": false, "message": "Error message", "code": "ERROR_CODE" }`; validation errors may additionally include `details` outside production. Use code for behavior and message for display; do not depend on message text. Every response includes X-Request-Id. Common statuses: 400 VALIDATION_ERROR; 401 UNAUTHENTICATED/INVALID_CREDENTIALS/INVALID_TOKEN/TOKEN_EXPIRED/SESSION_REVOKED; 403 FORBIDDEN/CSRF_INVALID/PASSWORD_CHANGE_REQUIRED; 404 NOT_FOUND or entity-specific code; 409 CONFLICT/BORROW_LIMIT/FINE_RESTRICTION/OVERDUE_RESTRICTION/COPY_UNAVAILABLE/RESERVATION_CONFLICT/RENEWAL_INELIGIBLE/INVALID_PAYMENT; 429 RATE_LIMITED or RATE_LIMIT_EXCEEDED (auth); 503 SERVICE_UNAVAILABLE/POLICY_UNAVAILABLE. Error codes in the source are authoritative.

IDs are UUID strings. Student CRUD and /students/{id}/loans use User.id; issue.studentId uses StudentProfile.id (or use enrollmentNumber). Prisma DateTime values serialize ISO 8601 UTC; dueDate/admissionDate are date-only database values serialized as midnight UTC. Display them as YYYY-MM-DD dates, not browser-local instants. Fine days and dashboard/report dates use Asia/Kolkata; the due date is inclusive. Decimal money is a JSON string; computed totals use two decimal places, Prisma scalar values may omit trailing zeros. Send money as decimal strings. Keep estimated active overdue fines separate from finalized balances.

List responses use items and pagination {page,limit,total,totalPages}; circulation lists omit totalPages, derive Math.ceil(total/limit). Defaults page=1,limit=20,maximum limit=100; dashboard recent/popular limit defaults10,max50. Report dates from/to are inclusive YYYY-MM-DD, default trailing31 days, maximum366 days. Dates filter issuedAt for loans and createdAt for other reports; dashboard headline totals are all-time, date filters apply to trends/popular books. Activity omits days with no events; frontend may fill zeros. Weekly period is Monday date, monthly period YYYY-MM. Notifications newest first; unread/read use isRead=false/true. Audit metadata is intentionally excluded. Renewals emit GENERAL notifications; overdue/due-soon alerts are computed dynamically without duplicate background messages.

Reports accept a common query schema, but only relevant filters apply: department/semester to loans, overdue, fines, students; categoryId to loans, overdue, fines, inventory; loanStatus to loans (overdue always ACTIVE); fineStatus to fines; inventoryStatus to inventory; studentStatus to students. format=csv exports only the selected page, maximum100 rows. Nested fields are quoted JSON, formula text is escaped. CSV has no JSON envelope. Report summary covers the whole filtered result, not just the page. Student department summary is capped at100 groups.

Loan mutation responses include base Loan plus student and bookCopy; estimatedFine/overdueDays are added on reads, daysRemaining/renewalEligible only on list reads. renewalEligible is a preliminary date/renewal-count hint; server mutation additionally checks account, fine and reservation policies. Student dashboard currentLoans has computed remaining/overdue days and fine estimate; recentHistory is a compact summary. Loan issue snapshots fine rate; settings changes do not change existing due dates/rates. Lost workflow records no replacement charge. Payments require a globally unique idempotencyKey; reuse only for retrying the same payment.

Cover images are optional; use frontend placeholders when absent. Inventory counts are derived from physical copies. Reservations remain disabled: existing queues block issuance/renewal conservatively. No online gateway, frontend, dashboard UI or deployment is included.

## Example requests

`GET /api/v1/reports/loans?from=2026-11-01&to=2026-11-26&department=Computer%20Science&limit=20`

`POST /api/v1/loans/issue` body: `{ "enrollmentNumber": "DEMO-V1-0001", "accessionNumber": "DEMO-V1-COPY-0100" }`

`POST /api/v1/fines/{id}/payments` body: `{ "amount": "5.00", "paymentMethod": "CASH", "idempotencyKey": "a-unique-payment-key" }`

`PATCH /api/v1/settings` body: `{ "maxBorrowLimit": 5, "finePerDay": "5.00" }`

## Endpoint contracts

Schemas below use OpenAPI JSON schema; $ref targets are defined in the final section. Optional/computed fields are described above and in endpoint descriptions. Sensitive credentials appear only in login input and one-time staff password delivery, never general response models.

### GET /

Access: **PUBLIC**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "service": {
      "type": "string"
    }
  }
}
```

### GET /health

Access: **PUBLIC**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "status": {
      "type": "string"
    },
    "uptime": {
      "type": "number"
    }
  }
}
```

### GET /ready

Access: **PUBLIC**. 503 when the database is unavailable

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "status": {
      "type": "string"
    }
  }
}
```

### GET /api/v1

Access: **PUBLIC**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "version": {
      "type": "string"
    }
  }
}
```

### GET /api/v1/pagination-check

Access: **PUBLIC**. Pagination diagnostic endpoint.

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "search": {
      "type": "string"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer"
    },
    "limit": {
      "type": "integer"
    },
    "skip": {
      "type": "integer"
    }
  }
}
```

### GET /api/v1/auth/csrf

Access: **PUBLIC**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "csrfToken": {
      "type": "string"
    }
  }
}
```

### POST /api/v1/auth/admin/login

Access: **PUBLIC**. ADMIN and LIBRARIAN portal. Sanitized user fields: id,name,email,role,status,mustChangePassword.

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "email": {
      "type": "string",
      "format": "email"
    },
    "password": {
      "type": "string",
      "minLength": 8
    }
  },
  "required": [
    "email",
    "password"
  ],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "user": {
      "$ref": "#/components/schemas/AuthUser"
    }
  }
}
```

### POST /api/v1/auth/student/login

Access: **PUBLIC**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "identifier": {
      "type": "string",
      "minLength": 1,
      "maxLength": 320
    },
    "password": {
      "type": "string",
      "minLength": 8
    }
  },
  "required": [
    "identifier",
    "password"
  ],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "user": {
      "$ref": "#/components/schemas/AuthUser"
    },
    "studentProfile": {
      "$ref": "#/components/schemas/StudentProfile"
    }
  }
}
```

### POST /api/v1/auth/refresh

Access: **REFRESH_COOKIE**. Rotate opaque refresh cookie. Never return tokens in JSON.

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "user": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "role": {
          "type": "string"
        },
        "status": {
          "type": "string"
        }
      }
    }
  }
}
```

### POST /api/v1/auth/logout

Access: **AUTHENTICATED**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {}
}
```

### POST /api/v1/auth/logout-all

Access: **AUTHENTICATED**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {}
}
```

### GET /api/v1/auth/me

Access: **AUTHENTICATED**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "user": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "name": {
          "type": "string"
        },
        "email": {
          "type": "string"
        },
        "role": {
          "type": "string"
        },
        "status": {
          "type": "string"
        },
        "mustChangePassword": {
          "type": "boolean"
        },
        "sessionId": {
          "type": "string"
        }
      }
    }
  }
}
```

### PATCH /api/v1/auth/change-password

Access: **AUTHENTICATED**. Clears cookies and revokes all sessions; log in again.

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "currentPassword": {
      "type": "string"
    },
    "newPassword": {
      "type": "string",
      "minLength": 8
    },
    "confirmPassword": {
      "type": "string"
    }
  },
  "required": [
    "currentPassword",
    "newPassword",
    "confirmPassword"
  ],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {}
}
```

### GET /api/v1/auth/sessions

Access: **AUTHENTICATED**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "sessions": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "userAgent": {
            "type": "string"
          },
          "createdAt": {
            "type": "string"
          },
          "expiresAt": {
            "type": "string"
          },
          "current": {
            "type": "boolean"
          }
        }
      }
    }
  }
}
```

### DELETE /api/v1/auth/sessions/{id}

Access: **AUTHENTICATED**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {}
}
```

### POST /api/v1/students

Access: **STAFF**. Creates User and StudentProfile atomically; role is server-assigned.

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "minLength": 2,
      "maxLength": 150
    },
    "email": {
      "type": "string",
      "format": "email"
    },
    "enrollmentNumber": {
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    },
    "department": {
      "type": "string",
      "minLength": 1,
      "maxLength": 150
    },
    "course": {
      "type": "string",
      "minLength": 1,
      "maxLength": 150
    },
    "semester": {
      "type": "integer",
      "minimum": 1,
      "maximum": 20
    },
    "academicYear": {
      "type": "string",
      "minLength": 1,
      "maxLength": 20
    },
    "phone": {
      "type": "string",
      "maxLength": 30,
      "nullable": true
    },
    "admissionDate": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "temporaryPassword": {
      "type": "string",
      "minLength": 8
    }
  },
  "required": [
    "name",
    "email",
    "enrollmentNumber",
    "department",
    "course",
    "semester",
    "academicYear",
    "admissionDate"
  ],
  "additionalProperties": false
}
```

Success HTTP 201; data shape:

```json
{
  "type": "object",
  "properties": {
    "user": {
      "$ref": "#/components/schemas/Student"
    },
    "temporaryPassword": {
      "type": "string",
      "description": "Only present when generated; display once to authorized staff."
    }
  }
}
```

### GET /api/v1/students

Access: **STAFF**. 

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "search": {
      "type": "string"
    },
    "department": {
      "type": "string"
    },
    "course": {
      "type": "string"
    },
    "semester": {
      "type": "integer",
      "minimum": 1,
      "maximum": 20
    },
    "status": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "SUSPENDED",
        "INACTIVE"
      ]
    },
    "sortBy": {
      "type": "string",
      "enum": [
        "name",
        "email",
        "createdAt"
      ]
    },
    "sortOrder": {
      "type": "string",
      "enum": [
        "asc",
        "desc"
      ]
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/Student"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/students/{id}

Access: **STAFF**. 

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/Student"
}
```

### PATCH /api/v1/students/{id}

Access: **STAFF**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "minLength": 2,
      "maxLength": 150
    },
    "email": {
      "type": "string",
      "format": "email"
    },
    "enrollmentNumber": {
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    },
    "department": {
      "type": "string",
      "minLength": 1,
      "maxLength": 150
    },
    "course": {
      "type": "string",
      "minLength": 1,
      "maxLength": 150
    },
    "semester": {
      "type": "integer",
      "minimum": 1,
      "maximum": 20
    },
    "academicYear": {
      "type": "string",
      "minLength": 1,
      "maxLength": 20
    },
    "phone": {
      "type": "string",
      "maxLength": 30,
      "nullable": true
    },
    "admissionDate": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/Student"
}
```

### PATCH /api/v1/students/{id}/status

Access: **STAFF**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "status": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "SUSPENDED",
        "INACTIVE"
      ]
    }
  },
  "required": [
    "status"
  ],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/Student"
}
```

### POST /api/v1/students/{id}/reset-password

Access: **STAFF**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "temporaryPassword": {
      "type": "string"
    }
  }
}
```

### GET /api/v1/me/profile

Access: **STUDENT**. 

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/Student"
}
```

### PATCH /api/v1/me/profile

Access: **STUDENT**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "minLength": 2,
      "maxLength": 150
    },
    "phone": {
      "type": "string",
      "maxLength": 30,
      "nullable": true
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/Student"
}
```

### GET /api/v1/categories

Access: **AUTHENTICATED**. 

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "search": {
      "type": "string"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "allOf": [
          {
            "$ref": "#/components/schemas/Category"
          },
          {
            "type": "object",
            "properties": {
              "bookCount": {
                "type": "integer"
              }
            }
          }
        ]
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/categories/{id}

Access: **AUTHENTICATED**. 

Success HTTP 200; data shape:

```json
{
  "allOf": [
    {
      "$ref": "#/components/schemas/Category"
    },
    {
      "type": "object",
      "properties": {
        "bookCount": {
          "type": "integer"
        }
      }
    }
  ]
}
```

### POST /api/v1/categories

Access: **STAFF**. Unique name

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "minLength": 2,
      "maxLength": 120
    },
    "description": {
      "type": "string",
      "maxLength": 2000,
      "nullable": true
    }
  },
  "required": [
    "name"
  ],
  "additionalProperties": false
}
```

Success HTTP 201; data shape:

```json
{
  "$ref": "#/components/schemas/Category"
}
```

### PATCH /api/v1/categories/{id}

Access: **STAFF**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "minLength": 2,
      "maxLength": 120
    },
    "description": {
      "type": "string",
      "maxLength": 2000,
      "nullable": true
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/Category"
}
```

### DELETE /api/v1/categories/{id}

Access: **STAFF**. 409 if associated books exist.

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {}
}
```

### GET /api/v1/books

Access: **AUTHENTICATED**. Students always see only non-archived books. List category contains only id/name; detail category includes all Category fields.

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "search": {
      "type": "string"
    },
    "categoryId": {
      "type": "string",
      "format": "uuid"
    },
    "author": {
      "type": "string"
    },
    "language": {
      "type": "string"
    },
    "availability": {
      "type": "string",
      "enum": [
        "true",
        "false"
      ]
    },
    "isArchived": {
      "type": "string",
      "enum": [
        "true",
        "false"
      ]
    },
    "sortBy": {
      "type": "string",
      "enum": [
        "title",
        "author",
        "createdAt",
        "publicationYear"
      ]
    },
    "sortOrder": {
      "type": "string",
      "enum": [
        "asc",
        "desc"
      ]
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/BookDetail"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/books/{id}

Access: **AUTHENTICATED**. 

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/BookDetail"
}
```

### POST /api/v1/books

Access: **STAFF**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "title": {
      "type": "string",
      "minLength": 1,
      "maxLength": 500
    },
    "author": {
      "type": "string",
      "minLength": 1,
      "maxLength": 500
    },
    "isbn": {
      "type": "string",
      "maxLength": 32,
      "nullable": true
    },
    "publisher": {
      "type": "string",
      "minLength": 1,
      "maxLength": 300
    },
    "publicationYear": {
      "type": "integer",
      "minimum": 1000,
      "maximum": 2100
    },
    "edition": {
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    },
    "language": {
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    },
    "description": {
      "type": "string",
      "minLength": 1,
      "maxLength": 10000
    },
    "coverImageUrl": {
      "type": "string",
      "format": "uri",
      "nullable": true
    },
    "categoryId": {
      "type": "string",
      "format": "uuid"
    },
    "shelfLocation": {
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    }
  },
  "required": [
    "title",
    "author",
    "publisher",
    "publicationYear",
    "edition",
    "language",
    "description",
    "categoryId",
    "shelfLocation"
  ],
  "additionalProperties": false
}
```

Success HTTP 201; data shape:

```json
{
  "$ref": "#/components/schemas/Book"
}
```

### PATCH /api/v1/books/{id}

Access: **STAFF**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "title": {
      "type": "string",
      "minLength": 1,
      "maxLength": 500
    },
    "author": {
      "type": "string",
      "minLength": 1,
      "maxLength": 500
    },
    "isbn": {
      "type": "string",
      "maxLength": 32,
      "nullable": true
    },
    "publisher": {
      "type": "string",
      "minLength": 1,
      "maxLength": 300
    },
    "publicationYear": {
      "type": "integer",
      "minimum": 1000,
      "maximum": 2100
    },
    "edition": {
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    },
    "language": {
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    },
    "description": {
      "type": "string",
      "minLength": 1,
      "maxLength": 10000
    },
    "coverImageUrl": {
      "type": "string",
      "format": "uri",
      "nullable": true
    },
    "categoryId": {
      "type": "string",
      "format": "uuid"
    },
    "shelfLocation": {
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/Book"
}
```

### PATCH /api/v1/books/{id}/archive

Access: **STAFF**. 

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/Book"
}
```

### PATCH /api/v1/books/{id}/restore

Access: **STAFF**. 

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/Book"
}
```

### GET /api/v1/books/{id}/copies

Access: **STAFF**. 

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "search": {
      "type": "string"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/BookCopy"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### POST /api/v1/books/{id}/copies

Access: **STAFF**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "accessionNumber": {
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    },
    "barcode": {
      "type": "string",
      "maxLength": 100,
      "nullable": true
    },
    "condition": {
      "type": "string",
      "enum": [
        "NEW",
        "GOOD",
        "FAIR",
        "POOR",
        "DAMAGED"
      ]
    },
    "acquiredAt": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    }
  },
  "required": [
    "accessionNumber"
  ],
  "additionalProperties": false
}
```

Success HTTP 201; data shape:

```json
{
  "$ref": "#/components/schemas/BookCopy"
}
```

### POST /api/v1/books/{id}/copies/bulk

Access: **STAFF**. Maximum 100; generated accession numbers use random request identifiers.

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "quantity": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100
    },
    "prefix": {
      "type": "string",
      "maxLength": 50
    },
    "condition": {
      "type": "string",
      "enum": [
        "NEW",
        "GOOD",
        "FAIR",
        "POOR",
        "DAMAGED"
      ]
    },
    "acquiredAt": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    }
  },
  "required": [
    "quantity"
  ],
  "additionalProperties": false
}
```

Success HTTP 201; data shape:

```json
{
  "type": "object",
  "properties": {
    "copies": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/BookCopy"
      }
    }
  }
}
```

### GET /api/v1/inventory/copies

Access: **STAFF**. Inventory filters by status/bookId; search matches accession number, barcode or book title (case insensitive).

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "search": {
      "type": "string"
    },
    "status": {
      "type": "string"
    },
    "bookId": {
      "type": "string",
      "format": "uuid"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "allOf": [
          {
            "$ref": "#/components/schemas/BookCopy"
          },
          {
            "type": "object",
            "properties": {
              "book": {
                "type": "object",
                "properties": {
                  "id": {
                    "type": "string"
                  },
                  "title": {
                    "type": "string"
                  },
                  "author": {
                    "type": "string"
                  }
                }
              }
            }
          }
        ]
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/inventory/copies/{id}

Access: **STAFF**. 

Success HTTP 200; data shape:

```json
{
  "allOf": [
    {
      "$ref": "#/components/schemas/BookCopy"
    },
    {
      "type": "object",
      "properties": {
        "book": {
          "$ref": "#/components/schemas/Book"
        }
      }
    }
  ]
}
```

### PATCH /api/v1/inventory/copies/{id}

Access: **STAFF**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "condition": {
      "type": "string",
      "enum": [
        "NEW",
        "GOOD",
        "FAIR",
        "POOR",
        "DAMAGED"
      ]
    },
    "barcode": {
      "type": "string",
      "maxLength": 100,
      "nullable": true,
      "minLength": 1
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/BookCopy"
}
```

### PATCH /api/v1/inventory/copies/{id}/status

Access: **STAFF**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "status": {
      "type": "string",
      "enum": [
        "AVAILABLE",
        "MAINTENANCE",
        "DAMAGED",
        "WITHDRAWN"
      ]
    }
  },
  "required": [
    "status"
  ],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/BookCopy"
}
```

### GET /api/v1/inventory/summary

Access: **STAFF**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "total": {
      "type": "integer"
    },
    "byStatus": {
      "type": "object",
      "additionalProperties": {
        "type": "integer"
      }
    }
  }
}
```

### POST /api/v1/loans/issue

Access: **ISSUE_BOOK**. Use StudentProfile UUID or enrollmentNumber; use bookCopyId or accessionNumber. Mandatory password change must be complete.

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "studentId": {
      "type": "string",
      "format": "uuid"
    },
    "enrollmentNumber": {
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    },
    "bookCopyId": {
      "type": "string",
      "format": "uuid"
    },
    "accessionNumber": {
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    },
    "notes": {
      "type": "string",
      "maxLength": 2000
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 201; data shape:

```json
{
  "$ref": "#/components/schemas/LoanMutation"
}
```

### GET /api/v1/loans

Access: **ISSUE_BOOK**. 

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "status": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "RETURNED",
        "LOST"
      ]
    },
    "overdue": {
      "type": "string",
      "enum": [
        "true",
        "false"
      ]
    },
    "issuedFrom": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "issuedTo": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "dueFrom": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "dueTo": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/LoanList"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/loans/overdue

Access: **ISSUE_BOOK**. 

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "status": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "RETURNED",
        "LOST"
      ]
    },
    "overdue": {
      "type": "string",
      "enum": [
        "true",
        "false"
      ]
    },
    "issuedFrom": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "issuedTo": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "dueFrom": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "dueTo": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/LoanList"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/loans/{id}

Access: **ISSUE_BOOK**. 

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/LoanRead"
}
```

### POST /api/v1/loans/{id}/return

Access: **RETURN_BOOK**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "condition": {
      "type": "string",
      "enum": [
        "NEW",
        "GOOD",
        "FAIR",
        "POOR",
        "DAMAGED"
      ],
      "default": "GOOD"
    },
    "notes": {
      "type": "string",
      "maxLength": 2000
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/LoanMutation"
}
```

### POST /api/v1/loans/{id}/renew

Access: **ISSUE_BOOK**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "notes": {
      "type": "string",
      "maxLength": 2000
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/LoanMutation"
}
```

### POST /api/v1/loans/{id}/mark-lost

Access: **ISSUE_BOOK**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "notes": {
      "type": "string",
      "maxLength": 2000
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/LoanMutation"
}
```

### GET /api/v1/fines

Access: **MANAGE_FINES**. 

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "status": {
      "type": "string",
      "enum": [
        "UNPAID",
        "PARTIALLY_PAID",
        "PAID",
        "WAIVED"
      ]
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "loanId": {
      "type": "string",
      "format": "uuid"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/FineDetail"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/fines/{id}

Access: **MANAGE_FINES**. 

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/FineDetail"
}
```

### GET /api/v1/fines/{id}/payments

Access: **MANAGE_FINES**. 

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "status": {
      "type": "string",
      "enum": [
        "UNPAID",
        "PARTIALLY_PAID",
        "PAID",
        "WAIVED"
      ]
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "loanId": {
      "type": "string",
      "format": "uuid"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/FinePayment"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### POST /api/v1/fines/{id}/payments

Access: **MANAGE_FINES**. Amounts are decimal strings; duplicate identical idempotency keys replay original receipt.

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "amount": {
      "type": "string",
      "pattern": "^\\d{1,10}(\\.\\d{1,2})?$"
    },
    "paymentMethod": {
      "type": "string",
      "enum": [
        "CASH",
        "UPI",
        "BANK_TRANSFER",
        "OTHER"
      ]
    },
    "idempotencyKey": {
      "type": "string",
      "minLength": 8,
      "maxLength": 200
    },
    "referenceNumber": {
      "type": "string",
      "maxLength": 200
    },
    "notes": {
      "type": "string",
      "maxLength": 2000
    }
  },
  "required": [
    "amount",
    "paymentMethod",
    "idempotencyKey"
  ],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/FinePayment"
}
```

### POST /api/v1/fines/{id}/waive

Access: **WAIVE_FINE**. 

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "reason": {
      "type": "string",
      "minLength": 3,
      "maxLength": 2000
    }
  },
  "required": [
    "reason"
  ],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/Fine"
}
```

### GET /api/v1/me/loans

Access: **STUDENT**. Identity comes only from the authenticated session.

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "status": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "RETURNED",
        "LOST"
      ]
    },
    "overdue": {
      "type": "string",
      "enum": [
        "true",
        "false"
      ]
    },
    "issuedFrom": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "issuedTo": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "dueFrom": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "dueTo": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/LoanList"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/me/history

Access: **STUDENT**. Identity comes only from the authenticated session.

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "status": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "RETURNED",
        "LOST"
      ]
    },
    "overdue": {
      "type": "string",
      "enum": [
        "true",
        "false"
      ]
    },
    "issuedFrom": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "issuedTo": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "dueFrom": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "dueTo": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/PersonalLoanHistory"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/me/fines

Access: **STUDENT**. Identity comes only from the authenticated session.

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "status": {
      "type": "string",
      "enum": [
        "UNPAID",
        "PARTIALLY_PAID",
        "PAID",
        "WAIVED"
      ]
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "loanId": {
      "type": "string",
      "format": "uuid"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/PersonalFine"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/me/payments

Access: **STUDENT**. Identity comes only from the authenticated session.

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "status": {
      "type": "string",
      "enum": [
        "UNPAID",
        "PARTIALLY_PAID",
        "PAID",
        "WAIVED"
      ]
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "loanId": {
      "type": "string",
      "format": "uuid"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/PersonalPayment"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/students/{id}/loans

Access: **STAFF**. ID is User UUID, not StudentProfile UUID.

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "status": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "RETURNED",
        "LOST"
      ]
    },
    "overdue": {
      "type": "string",
      "enum": [
        "true",
        "false"
      ]
    },
    "issuedFrom": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "issuedTo": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "dueFrom": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    },
    "dueTo": {
      "type": "string",
      "format": "date-time",
      "description": "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE."
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/LoanList"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/students/{id}/fines

Access: **STAFF**. ID is User UUID, not StudentProfile UUID.

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "status": {
      "type": "string",
      "enum": [
        "UNPAID",
        "PARTIALLY_PAID",
        "PAID",
        "WAIVED"
      ]
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "loanId": {
      "type": "string",
      "format": "uuid"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/FineDetail"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/dashboard/admin

Access: **VIEW_REPORTS**. 

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "from": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "to": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 50,
      "default": 10
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/AdminDashboard"
}
```

### GET /api/v1/dashboard/admin/activity

Access: **VIEW_REPORTS**. 

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "from": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "to": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 50,
      "default": 10
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/Activity"
}
```

### GET /api/v1/dashboard/admin/popular-books

Access: **VIEW_REPORTS**. 

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "from": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "to": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 50,
      "default": 10
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "range": {
      "type": "object",
      "properties": {
        "from": {
          "type": "string"
        },
        "to": {
          "type": "string"
        }
      }
    },
    "items": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "title": {
            "type": "string"
          },
          "author": {
            "type": "string"
          },
          "borrowCount": {
            "type": "integer"
          }
        }
      }
    }
  }
}
```

### GET /api/v1/me/dashboard

Access: **STUDENT**. 

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/StudentDashboard"
}
```

### GET /api/v1/settings

Access: **VIEW_REPORTS**. 

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/LibrarySettings"
}
```

### PATCH /api/v1/settings

Access: **MANAGE_SETTINGS**. ADMIN only. Existing loan due dates and fine-rate snapshots remain unchanged.

JSON request body:

```json
{
  "type": "object",
  "properties": {
    "maxBorrowLimit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100
    },
    "loanDurationDays": {
      "type": "integer",
      "minimum": 1,
      "maximum": 365
    },
    "finePerDay": {
      "type": "string",
      "pattern": "^\\d{1,8}(\\.\\d{1,2})?$"
    },
    "maxRenewals": {
      "type": "integer",
      "minimum": 0,
      "maximum": 20
    },
    "renewalDurationDays": {
      "type": "integer",
      "minimum": 1,
      "maximum": 365
    },
    "blockOnUnpaidFines": {
      "type": "boolean"
    },
    "maxOutstandingFine": {
      "type": "string",
      "pattern": "^\\d{1,8}(\\.\\d{1,2})?$"
    },
    "blockOnOverdueLoans": {
      "type": "boolean"
    },
    "reservationExpiryHours": {
      "type": "integer",
      "minimum": 1,
      "maximum": 720
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/LibrarySettings"
}
```

### GET /api/v1/me/notifications

Access: **AUTHENTICATED**. 

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "maximum": 1000000,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "isRead": {
      "type": "string",
      "enum": [
        "true",
        "false"
      ]
    },
    "type": {
      "type": "string",
      "enum": [
        "BOOK_ISSUED",
        "BOOK_RETURNED",
        "DUE_SOON",
        "OVERDUE",
        "FINE_CREATED",
        "FINE_PAID",
        "RESERVATION_READY",
        "GENERAL"
      ]
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/OwnNotification"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/me/notifications/unread-count

Access: **AUTHENTICATED**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "count": {
      "type": "integer"
    }
  }
}
```

### PATCH /api/v1/me/notifications/{id}/read

Access: **AUTHENTICATED**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "updated": {
      "type": "integer"
    }
  }
}
```

### PATCH /api/v1/me/notifications/read-all

Access: **AUTHENTICATED**. 

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "updated": {
      "type": "integer"
    }
  }
}
```

### GET /api/v1/reports/loans

Access: **VIEW_REPORTS**. Date range applies to issuedAt for loans, createdAt for other reports; default trailing 31 Kolkata days, max 366. CSV exports only the requested page (max 100), nesting as quoted JSON; formula cells escaped.

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "maximum": 1000000,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "from": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "to": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "department": {
      "type": "string",
      "maxLength": 150
    },
    "semester": {
      "type": "integer",
      "minimum": 1,
      "maximum": 20
    },
    "categoryId": {
      "type": "string",
      "format": "uuid"
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "loanStatus": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "RETURNED",
        "LOST"
      ]
    },
    "fineStatus": {
      "type": "string",
      "enum": [
        "UNPAID",
        "PARTIALLY_PAID",
        "PAID",
        "WAIVED"
      ]
    },
    "inventoryStatus": {
      "type": "string",
      "enum": [
        "AVAILABLE",
        "BORROWED",
        "RESERVED",
        "LOST",
        "DAMAGED",
        "MAINTENANCE",
        "WITHDRAWN"
      ]
    },
    "studentStatus": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "SUSPENDED",
        "INACTIVE"
      ]
    },
    "format": {
      "type": "string",
      "enum": [
        "json",
        "csv"
      ],
      "default": "json"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "range": {
      "type": "object",
      "properties": {
        "from": {
          "type": "string"
        },
        "to": {
          "type": "string"
        }
      }
    },
    "summary": {
      "type": "object",
      "properties": {
        "total": {
          "type": "integer"
        },
        "byStatus": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "status": {
                "type": "string"
              },
              "count": {
                "type": "integer"
              }
            }
          }
        }
      }
    },
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/ReportLoan"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/reports/overdue

Access: **VIEW_REPORTS**. Date range applies to issuedAt for loans, createdAt for other reports; default trailing 31 Kolkata days, max 366. CSV exports only the requested page (max 100), nesting as quoted JSON; formula cells escaped.

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "maximum": 1000000,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "from": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "to": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "department": {
      "type": "string",
      "maxLength": 150
    },
    "semester": {
      "type": "integer",
      "minimum": 1,
      "maximum": 20
    },
    "categoryId": {
      "type": "string",
      "format": "uuid"
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "loanStatus": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "RETURNED",
        "LOST"
      ]
    },
    "fineStatus": {
      "type": "string",
      "enum": [
        "UNPAID",
        "PARTIALLY_PAID",
        "PAID",
        "WAIVED"
      ]
    },
    "inventoryStatus": {
      "type": "string",
      "enum": [
        "AVAILABLE",
        "BORROWED",
        "RESERVED",
        "LOST",
        "DAMAGED",
        "MAINTENANCE",
        "WITHDRAWN"
      ]
    },
    "studentStatus": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "SUSPENDED",
        "INACTIVE"
      ]
    },
    "format": {
      "type": "string",
      "enum": [
        "json",
        "csv"
      ],
      "default": "json"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "range": {
      "type": "object",
      "properties": {
        "from": {
          "type": "string"
        },
        "to": {
          "type": "string"
        }
      }
    },
    "summary": {
      "type": "object",
      "properties": {
        "total": {
          "type": "integer"
        },
        "byStatus": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "status": {
                "type": "string"
              },
              "count": {
                "type": "integer"
              }
            }
          }
        }
      }
    },
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/ReportLoan"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/reports/fines

Access: **VIEW_REPORTS**. Date range applies to issuedAt for loans, createdAt for other reports; default trailing 31 Kolkata days, max 366. CSV exports only the requested page (max 100), nesting as quoted JSON; formula cells escaped.

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "maximum": 1000000,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "from": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "to": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "department": {
      "type": "string",
      "maxLength": 150
    },
    "semester": {
      "type": "integer",
      "minimum": 1,
      "maximum": 20
    },
    "categoryId": {
      "type": "string",
      "format": "uuid"
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "loanStatus": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "RETURNED",
        "LOST"
      ]
    },
    "fineStatus": {
      "type": "string",
      "enum": [
        "UNPAID",
        "PARTIALLY_PAID",
        "PAID",
        "WAIVED"
      ]
    },
    "inventoryStatus": {
      "type": "string",
      "enum": [
        "AVAILABLE",
        "BORROWED",
        "RESERVED",
        "LOST",
        "DAMAGED",
        "MAINTENANCE",
        "WITHDRAWN"
      ]
    },
    "studentStatus": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "SUSPENDED",
        "INACTIVE"
      ]
    },
    "format": {
      "type": "string",
      "enum": [
        "json",
        "csv"
      ],
      "default": "json"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "range": {
      "type": "object",
      "properties": {
        "from": {
          "type": "string"
        },
        "to": {
          "type": "string"
        }
      }
    },
    "summary": {
      "type": "object",
      "properties": {
        "total": {
          "type": "integer"
        },
        "amount": {
          "type": "string"
        },
        "paidAmount": {
          "type": "string"
        },
        "waivedAmount": {
          "type": "string"
        },
        "outstanding": {
          "type": "string"
        }
      }
    },
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/ReportFine"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/reports/inventory

Access: **VIEW_REPORTS**. Date range applies to issuedAt for loans, createdAt for other reports; default trailing 31 Kolkata days, max 366. CSV exports only the requested page (max 100), nesting as quoted JSON; formula cells escaped.

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "maximum": 1000000,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "from": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "to": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "department": {
      "type": "string",
      "maxLength": 150
    },
    "semester": {
      "type": "integer",
      "minimum": 1,
      "maximum": 20
    },
    "categoryId": {
      "type": "string",
      "format": "uuid"
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "loanStatus": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "RETURNED",
        "LOST"
      ]
    },
    "fineStatus": {
      "type": "string",
      "enum": [
        "UNPAID",
        "PARTIALLY_PAID",
        "PAID",
        "WAIVED"
      ]
    },
    "inventoryStatus": {
      "type": "string",
      "enum": [
        "AVAILABLE",
        "BORROWED",
        "RESERVED",
        "LOST",
        "DAMAGED",
        "MAINTENANCE",
        "WITHDRAWN"
      ]
    },
    "studentStatus": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "SUSPENDED",
        "INACTIVE"
      ]
    },
    "format": {
      "type": "string",
      "enum": [
        "json",
        "csv"
      ],
      "default": "json"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "range": {
      "type": "object",
      "properties": {
        "from": {
          "type": "string"
        },
        "to": {
          "type": "string"
        }
      }
    },
    "summary": {
      "type": "object",
      "properties": {
        "total": {
          "type": "integer"
        },
        "byStatus": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "status": {
                "type": "string"
              },
              "count": {
                "type": "integer"
              }
            }
          }
        }
      }
    },
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/ReportInventory"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/reports/students

Access: **VIEW_REPORTS**. Date range applies to issuedAt for loans, createdAt for other reports; default trailing 31 Kolkata days, max 366. CSV exports only the requested page (max 100), nesting as quoted JSON; formula cells escaped.

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "maximum": 1000000,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "from": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "to": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "department": {
      "type": "string",
      "maxLength": 150
    },
    "semester": {
      "type": "integer",
      "minimum": 1,
      "maximum": 20
    },
    "categoryId": {
      "type": "string",
      "format": "uuid"
    },
    "search": {
      "type": "string",
      "maxLength": 200
    },
    "loanStatus": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "RETURNED",
        "LOST"
      ]
    },
    "fineStatus": {
      "type": "string",
      "enum": [
        "UNPAID",
        "PARTIALLY_PAID",
        "PAID",
        "WAIVED"
      ]
    },
    "inventoryStatus": {
      "type": "string",
      "enum": [
        "AVAILABLE",
        "BORROWED",
        "RESERVED",
        "LOST",
        "DAMAGED",
        "MAINTENANCE",
        "WITHDRAWN"
      ]
    },
    "studentStatus": {
      "type": "string",
      "enum": [
        "ACTIVE",
        "SUSPENDED",
        "INACTIVE"
      ]
    },
    "format": {
      "type": "string",
      "enum": [
        "json",
        "csv"
      ],
      "default": "json"
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "range": {
      "type": "object",
      "properties": {
        "from": {
          "type": "string"
        },
        "to": {
          "type": "string"
        }
      }
    },
    "summary": {
      "type": "object",
      "properties": {
        "total": {
          "type": "integer"
        },
        "byDepartment": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "department": {
                "type": "string"
              },
              "count": {
                "type": "integer"
              }
            }
          }
        },
        "departmentGroupsLimitedTo": {
          "type": "integer"
        }
      }
    },
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/ReportStudent"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  }
}
```

### GET /api/v1/audit-logs

Access: **VIEW_AUDIT_LOGS**. 

Query parameters:

```json
{
  "type": "object",
  "properties": {
    "page": {
      "type": "integer",
      "minimum": 1,
      "maximum": 1000000,
      "default": 1
    },
    "limit": {
      "type": "integer",
      "minimum": 1,
      "maximum": 100,
      "default": 20
    },
    "from": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "to": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
    },
    "actorId": {
      "type": "string",
      "format": "uuid"
    },
    "action": {
      "type": "string",
      "maxLength": 150
    },
    "entityType": {
      "type": "string",
      "maxLength": 100
    }
  },
  "required": [],
  "additionalProperties": false
}
```

Success HTTP 200; data shape:

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/AuditEntry"
      }
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    },
    "range": {
      "type": "object",
      "properties": {
        "from": {
          "type": "string"
        },
        "to": {
          "type": "string"
        }
      }
    }
  }
}
```

### GET /api/v1/audit-logs/{id}

Access: **VIEW_AUDIT_LOGS**. ADMIN only; arbitrary metadata is excluded for credential safety.

Success HTTP 200; data shape:

```json
{
  "$ref": "#/components/schemas/AuditEntry"
}
```

## Shared response schemas

```json
{
  "User": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "email": {
        "type": "string"
      },
      "role": {
        "type": "string"
      },
      "status": {
        "type": "string"
      },
      "mustChangePassword": {
        "type": "boolean"
      },
      "lastLoginAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      },
      "updatedAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "StudentProfile": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "userId": {
        "type": "string"
      },
      "enrollmentNumber": {
        "type": "string"
      },
      "department": {
        "type": "string"
      },
      "course": {
        "type": "string"
      },
      "semester": {
        "type": "number"
      },
      "academicYear": {
        "type": "string"
      },
      "phone": {
        "type": "string",
        "nullable": true
      },
      "admissionDate": {
        "type": "string",
        "format": "date-time"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      },
      "updatedAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "Category": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      },
      "updatedAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "Book": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "author": {
        "type": "string"
      },
      "isbn": {
        "type": "string",
        "nullable": true
      },
      "publisher": {
        "type": "string"
      },
      "publicationYear": {
        "type": "number"
      },
      "edition": {
        "type": "string"
      },
      "language": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "coverImageUrl": {
        "type": "string",
        "nullable": true
      },
      "categoryId": {
        "type": "string"
      },
      "shelfLocation": {
        "type": "string"
      },
      "isArchived": {
        "type": "boolean"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      },
      "updatedAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "BookCopy": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "bookId": {
        "type": "string"
      },
      "accessionNumber": {
        "type": "string"
      },
      "barcode": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string"
      },
      "condition": {
        "type": "string"
      },
      "acquiredAt": {
        "type": "string",
        "format": "date-time"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      },
      "updatedAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "Loan": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "studentId": {
        "type": "string"
      },
      "bookCopyId": {
        "type": "string"
      },
      "issuedById": {
        "type": "string"
      },
      "returnedToId": {
        "type": "string",
        "nullable": true
      },
      "issuedAt": {
        "type": "string",
        "format": "date-time"
      },
      "dueDate": {
        "type": "string",
        "format": "date-time"
      },
      "returnedAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "status": {
        "type": "string"
      },
      "fineRatePerDay": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "renewalCount": {
        "type": "number"
      },
      "notes": {
        "type": "string",
        "nullable": true
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      },
      "updatedAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "Fine": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "loanId": {
        "type": "string"
      },
      "studentId": {
        "type": "string"
      },
      "amount": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "paidAmount": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "waivedAmount": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "status": {
        "type": "string"
      },
      "paidAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "waivedById": {
        "type": "string",
        "nullable": true
      },
      "waiverReason": {
        "type": "string",
        "nullable": true
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      },
      "updatedAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "FinePayment": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "fineId": {
        "type": "string"
      },
      "amount": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "receivedById": {
        "type": "string"
      },
      "paymentMethod": {
        "type": "string"
      },
      "referenceNumber": {
        "type": "string",
        "nullable": true
      },
      "idempotencyKey": {
        "type": "string"
      },
      "notes": {
        "type": "string",
        "nullable": true
      },
      "paidAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "Reservation": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "studentId": {
        "type": "string"
      },
      "bookId": {
        "type": "string"
      },
      "allocatedCopyId": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string"
      },
      "reservedAt": {
        "type": "string",
        "format": "date-time"
      },
      "expiresAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "fulfilledAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      },
      "updatedAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "Session": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "userId": {
        "type": "string"
      },
      "rotatedAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "tokenFamily": {
        "type": "string"
      },
      "userAgent": {
        "type": "string",
        "nullable": true
      },
      "expiresAt": {
        "type": "string",
        "format": "date-time"
      },
      "revokedAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "Notification": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "userId": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "message": {
        "type": "string"
      },
      "type": {
        "type": "string"
      },
      "isRead": {
        "type": "boolean"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "LibrarySettings": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "maxBorrowLimit": {
        "type": "number"
      },
      "loanDurationDays": {
        "type": "number"
      },
      "finePerDay": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "maxRenewals": {
        "type": "number"
      },
      "renewalDurationDays": {
        "type": "number"
      },
      "blockOnUnpaidFines": {
        "type": "boolean"
      },
      "blockOnOverdueLoans": {
        "type": "boolean"
      },
      "maxOutstandingFine": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "reservationExpiryHours": {
        "type": "number"
      },
      "updatedAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "AuditLog": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "actorId": {
        "type": "string",
        "nullable": true
      },
      "action": {
        "type": "string"
      },
      "entityType": {
        "type": "string"
      },
      "entityId": {
        "type": "string"
      },
      "metadata": {
        "type": "object"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "Pagination": {
    "type": "object",
    "properties": {
      "page": {
        "type": "integer"
      },
      "limit": {
        "type": "integer"
      },
      "total": {
        "type": "integer"
      },
      "totalPages": {
        "type": "integer",
        "description": "Present on CRUD and reporting lists; omitted by older circulation lists."
      }
    }
  },
  "InventoryCounts": {
    "type": "object",
    "properties": {
      "total": {
        "type": "integer"
      },
      "available": {
        "type": "integer"
      },
      "borrowed": {
        "type": "integer"
      },
      "reserved": {
        "type": "integer"
      },
      "damaged": {
        "type": "integer"
      },
      "lost": {
        "type": "integer"
      }
    }
  },
  "Student": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "email": {
        "type": "string"
      },
      "role": {
        "type": "string",
        "enum": [
          "STUDENT"
        ]
      },
      "status": {
        "type": "string"
      },
      "mustChangePassword": {
        "type": "boolean"
      },
      "createdAt": {
        "type": "string"
      },
      "studentProfile": {
        "$ref": "#/components/schemas/StudentProfile"
      }
    }
  },
  "BookDetail": {
    "allOf": [
      {
        "$ref": "#/components/schemas/Book"
      },
      {
        "type": "object",
        "properties": {
          "category": {
            "$ref": "#/components/schemas/Category"
          },
          "inventory": {
            "$ref": "#/components/schemas/InventoryCounts"
          }
        }
      }
    ]
  },
  "LoanDetail": {
    "allOf": [
      {
        "$ref": "#/components/schemas/Loan"
      },
      {
        "type": "object",
        "properties": {
          "student": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "enrollmentNumber": {
                "type": "string"
              },
              "user": {
                "type": "object",
                "properties": {
                  "id": {
                    "type": "string"
                  },
                  "name": {
                    "type": "string"
                  },
                  "status": {
                    "type": "string"
                  },
                  "mustChangePassword": {
                    "type": "boolean"
                  }
                }
              }
            }
          },
          "bookCopy": {
            "allOf": [
              {
                "$ref": "#/components/schemas/BookCopy"
              },
              {
                "type": "object",
                "properties": {
                  "book": {
                    "type": "object",
                    "properties": {
                      "id": {
                        "type": "string"
                      },
                      "title": {
                        "type": "string"
                      },
                      "author": {
                        "type": "string"
                      },
                      "isArchived": {
                        "type": "boolean"
                      }
                    }
                  }
                }
              }
            ]
          },
          "overdueDays": {
            "type": "integer"
          },
          "daysRemaining": {
            "type": "integer"
          },
          "estimatedFine": {
            "type": "string"
          },
          "renewalEligible": {
            "type": "boolean"
          }
        }
      }
    ]
  },
  "FineDetail": {
    "allOf": [
      {
        "$ref": "#/components/schemas/Fine"
      },
      {
        "type": "object",
        "properties": {
          "outstanding": {
            "type": "string"
          }
        }
      }
    ]
  },
  "PersonalLoanHistory": {
    "allOf": [
      {
        "$ref": "#/components/schemas/LoanList"
      },
      {
        "type": "object",
        "properties": {
          "fine": {
            "type": "object",
            "properties": {
              "amount": {
                "type": "string"
              },
              "status": {
                "type": "string"
              }
            },
            "nullable": true
          }
        }
      }
    ]
  },
  "PersonalFine": {
    "allOf": [
      {
        "$ref": "#/components/schemas/FineDetail"
      },
      {
        "type": "object",
        "properties": {
          "loan": {
            "type": "object",
            "properties": {
              "issuedAt": {
                "type": "string",
                "format": "date-time"
              },
              "bookCopy": {
                "type": "object",
                "properties": {
                  "accessionNumber": {
                    "type": "string"
                  },
                  "book": {
                    "type": "object",
                    "properties": {
                      "title": {
                        "type": "string"
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    ]
  },
  "PersonalPayment": {
    "allOf": [
      {
        "$ref": "#/components/schemas/FinePayment"
      },
      {
        "type": "object",
        "properties": {
          "fine": {
            "type": "object",
            "properties": {
              "loanId": {
                "type": "string"
              },
              "loan": {
                "type": "object",
                "properties": {
                  "issuedAt": {
                    "type": "string",
                    "format": "date-time"
                  },
                  "bookCopy": {
                    "type": "object",
                    "properties": {
                      "accessionNumber": {
                        "type": "string"
                      },
                      "book": {
                        "type": "object",
                        "properties": {
                          "title": {
                            "type": "string"
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    ]
  },
  "FineTotals": {
    "type": "object",
    "properties": {
      "amount": {
        "type": "string"
      },
      "paidAmount": {
        "type": "string"
      },
      "waivedAmount": {
        "type": "string"
      },
      "outstanding": {
        "type": "string"
      }
    }
  },
  "Activity": {
    "type": "object",
    "properties": {
      "range": {
        "type": "object",
        "properties": {
          "from": {
            "type": "string"
          },
          "to": {
            "type": "string"
          }
        }
      },
      "daily": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "date": {
              "type": "string"
            },
            "issued": {
              "type": "integer"
            },
            "returned": {
              "type": "integer"
            }
          }
        }
      },
      "weekly": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "period": {
              "type": "string"
            },
            "issued": {
              "type": "integer"
            },
            "returned": {
              "type": "integer"
            }
          }
        }
      },
      "monthly": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "period": {
              "type": "string"
            },
            "issued": {
              "type": "integer"
            },
            "returned": {
              "type": "integer"
            }
          }
        }
      }
    }
  },
  "AdminDashboard": {
    "type": "object",
    "properties": {
      "students": {
        "type": "object",
        "properties": {
          "total": {
            "type": "integer"
          },
          "active": {
            "type": "integer"
          },
          "suspended": {
            "type": "integer"
          }
        }
      },
      "books": {
        "type": "object",
        "properties": {
          "totalUnique": {
            "type": "integer"
          },
          "totalCopies": {
            "type": "integer"
          }
        }
      },
      "inventoryDistribution": {
        "type": "object",
        "additionalProperties": {
          "type": "integer"
        }
      },
      "loans": {
        "type": "object",
        "properties": {
          "active": {
            "type": "integer"
          },
          "overdue": {
            "type": "integer"
          },
          "issuedToday": {
            "type": "integer"
          },
          "returnedToday": {
            "type": "integer"
          }
        }
      },
      "fines": {
        "allOf": [
          {
            "$ref": "#/components/schemas/FineTotals"
          },
          {
            "type": "object",
            "properties": {
              "totalCollected": {
                "type": "string"
              },
              "estimatedActiveOverdue": {
                "type": "string"
              }
            }
          }
        ]
      },
      "recentTransactions": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/RecentStaffLoan"
        }
      },
      "activity": {
        "$ref": "#/components/schemas/Activity"
      },
      "popularBooks": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "title": {
              "type": "string"
            },
            "author": {
              "type": "string"
            },
            "borrowCount": {
              "type": "integer"
            }
          }
        }
      }
    }
  },
  "StudentDashboard": {
    "type": "object",
    "properties": {
      "profile": {
        "$ref": "#/components/schemas/StudentProfileSummary"
      },
      "borrowing": {
        "type": "object",
        "properties": {
          "active": {
            "type": "integer"
          },
          "maxBorrowLimit": {
            "type": "integer"
          },
          "remainingCapacity": {
            "type": "integer"
          },
          "dueToday": {
            "type": "integer"
          },
          "dueWithinSevenDays": {
            "type": "integer"
          },
          "overdue": {
            "type": "integer"
          },
          "totalReturned": {
            "type": "integer"
          },
          "eligible": {
            "type": "boolean"
          },
          "reasons": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        }
      },
      "fines": {
        "allOf": [
          {
            "$ref": "#/components/schemas/FineTotals"
          },
          {
            "type": "object",
            "properties": {
              "estimatedActiveOverdue": {
                "type": "string"
              }
            }
          }
        ]
      },
      "currentLoans": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/CurrentDashboardLoan"
        }
      },
      "currentLoansTruncated": {
        "type": "boolean"
      },
      "recentHistory": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/RecentStudentLoan"
        }
      },
      "notifications": {
        "type": "object",
        "properties": {
          "unreadCount": {
            "type": "integer"
          },
          "recent": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/OwnNotification"
            }
          }
        }
      }
    }
  },
  "AuditEntry": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "actorId": {
        "type": "string",
        "nullable": true
      },
      "action": {
        "type": "string"
      },
      "entityType": {
        "type": "string"
      },
      "entityId": {
        "type": "string"
      },
      "createdAt": {
        "type": "string"
      },
      "actor": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "role": {
            "type": "string"
          }
        },
        "nullable": true
      }
    }
  },
  "Error": {
    "type": "object",
    "properties": {
      "success": {
        "type": "boolean",
        "enum": [
          false
        ]
      },
      "message": {
        "type": "string"
      },
      "code": {
        "type": "string"
      }
    }
  },
  "AuthUser": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "email": {
        "type": "string"
      },
      "role": {
        "type": "string"
      },
      "status": {
        "type": "string"
      },
      "mustChangePassword": {
        "type": "boolean"
      }
    }
  },
  "OwnNotification": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "message": {
        "type": "string"
      },
      "type": {
        "type": "string"
      },
      "isRead": {
        "type": "boolean"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  },
  "StudentProfileSummary": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "enrollmentNumber": {
        "type": "string"
      },
      "department": {
        "type": "string"
      },
      "course": {
        "type": "string"
      },
      "semester": {
        "type": "number"
      },
      "academicYear": {
        "type": "string"
      },
      "phone": {
        "type": "string",
        "nullable": true
      },
      "admissionDate": {
        "type": "string",
        "format": "date-time"
      },
      "user": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "email": {
            "type": "string"
          },
          "status": {
            "type": "string"
          },
          "mustChangePassword": {
            "type": "boolean"
          }
        }
      }
    }
  },
  "LoanMutation": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "studentId": {
        "type": "string"
      },
      "bookCopyId": {
        "type": "string"
      },
      "issuedById": {
        "type": "string"
      },
      "returnedToId": {
        "type": "string",
        "nullable": true
      },
      "issuedAt": {
        "type": "string",
        "format": "date-time"
      },
      "dueDate": {
        "type": "string",
        "format": "date-time"
      },
      "returnedAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "status": {
        "type": "string"
      },
      "fineRatePerDay": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "renewalCount": {
        "type": "number"
      },
      "notes": {
        "type": "string",
        "nullable": true
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      },
      "updatedAt": {
        "type": "string",
        "format": "date-time"
      },
      "student": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "enrollmentNumber": {
            "type": "string"
          },
          "user": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "name": {
                "type": "string"
              },
              "status": {
                "type": "string"
              },
              "mustChangePassword": {
                "type": "boolean"
              }
            }
          }
        }
      },
      "bookCopy": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "bookId": {
            "type": "string"
          },
          "accessionNumber": {
            "type": "string"
          },
          "barcode": {
            "type": "string",
            "nullable": true
          },
          "status": {
            "type": "string"
          },
          "condition": {
            "type": "string"
          },
          "acquiredAt": {
            "type": "string",
            "format": "date-time"
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "updatedAt": {
            "type": "string",
            "format": "date-time"
          },
          "book": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "title": {
                "type": "string"
              },
              "author": {
                "type": "string"
              },
              "isArchived": {
                "type": "boolean"
              }
            }
          }
        }
      }
    }
  },
  "LoanRead": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "studentId": {
        "type": "string"
      },
      "bookCopyId": {
        "type": "string"
      },
      "issuedById": {
        "type": "string"
      },
      "returnedToId": {
        "type": "string",
        "nullable": true
      },
      "issuedAt": {
        "type": "string",
        "format": "date-time"
      },
      "dueDate": {
        "type": "string",
        "format": "date-time"
      },
      "returnedAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "status": {
        "type": "string"
      },
      "fineRatePerDay": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "renewalCount": {
        "type": "number"
      },
      "notes": {
        "type": "string",
        "nullable": true
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      },
      "updatedAt": {
        "type": "string",
        "format": "date-time"
      },
      "student": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "enrollmentNumber": {
            "type": "string"
          },
          "user": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "name": {
                "type": "string"
              },
              "status": {
                "type": "string"
              },
              "mustChangePassword": {
                "type": "boolean"
              }
            }
          }
        }
      },
      "bookCopy": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "bookId": {
            "type": "string"
          },
          "accessionNumber": {
            "type": "string"
          },
          "barcode": {
            "type": "string",
            "nullable": true
          },
          "status": {
            "type": "string"
          },
          "condition": {
            "type": "string"
          },
          "acquiredAt": {
            "type": "string",
            "format": "date-time"
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "updatedAt": {
            "type": "string",
            "format": "date-time"
          },
          "book": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "title": {
                "type": "string"
              },
              "author": {
                "type": "string"
              },
              "isArchived": {
                "type": "boolean"
              }
            }
          }
        }
      },
      "estimatedFine": {
        "type": "string"
      },
      "overdueDays": {
        "type": "integer"
      }
    }
  },
  "LoanList": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "studentId": {
        "type": "string"
      },
      "bookCopyId": {
        "type": "string"
      },
      "issuedById": {
        "type": "string"
      },
      "returnedToId": {
        "type": "string",
        "nullable": true
      },
      "issuedAt": {
        "type": "string",
        "format": "date-time"
      },
      "dueDate": {
        "type": "string",
        "format": "date-time"
      },
      "returnedAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "status": {
        "type": "string"
      },
      "fineRatePerDay": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "renewalCount": {
        "type": "number"
      },
      "notes": {
        "type": "string",
        "nullable": true
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      },
      "updatedAt": {
        "type": "string",
        "format": "date-time"
      },
      "student": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "enrollmentNumber": {
            "type": "string"
          },
          "user": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "name": {
                "type": "string"
              },
              "status": {
                "type": "string"
              },
              "mustChangePassword": {
                "type": "boolean"
              }
            }
          }
        }
      },
      "bookCopy": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "bookId": {
            "type": "string"
          },
          "accessionNumber": {
            "type": "string"
          },
          "barcode": {
            "type": "string",
            "nullable": true
          },
          "status": {
            "type": "string"
          },
          "condition": {
            "type": "string"
          },
          "acquiredAt": {
            "type": "string",
            "format": "date-time"
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "updatedAt": {
            "type": "string",
            "format": "date-time"
          },
          "book": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "title": {
                "type": "string"
              },
              "author": {
                "type": "string"
              },
              "isArchived": {
                "type": "boolean"
              }
            }
          }
        }
      },
      "estimatedFine": {
        "type": "string"
      },
      "overdueDays": {
        "type": "integer"
      },
      "daysRemaining": {
        "type": "integer"
      },
      "renewalEligible": {
        "type": "boolean"
      }
    }
  },
  "CurrentDashboardLoan": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "issuedAt": {
        "type": "string",
        "format": "date-time"
      },
      "dueDate": {
        "type": "string",
        "format": "date-time"
      },
      "status": {
        "type": "string"
      },
      "renewalCount": {
        "type": "number"
      },
      "fineRatePerDay": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "bookCopy": {
        "type": "object",
        "properties": {
          "accessionNumber": {
            "type": "string"
          },
          "book": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "title": {
                "type": "string"
              },
              "author": {
                "type": "string"
              }
            }
          }
        }
      },
      "overdueDays": {
        "type": "integer"
      },
      "daysRemaining": {
        "type": "integer"
      },
      "estimatedFine": {
        "type": "string"
      }
    }
  },
  "RecentStudentLoan": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "status": {
        "type": "string"
      },
      "issuedAt": {
        "type": "string",
        "format": "date-time"
      },
      "returnedAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "dueDate": {
        "type": "string",
        "format": "date-time"
      },
      "bookCopy": {
        "type": "object",
        "properties": {
          "book": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "title": {
                "type": "string"
              }
            }
          }
        }
      }
    }
  },
  "RecentStaffLoan": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "status": {
        "type": "string"
      },
      "issuedAt": {
        "type": "string",
        "format": "date-time"
      },
      "dueDate": {
        "type": "string",
        "format": "date-time"
      },
      "returnedAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "student": {
        "type": "object",
        "properties": {
          "enrollmentNumber": {
            "type": "string"
          },
          "user": {
            "type": "object",
            "properties": {
              "name": {
                "type": "string"
              }
            }
          }
        }
      },
      "bookCopy": {
        "type": "object",
        "properties": {
          "accessionNumber": {
            "type": "string"
          },
          "book": {
            "type": "object",
            "properties": {
              "title": {
                "type": "string"
              }
            }
          }
        }
      }
    }
  },
  "ReportLoan": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "status": {
        "type": "string"
      },
      "issuedAt": {
        "type": "string",
        "format": "date-time"
      },
      "dueDate": {
        "type": "string",
        "format": "date-time"
      },
      "returnedAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "renewalCount": {
        "type": "number"
      },
      "fineRatePerDay": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "student": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "enrollmentNumber": {
            "type": "string"
          },
          "department": {
            "type": "string"
          },
          "semester": {
            "type": "number"
          },
          "user": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "name": {
                "type": "string"
              },
              "email": {
                "type": "string"
              },
              "status": {
                "type": "string"
              }
            }
          }
        }
      },
      "bookCopy": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessionNumber": {
            "type": "string"
          },
          "book": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "title": {
                "type": "string"
              },
              "author": {
                "type": "string"
              },
              "categoryId": {
                "type": "string"
              }
            }
          }
        }
      },
      "overdueDays": {
        "type": "integer"
      },
      "estimatedFine": {
        "type": "string"
      }
    }
  },
  "ReportFine": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "loanId": {
        "type": "string"
      },
      "amount": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "paidAmount": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "waivedAmount": {
        "type": "string",
        "description": "Decimal money serialized as a JSON string"
      },
      "status": {
        "type": "string"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      },
      "paidAt": {
        "type": "string",
        "nullable": true,
        "format": "date-time"
      },
      "student": {
        "type": "object",
        "properties": {
          "enrollmentNumber": {
            "type": "string"
          },
          "department": {
            "type": "string"
          },
          "user": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "name": {
                "type": "string"
              },
              "email": {
                "type": "string"
              },
              "status": {
                "type": "string"
              }
            }
          }
        }
      }
    }
  },
  "ReportInventory": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "accessionNumber": {
        "type": "string"
      },
      "barcode": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string"
      },
      "condition": {
        "type": "string"
      },
      "acquiredAt": {
        "type": "string",
        "format": "date-time"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      },
      "book": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "title": {
            "type": "string"
          },
          "author": {
            "type": "string"
          },
          "categoryId": {
            "type": "string"
          },
          "shelfLocation": {
            "type": "string"
          }
        }
      }
    }
  },
  "ReportStudent": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "enrollmentNumber": {
        "type": "string"
      },
      "department": {
        "type": "string"
      },
      "course": {
        "type": "string"
      },
      "semester": {
        "type": "number"
      },
      "academicYear": {
        "type": "string"
      },
      "admissionDate": {
        "type": "string",
        "format": "date-time"
      },
      "user": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "email": {
            "type": "string"
          },
          "status": {
            "type": "string"
          }
        }
      }
    }
  }
}
```

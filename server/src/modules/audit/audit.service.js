import { prisma } from "../../config/database.js";
import { ApiError } from "../../utils/ApiError.js";
import { pageInfo, reportRange } from "../../utils/analytics.js";
// Metadata is intentionally omitted: older writers may have stored arbitrary values.
const select = {
  id: true,
  actorId: true,
  action: true,
  entityType: true,
  entityId: true,
  createdAt: true,
  actor: { select: { id: true, name: true, role: true } },
};
export async function list(q) {
  const r = reportRange(q);
  const where = {
    createdAt: { gte: r.start, lt: r.end },
    ...(q.actorId ? { actorId: q.actorId } : {}),
    ...(q.action ? { action: q.action } : {}),
    ...(q.entityType ? { entityType: q.entityType } : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      select,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }),
    prisma.auditLog.count({ where }),
  ]);
  return {
    items,
    pagination: pageInfo(q, total),
    range: { from: r.from, to: r.to },
  };
}
export async function get(id) {
  const item = await prisma.auditLog.findUnique({ where: { id }, select });
  if (!item) throw new ApiError(404, "Audit entry not found", "NOT_FOUND");
  return item;
}

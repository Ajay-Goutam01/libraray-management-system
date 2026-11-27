import { prisma } from "../../config/database.js";
import { ApiError } from "../../utils/ApiError.js";
import { pageInfo } from "../../utils/analytics.js";
export const ownNotificationWhere = (userId, id) => ({
  userId,
  ...(id ? { id } : {}),
});
export async function list(userId, q) {
  const where = {
    ...ownNotificationWhere(userId),
    ...(q.isRead ? { isRead: q.isRead === "true" } : {}),
    ...(q.type ? { type: q.type } : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.notification.findMany({
      where,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        title: true,
        message: true,
        type: true,
        isRead: true,
        createdAt: true,
      },
    }),
    prisma.notification.count({ where }),
  ]);
  return { items, pagination: pageInfo(q, total) };
}
export const unread = (userId) =>
  prisma.notification.count({ where: { userId, isRead: false } });
export async function markRead(userId, id) {
  const result = await prisma.notification.updateMany({
    where: ownNotificationWhere(userId, id),
    data: { isRead: true },
  });
  if (id && !result.count)
    throw new ApiError(404, "Notification not found", "NOT_FOUND");
  return { updated: result.count };
}

import { prisma } from "../../config/database.js";
import { atomic, audit, policies } from "../../utils/circulation.js";
export const getSettings = () => policies(prisma);
export const updateSettings = (data, actor) =>
  atomic(async (tx) => {
    const current = await policies(tx);
    const result = await tx.librarySettings.update({
      where: { id: current.id },
      data,
    });
    await audit(tx, actor, "SETTINGS_UPDATED", "LibrarySettings", current.id);
    return result;
  });

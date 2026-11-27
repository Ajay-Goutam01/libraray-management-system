import { Stat } from "../../components/common/UI";
import { money } from "../../lib/formatters";

export default function FineMetrics({ fines }) {
  return (
    <div className="student-metrics student-metrics-three">
      <Stat
        label="Outstanding finalized fines"
        value={money(fines.outstanding)}
      />
      <Stat
        label="Estimated overdue fines"
        value={money(fines.estimatedActiveOverdue)}
        detail="Active loans · finalized on return"
      />
      <Stat label="Total paid" value={money(fines.paidAmount)} />
    </div>
  );
}

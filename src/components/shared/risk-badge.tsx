import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { RiskLevel } from "@/lib/risk/indicators";

const STYLES: Record<string, string> = {
  low: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  moderate: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  elevated: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300",
  high: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  insufficient_data: "bg-muted text-muted-foreground",
};

export function RiskBadge({ level, className }: { level: string; className?: string }) {
  const labels: Record<string, string> = {
    low: "Low",
    moderate: "Moderate",
    elevated: "Elevated",
    high: "High",
    insufficient_data: "Not enough data",
  };
  return (
    <Badge variant="outline" className={cn(STYLES[level] ?? STYLES.insufficient_data, className)}>
      {labels[level] ?? level}
    </Badge>
  );
}

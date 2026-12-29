import { Badge } from "@/components/ui/badge";

export function PageHeaderHero({
  eyebrow,
  title,
  lede,
}: {
  eyebrow: string;
  title: string;
  lede: string;
}) {
  return (
    <div className="border-b bg-muted/30 py-12">
      <div className="mx-auto max-w-4xl px-4">
        <Badge variant="outline" className="mb-3">{eyebrow}</Badge>
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">{lede}</p>
      </div>
    </div>
  );
}

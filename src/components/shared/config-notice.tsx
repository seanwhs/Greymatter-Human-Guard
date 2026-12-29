import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CONFIG_HELP } from "@/lib/config-flags";

/**
 * Shown when an external service (Clerk / Neon) is not configured.
 * This is a setup aid — never a bypass. Protected data is not rendered.
 */
export function ConfigNotice({
  service,
  backLink = "/",
}: {
  service: "clerk" | "database" | "auth";
  backLink?: string;
}) {
  const isAuth = service === "clerk" || service === "auth";
  const vars = isAuth ? CONFIG_HELP.clerk.missing : CONFIG_HELP.database.missing;
  const title = isAuth
    ? "Authentication is not configured yet"
    : "Database is not configured yet";
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <Alert>
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription className="space-y-3 pt-2">
          <p>
            GREYMATTER HUMANGUARD AI uses <strong>Clerk</strong> for identity and{" "}
            <strong>Neon PostgreSQL</strong> for data. This environment is missing{" "}
            {isAuth ? "Clerk" : "database"} configuration, so protected features are
            unavailable — and nothing is accessible without it. This is fail-closed by
            design: there is no demo bypass for user data.
          </p>
          <p className="text-sm">
            Set the following environment variables:{" "}
            {vars.map((v) => (
              <code key={v} className="mx-1 rounded bg-muted px-1.5 py-0.5 text-xs">{v}</code>
            ))}
          </p>
          <p className="text-sm text-muted-foreground">
            Step-by-step instructions: {isAuth ? CONFIG_HELP.clerk.doc : CONFIG_HELP.database.doc}
          </p>
          <Button asChild variant="outline" size="sm">
            <a href={backLink}>Back to home</a>
          </Button>
        </AlertDescription>
      </Alert>
    </div>
  );
}

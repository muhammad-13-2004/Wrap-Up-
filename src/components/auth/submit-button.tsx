import { Loader2 } from "lucide-react";
import { ArrowBadge, buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SubmitButton({
  pending,
  children,
  pendingLabel,
}: {
  pending: boolean;
  children: React.ReactNode;
  pendingLabel: string;
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={cn(buttonStyles({ size: "lg", withBadge: true }), "w-full justify-between pl-7")}
    >
      <span>{pending ? pendingLabel : children}</span>
      {pending ? (
        <span className="grid size-9 place-items-center rounded-full bg-coral text-ink">
          <Loader2 className="size-4 animate-spin" />
        </span>
      ) : (
        <ArrowBadge />
      )}
    </button>
  );
}

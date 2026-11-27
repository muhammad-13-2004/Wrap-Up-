import { cva, type VariantProps } from "class-variance-authority";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const buttonStyles = cva(
  [
    "group/button relative inline-flex select-none items-center justify-center gap-3 whitespace-nowrap rounded-full font-bold",
    "transition-[background-color,color,box-shadow,transform] duration-300 ease-[var(--ease-editorial)]",
    "active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55",
  ],
  {
    variants: {
      variant: {
        primary: "bg-ink text-paper hover:bg-ink-soft",
        yellow: "bg-yellow text-ink hover:bg-yellow-deep",
        paper: "bg-paper text-ink hover:bg-cream",
        outline:
          "text-ink shadow-[inset_0_0_0_2px_var(--color-ink)] hover:bg-ink hover:text-paper",
        ghost: "text-ink hover:bg-ink/6",
      },
      size: {
        sm: "h-10 px-4 text-sm",
        md: "h-12 px-6 text-[0.95rem]",
        lg: "h-14 px-7 text-base",
      },
      withBadge: {
        true: "pr-2",
        false: "",
      },
    },
    defaultVariants: { variant: "primary", size: "md", withBadge: false },
  },
);

export type ButtonStyleProps = VariantProps<typeof buttonStyles>;

/** Round arrow that tips up-right on hover. Place inside a `buttonStyles` element. */
export function ArrowBadge({
  className,
  tone = "coral",
}: {
  className?: string;
  tone?: "coral" | "yellow" | "ink" | "paper";
}) {
  const tones = {
    coral: "bg-coral text-ink",
    yellow: "bg-yellow text-ink",
    ink: "bg-ink text-paper",
    paper: "bg-paper text-ink",
  };
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full transition-transform duration-500 ease-[var(--ease-editorial)] group-hover/button:rotate-45",
        tones[tone],
        className,
      )}
    >
      <ArrowUpRight className="size-4" strokeWidth={2.5} />
    </span>
  );
}

type ButtonProps = React.ComponentProps<"button"> & ButtonStyleProps;

export function Button({ className, variant, size, withBadge, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonStyles({ variant, size, withBadge }), className)}
      {...props}
    />
  );
}

"use client";

import { useOptimistic, useState, useTransition } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUp01Icon } from "@hugeicons/core-free-icons";
import { toggleVote } from "@/app/actions";
import { cn } from "@/lib/utils";

type State = { votes: number; voted: boolean };

export function VoteButton({
  slug,
  votes,
  voted,
  size = "sm",
  className,
}: {
  slug: string;
  votes: number;
  voted: boolean;
  size?: "sm" | "lg";
  className?: string;
}) {
  const [state, setState] = useState<State>({ votes, voted });
  const [optimistic, flip] = useOptimistic(state, (s: State) => ({
    voted: !s.voted,
    votes: s.votes + (s.voted ? -1 : 1),
  }));
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onClick(e: React.MouseEvent) {
    // Cards are links; a vote shouldn't open the product.
    e.preventDefault();
    e.stopPropagation();
    startTransition(async () => {
      flip(null);
      const res = await toggleVote(slug);
      if ("error" in res) setError(res.error);
      else {
        setError(null);
        setState(res);
      }
    });
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={optimistic.voted}
      aria-label={`${optimistic.voted ? "Remove upvote" : "Upvote"} (${optimistic.votes})`}
      title={error ?? (optimistic.voted ? "You upvoted this" : "Upvote")}
      className={cn(
        "group/vote inline-flex flex-none items-center justify-center gap-1 border font-mono tabular-nums transition-colors",
        size === "sm" ? "h-8 min-w-14 rounded-[9px] px-2 text-[13px]" : "h-11 min-w-20 rounded-xl px-4 text-[15px]",
        optimistic.voted
          ? "border-vote/40 bg-vote/10 text-vote"
          : "bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground",
        className,
      )}
    >
      <HugeiconsIcon
        icon={ArrowUp01Icon}
        size={size === "sm" ? 15 : 18}
        strokeWidth={2}
        key={String(optimistic.voted)}
        className={cn(optimistic.voted && "animate-vote")}
      />
      {optimistic.votes}
    </button>
  );
}

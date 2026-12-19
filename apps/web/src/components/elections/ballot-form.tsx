/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useActionState, useState } from "react";

import { initialActionState } from "@/lib/admin/action-state";
import { castVoteAction } from "@/lib/elections/actions";

export function ElectionBallotForm({
  electionId,
  maxChoices,
  candidates,
  initialSelected,
}: {
  electionId: string;
  maxChoices: number;
  candidates: { id: string; name: string; position: string | null; bio: string | null }[];
  initialSelected: string[];
}) {
  const [state, formAction, pending] = useActionState(castVoteAction, initialActionState);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initialSelected));

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < maxChoices) {
        next.add(id);
      }
      return next;
    });
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="electionId" value={electionId} />
      {Array.from(selected).map((id) => (
        <input key={`hidden-${id}`} type="hidden" name="candidate" value={id} />
      ))}

      <p className="text-sm text-ink/65">
        已选 <span className="font-semibold text-ink">{selected.size}</span> / 最多 {maxChoices} 人。提交后可在投票截止前重新提交以覆盖原选票。
      </p>

      <ul className="space-y-3">
        {candidates.map((candidate) => {
          const checked = selected.has(candidate.id);
          const disabled = !checked && selected.size >= maxChoices;
          return (
            <li key={candidate.id}>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                  checked
                    ? "border-bamboo bg-bamboo/10"
                    : disabled
                      ? "cursor-not-allowed border-ink/10 bg-white/40 opacity-60"
                      : "border-ink/10 bg-white/60 hover:border-bamboo/50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggle(candidate.id)}
                  className="mt-1 h-4 w-4 rounded border-ink/25 accent-bamboo"
                />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-serif-cn text-base font-bold">{candidate.name}</span>
                    {candidate.position ? (
                      <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/60">
                        {candidate.position}
                      </span>
                    ) : null}
                  </span>
                  {candidate.bio ? (
                    <span className="mt-1 block text-xs leading-relaxed text-ink/60">{candidate.bio}</span>
                  ) : null}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {state.error ? (
        <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending || selected.size === 0}
        className="inline-flex h-11 items-center rounded-full bg-ink px-6 text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
      >
        {pending ? "提交中…" : initialSelected.length > 0 ? "重新提交选票" : "提交选票"}
      </button>
    </form>
  );
}

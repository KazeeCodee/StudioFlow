"use client";

import { useActionState, startTransition, type ReactNode } from "react";
import { initialFormActionState, type FormActionState } from "@/lib/form-action-state";

type ActionFormProps = {
  action?: (data: FormData) => Promise<FormActionState | void> | void;
  children: ReactNode;
  className?: string;
  confirmation?: string;
};

export function ActionForm({ action, children, className, confirmation }: ActionFormProps) {
  const [state, submit, pending] = useActionState(
    async (_state: FormActionState, data: FormData) => (await action?.(data)) ?? initialFormActionState,
    initialFormActionState,
  );

  return (
    <form
      className={className}
      aria-busy={pending}
      onSubmit={(event) => {
        // Keep the original inputs (including passwords) in the browser on error.
        event.preventDefault();
        if (pending || (confirmation && !window.confirm(confirmation))) return;
        const data = new FormData(event.currentTarget);
        startTransition(() => submit(data));
      }}
    >
      <fieldset className="contents" disabled={pending || !action}>{children}</fieldset>
      {pending ? <p role="status" className="text-sm">Guardando…</p> : null}
      {!pending && state.status === "error" ? (
        <p role="alert" className="col-span-full text-sm font-medium text-destructive">{state.message}</p>
      ) : null}
    </form>
  );
}

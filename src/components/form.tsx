"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
import type { State } from "@/lib/forms";

export function ActionForm({ action, submit, children, className = "grid gap-3 sm:grid-cols-2" }: {
  action: (s: State, f: FormData) => Promise<State>;
  submit: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, run, pending] = useActionState(action, {} as State);
  // Gửi bằng onSubmit để React không xóa dữ liệu đã nhập khi máy chủ báo lỗi
  const ref = useRef<HTMLFormElement>(null);
  // Form thêm mới (không có id) được làm trống sau khi lưu thành công
  useEffect(() => {
    if (state.ok && ref.current && !ref.current.elements.namedItem("id")) ref.current.reset();
  }, [state]);
  return (
    <form
      ref={ref}
      method="post"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const el = e.currentTarget;
        const data = new FormData(el);
        startTransition(() => run(data));
      }}
    >
      {children}
      <div className="col-span-full flex flex-wrap items-center gap-3">
        <button className="btn" disabled={pending}>{pending ? "Đang lưu…" : submit}</button>
        <p role="status" className={state.error ? "text-sm text-red-500" : "text-sm text-emerald-500"}>
          {state.error ?? state.ok}
        </p>
      </div>
    </form>
  );
}

export function ConfirmButton({ message, children, className = "btn-danger" }: {
  message: string; children: React.ReactNode; className?: string;
}) {
  return (
    <button className={className} onClick={(e) => { if (!confirm(message)) e.preventDefault(); }}>
      {children}
    </button>
  );
}

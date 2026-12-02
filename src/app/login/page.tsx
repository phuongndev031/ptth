"use client";
import { useActionState } from "react";
import { login } from "@/actions/auth";
import { JadeLogo } from "@/components/jade-logo";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <main className="jade-bg grid min-h-dvh place-items-center p-5">
      <form action={action} className="card w-full max-w-sm p-8 text-center">
        <div className="mb-4 flex justify-center">
          <JadeLogo size={64} />
        </div>
        <h1 className="font-script text-4xl font-bold leading-tight">Phỉ Thúy Thiên Hường</h1>
        <p className="mt-1 text-sm text-muted">Quản lý doanh thu cửa hàng</p>
        <div className="mx-auto my-6 h-px w-16 bg-gold/60" />
        <input
          className="field text-center"
          type="password"
          name="password"
          placeholder="Nhập mật khẩu"
          autoFocus
          autoComplete="current-password"
        />
        {state?.error && <p className="mt-3 text-sm text-danger">{state.error}</p>}
        <button className="btn btn-jade mt-5 w-full" disabled={pending}>
          {pending ? "Đang vào…" : "Đăng nhập"}
        </button>
      </form>
    </main>
  );
}

"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, safeEqual, signSession } from "@/lib/auth";

export async function login(_: { error?: string } | undefined, fd: FormData) {
  const pw = String(fd.get("password") ?? "");
  const expected = process.env.APP_PASSWORD ?? "";
  if (!expected || !safeEqual(pw, expected)) return { error: "Mật khẩu không đúng" };
  (await cookies()).set(COOKIE, await signSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}

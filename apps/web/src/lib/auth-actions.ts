"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "./auth";

export async function logout() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/login");
}

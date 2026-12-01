import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function requireRoles(roles: string[]) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();

  if (!profile || !roles.includes(profile.role)) redirect("/");
  return { supabase, user, profile };
}

export const requireAdmin = () => requireRoles(["admin"]);
export const requireTeacher = () => requireRoles(["teacher"]);
export const requireStudent = () => requireRoles(["student"]);
// ผู้บริหารและแอดมินดูภาพรวมทั้งโรงเรียนได้
export const requireExecutive = () => requireRoles(["executive", "admin"]);
export const requireTeacherOrAdmin = () => requireRoles(["teacher", "admin"]);
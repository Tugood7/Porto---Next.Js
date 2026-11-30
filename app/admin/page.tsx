import { redirect } from "next/navigation";
import { getAdminSession } from "@/app/lib/auth";
import { getPortfolioData } from "@/app/lib/store";
import AdminClient from "./AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const initialData = await getPortfolioData();
  return <AdminClient initialData={initialData} username={session.username} />;
}


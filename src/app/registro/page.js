import { redirect } from "next/navigation";
import PageHeader from "@/components/account/PageHeader";
import RegisterForm from "@/components/account/RegisterForm";
import { getCurrentUser } from "@/lib/server/auth";
import { normalizeInviteCode } from "@/lib/server/invite";

export const dynamic = "force-dynamic";
export const metadata = { title: "Crear cuenta", robots: { index: false } };

export default async function RegisterPage({ searchParams }) {
  const { codigo } = await searchParams;
  if (await getCurrentUser()) redirect("/cuenta");

  return (
    <div className="relative z-10 mx-auto max-w-md px-4 py-10 sm:py-16">
      <PageHeader
        title="Crear cuenta"
        subtitle="El acceso es solo por invitación: necesitas el código que te dio un administrador."
      />
      <RegisterForm initialCode={normalizeInviteCode(codigo)} />
    </div>
  );
}

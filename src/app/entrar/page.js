import { redirect } from "next/navigation";
import PageHeader from "@/components/account/PageHeader";
import LoginForm from "@/components/account/LoginForm";
import { getCurrentUser, safeNext } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Entrar", robots: { index: false } };

export default async function SignInPage({ searchParams }) {
  const { next } = await searchParams;
  const target = safeNext(next);
  if (await getCurrentUser()) redirect(target);

  return (
    <div className="relative z-10 mx-auto max-w-md px-4 py-10 sm:py-16">
      <PageHeader title="Entrar" subtitle="Guarda tus fichas y conjuros favoritos." />
      <LoginForm next={target} />
    </div>
  );
}

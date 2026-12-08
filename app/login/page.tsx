import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { Shell } from "@/components/shell";
import { SignInForm } from "@/components/project-forms";
import { getOwner } from "@/lib/auth";
import { demoMode } from "@/lib/config";

export const metadata: Metadata = { title: "Owner sign-in", robots: { index: false, follow: false } };

export default async function Login() {
  if (demoMode || await getOwner()) redirect("/dashboard");
  return (
    <Shell manage>
      <main className="container login-page">
        <div className="login-card">
          <Link className="back-link" href="/"><ArrowLeft size={16} /> Back to portfolio</Link>
          <span className="stat-icon mint"><LockKeyhole size={20} /></span>
          <h1>Owner sign-in</h1>
          <p>Sign in to sync GitHub and manage your project library.</p>
          <SignInForm />
        </div>
      </main>
    </Shell>
  );
}

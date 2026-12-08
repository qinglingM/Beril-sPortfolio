import { Github } from "@/components/ui/github-icon";
import Link from "next/link";
import { ArrowUpRight, LayoutDashboard } from "lucide-react";
import { signOut } from "@/app/actions";
import { githubOwner } from "@/lib/config";

export function Shell({ children, manage = false, signedIn = false }: {
  children: React.ReactNode; manage?: boolean; signedIn?: boolean;
}) {
  const profile = `https://github.com/${encodeURIComponent(githubOwner)}`;
  return (
    <>
      <header className="site-header">
        <div className="topbar container">
          <Link className="wordmark" href="/" aria-label="béril. home">béril<span>.</span></Link>
          <nav className="main-nav" aria-label="Main navigation">
            <Link href="/" aria-current={!manage ? "page" : undefined}>Portfolio</Link>
            <Link href="/dashboard" aria-current={manage ? "page" : undefined}>Dashboard</Link>
          </nav>
          {signedIn ? (
            <form action={signOut}><button className="button button-outline" type="submit">Sign out</button></form>
          ) : (
            <a className="button button-outline github-top" href={profile} target="_blank" rel="noreferrer">
              <Github size={16} /> <span>GitHub</span> <ArrowUpRight size={13} className="github-arrow" />
            </a>
          )}
        </div>
      </header>
      {children}
      <footer className="site-footer container">
        <Link className="wordmark" href="/" aria-label="béril. home">béril<span>.</span></Link>
        <p>An independent project library.</p>
        <Link className="footer-admin" href="/dashboard"><LayoutDashboard size={15} /> Dashboard</Link>
      </footer>
    </>
  );
}

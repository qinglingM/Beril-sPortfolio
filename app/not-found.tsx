import Link from "next/link";
import { Box } from "lucide-react";
import { Shell } from "@/components/shell";

export default function NotFound() {
  return <Shell><main className="container notice-page"><div className="empty-state">
    <Box size={30} /><h1>Project unavailable</h1><p>This project may have been hidden or removed.</p>
    <Link href="/" className="button button-dark">Back to projects</Link>
  </div></main></Shell>;
}

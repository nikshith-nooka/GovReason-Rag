import { meta } from "@/lib/pages";

export const metadata = meta("/dashboard");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

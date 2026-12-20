import { meta } from "@/lib/pages";

export const metadata = meta("/timeline");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

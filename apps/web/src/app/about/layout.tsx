import { meta } from "@/lib/pages";

export const metadata = meta("/about");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

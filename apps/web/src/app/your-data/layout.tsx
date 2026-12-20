import { meta } from "@/lib/pages";

export const metadata = meta("/your-data");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

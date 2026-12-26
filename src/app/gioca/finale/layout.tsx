import { metadatiGioco } from "@/lib/metadati-giochi";

export const generateMetadata = () => metadatiGioco("finale");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

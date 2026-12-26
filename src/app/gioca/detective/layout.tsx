import { metadatiGioco } from "@/lib/metadati-giochi";

export const generateMetadata = () => metadatiGioco("detective");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

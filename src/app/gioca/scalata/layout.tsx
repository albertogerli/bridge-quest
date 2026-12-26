import { metadatiGioco } from "@/lib/metadati-giochi";

export const generateMetadata = () => metadatiGioco("scalata");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

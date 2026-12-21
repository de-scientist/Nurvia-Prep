import Navbar from "@/app/(web)/includes/navbar";
import Footer from "@/app/(web)/includes/footer";
import { PublicShellPresenceProvider } from "@/components/layout/public-shell";

export default function WebLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <PublicShellPresenceProvider>
        <main className="flex-1 w-full">{children}</main>
      </PublicShellPresenceProvider>
      <Footer />
    </div>
  );
}

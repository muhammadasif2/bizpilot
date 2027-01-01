import { PreferenceButtons } from "@/components/preference-buttons";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 bg-(--card) p-4">
      {children}
      <PreferenceButtons />
    </main>
  );
}

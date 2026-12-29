import { PreferenceButtons } from "@/components/preference-buttons";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-4">
      <div className="text-2xl font-bold text-[#7c6cf2]">BizPilot</div>
      {children}
      <PreferenceButtons />
    </main>
  );
}

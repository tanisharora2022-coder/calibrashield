import { TopNav } from "@/components/layout/TopNav";
import { PolicySettingsStudio } from "@/components/settings/PolicySettingsStudio";

export default function SettingsPage() {
  return (
    <div className="min-h-screen bg-[#e7e6e2] text-[#071e28]">
      <TopNav />
      <main>
        <PolicySettingsStudio />
      </main>
    </div>
  );
}

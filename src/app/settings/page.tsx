import { TopNav } from "@/components/layout/TopNav";
import { PolicySettingsStudio } from "@/components/settings/PolicySettingsStudio";

export default function SettingsPage() {
  return (
    <div className="min-h-screen text-[#f3f1ea]">
      <TopNav />
      <main>
        <PolicySettingsStudio />
      </main>
    </div>
  );
}

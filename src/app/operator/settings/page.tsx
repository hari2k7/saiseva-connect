import { redirect } from "next/navigation";
import { SETTINGS_TABS } from "./tabs";

// /operator/settings opens the first settings tab.
export default function SettingsIndexPage() {
  redirect(SETTINGS_TABS[0].href);
}

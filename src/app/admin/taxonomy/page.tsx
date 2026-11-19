import { redirect } from "next/navigation";

// The old read-only taxonomy view moved to Settings → Categories.
export default function AdminTaxonomyPage() {
  redirect("/operator/settings/categories");
}

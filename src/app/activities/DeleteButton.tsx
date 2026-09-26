"use client";

import { deleteActivityAction } from "../actions";

export default function DeleteButton({ id }: { id: number }) {
  const handleAction = async (formData: FormData) => {
    const res = await deleteActivityAction(id);
    if (res && !res.success) {
      alert(res.error || "Failed to delete activity");
    }
  };
  return (
    <form action={handleAction} className="inline">
      <button
        type="submit"
        className="text-red-600 hover:text-red-900 ml-3"
        onClick={(e) => {
          if (!confirm("Are you sure you want to delete this draft activity? This cannot be undone.")) {
            e.preventDefault();
          }
        }}
      >
        Delete
      </button>
    </form>
  );
}

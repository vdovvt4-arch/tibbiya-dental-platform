"use client";

import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { toggleFavorite } from "@/app/favorites/actions";
import { cn } from "@/lib/utils";

export function FavoriteButton({
  itemType,
  itemId,
  initialFavorited,
  compact = false,
  label,
}: {
  itemType: "subject" | "lecture";
  itemId: string;
  initialFavorited: boolean;
  compact?: boolean;
  label?: string;
}) {
  const [fav, setFav] = useState(initialFavorited);
  const [isPending, startTransition] = useTransition();

  function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const nextVal = !fav;
    setFav(nextVal);
    startTransition(async () => {
      const res = await toggleFavorite(itemType, itemId);
      if (typeof res?.favorited === "boolean") {
        setFav(res.favorited);
      } else if (res?.error) {
        setFav(!nextVal);
      }
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      title={fav ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}
      aria-label={fav ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border transition",
        compact ? "size-8" : "px-3 py-1.5 text-xs font-bold",
        fav
          ? "border-amber-300 bg-amber-50 text-amber-600 hover:bg-amber-100"
          : "border-slate-200 bg-white text-slate-500 hover:border-amber-200 hover:text-amber-600",
        isPending && "opacity-70",
      )}
    >
      <Star className={cn("size-4", fav && "fill-amber-400 text-amber-500")} />
      {label && <span>{fav ? "في المفضلة" : label}</span>}
    </button>
  );
}

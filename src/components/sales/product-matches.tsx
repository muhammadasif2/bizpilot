"use client";

import { useTranslations } from "next-intl";
import { stockStatus } from "@/modules/inventory/domain";
import { money } from "../purchasing/shared";
import type { PosProduct } from "./pos";

type Props = {
  matches: PosProduct[];
  picked: number;
  onPick: (index: number) => void;
  onAdd: (product: PosProduct) => void;
};

/** The list under the POS search box: name, stock and price, one line each. */
export function ProductMatches({ matches, picked, onPick, onAdd }: Props) {
  const t = useTranslations("sales");
  return (
    <div className="matches absolute inset-x-0 top-full z-20 mt-1 max-h-[55vh] overflow-auto p-1.5">
      {matches.map((p, i) => (
        <button
          key={p.id}
          id={`match-${i}`}
          type="button"
          title={p.name}
          aria-current={i === picked}
          className="match"
          onMouseEnter={() => onPick(i)}
          onClick={() => onAdd(p)}
        >
          <span className="min-w-0 flex-1 truncate">{p.name}</span>
          <span className={`match-${stockStatus(String(p.stock), String(p.minStock))} text-sm`}>
            {t("inStock", { quantity: p.stock, unit: p.unit })}
          </span>
          <span className="min-w-16 text-end font-bold whitespace-nowrap">{money(p.price)}</span>
        </button>
      ))}
      {!matches.length && <div className="p-3 text-(--muted)">{t("noMatch")}</div>}
    </div>
  );
}

import { NOTES, summarise, type ClosingFigures } from "@/modules/closing/domain";

const rs = (n: number) => n.toLocaleString("en-PK");

type Row = [label: string, value: number | string, strong?: boolean];

function Block({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <table className="w-full border-collapse" aria-label={title}>
      <thead>
        <tr>
          <th colSpan={2} className="border border-(--line) px-2 py-0.5 text-start">
            {title}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, value, strong], i) => (
          <tr key={i} className={strong ? "font-semibold" : ""}>
            <td className="border border-(--line) px-2 py-0.5">{label}</td>
            <td className="border border-(--line) px-2 py-0.5 text-end">
              {typeof value === "number" ? rs(value) : value}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The report, laid out and labelled like the paper sheet the shop already uses. */
export function ClosingSheet({
  shopName,
  date,
  figures: f,
}: {
  shopName: string;
  date: string;
  figures: ClosingFigures;
}) {
  const s = summarise(f);
  return (
    <div className="printable card p-4 text-sm" dir="ltr" data-testid="sheet">
      <h2 className="text-center text-base font-bold">SHOP SUMMARY</h2>
      <div className="mb-2 flex justify-between">
        <span>SHOP NAME: {shopName}</span>
        <span>DATE: {date.split("-").reverse().join("-")}</span>
      </div>
      <div className="grid grid-cols-2 items-start gap-3">
        <div className="flex flex-col gap-3">
          <Block
            title="D. OF SHOP EXP"
            rows={[...f.expenses.map((e): Row => [e.name, e.amount]), ["T.B.E", s.expense, true]]}
          />
          <Block
            title="PURCHASE"
            rows={[
              ["S.P", f.salePrice],
              ["P.P", f.purchasePrice],
              ["P.T", s.profit, true],
            ]}
          />
          <Block
            title="PARTICULARS"
            rows={[
              ["T.C", s.totalCash],
              ["T.B.E", s.expense],
              ["P.P", f.purchasePrice],
              ["ADV", f.advance],
              ["T.S", s.totalSale, true],
              ["P.I", f.previousCash],
              ["N.S", s.netSale, true],
              ["NS SYS", f.systemSale],
              ["NS SUM", Math.abs(s.difference), true],
              ["(EX/LESS)", s.difference > 0 ? "EXCESS" : s.difference < 0 ? "LESS" : "OK", true],
            ]}
          />
        </div>
        <div className="flex flex-col gap-3">
          <Block
            title="FACTORY BILL"
            rows={[
              ["F.B", f.factoryBill],
              ["T.B.E (-)", s.expense],
              ["T.F.B", s.afterExpense, true],
              ["P.T (+)", s.profit],
              ["GATTA.S", s.gatta, true],
              ["P.PENDING (+)", f.previousPending],
              ["TOTAL", s.payable, true],
              ["PACK (-)", f.pack],
              ["PENDING", s.pending, true],
            ]}
          />
          <Block
            title="CASH IN HAND"
            rows={[
              ["T.C", s.totalCash],
              ["T.F.B / PACK (-)", f.pack],
              ["I.T", s.inHand, true],
            ]}
          />
          <Block
            title="CASH DETAIL"
            rows={[
              ...NOTES.filter((n) => f.notes[`${n}`]).map((n): Row => [
                `${n} × ${f.notes[`${n}`]}`,
                n * f.notes[`${n}`]!,
              ]),
              ["OLD", f.oldCash],
              ["OTHER", f.otherCash],
              ["TOTAL", s.counted, true],
            ]}
          />
        </div>
      </div>
      <div className="mt-8 grid grid-cols-3 gap-4 text-xs">
        {["MOR CASHIER SIGN", "EVE CASHIER SIGN", "B.M SIGN"].map((label) => (
          <div key={label} className="border-t border-(--line) pt-1">
            {label}
          </div>
        ))}
      </div>
    </div>
  );
}

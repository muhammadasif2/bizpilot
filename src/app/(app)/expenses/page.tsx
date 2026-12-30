import { Expenses } from "@/components/finance/expenses";
import { getCtx } from "@/lib/context";
import { listExpenses } from "@/modules/finance/service";

export default async function ExpensesPage() {
  return <Expenses rows={await listExpenses(await getCtx())} />;
}

import Link from 'next/link';
import { requireBoss } from '@/lib/session';
import { getExpenses, EXPENSE_CATEGORIES, EXPENSE_LABEL } from '@/lib/finance';
import { fmtEur } from '@/lib/money';
import { todayInRomania, fmtDayShort } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import { ExpensesHead } from '@/components/panel/ExpenseForm';
import DeleteExpense from '@/components/panel/DeleteExpense';

export const dynamic = 'force-dynamic';

// Toate cheltuielile anului. Aici se adaugă cele generale; ale unui eveniment se trec în fila lui de Bani.
export default async function Expenses({ searchParams }) {
  const session = await requireBoss();
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const current = Number(today.slice(0, 4));
  const year = /^\d{4}$/.test(sp.an || '') && Math.abs(Number(sp.an) - current) <= 10 ? Number(sp.an) : current;
  const list = await getExpenses({ year });
  const total = list.reduce((s, x) => s + x.amount, 0);

  return (
    <>
      <PanelBar session={session} zone="boss" />
      <main className="adm-main">
        <ExpensesHead year={year} categories={EXPENSE_CATEGORIES} today={today} />
        <p className="adm-muted adm-lead">Aici adaugi cheltuielile generale: chirie, marketing, contabilitate. Cheltuiala unui eveniment o treci în fila lui de Bani, ca să intre în profitul lui.</p>
        {list.length === 0 ? (
          <p className="adm-muted adm-card">Nicio cheltuială în {year}.</p>
        ) : (
          <div className="adm-tablewrap adm-card adm-card--flush">
            <table className="adm-evtable">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Categorie</th>
                  <th className="adm-hide-sm">Ce</th>
                  <th className="adm-hide-sm">Eveniment</th>
                  <th className="adm-num">Suma</th>
                  <th aria-label="Șterge" />
                </tr>
              </thead>
              <tbody>
                {list.map((x) => (
                  <tr key={x.id}>
                    <td className="adm-nowrap">{fmtDayShort(x.date)}</td>
                    <td>{EXPENSE_LABEL[x.category]}</td>
                    <td className="adm-hide-sm">{x.description || <span className="adm-muted">-</span>}</td>
                    <td className="adm-hide-sm">{x.eventId ? <Link href={`/boss/evenimente/${x.eventId}?tab=bani`}>{x.eventTitle}</Link> : <span className="adm-muted">general</span>}</td>
                    <td className="adm-num">{fmtEur(x.amount)}</td>
                    <td className="adm-num">
                      <DeleteExpense id={x.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>Total</td>
                  <td className="adm-hide-sm" colSpan={2} />
                  <td className="adm-num">{fmtEur(total)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </main>
    </>
  );
}

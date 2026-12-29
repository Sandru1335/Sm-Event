import Link from 'next/link';
import { requireBoss } from '@/lib/session';
import { getExpenses, EXPENSE_CATEGORIES, EXPENSE_LABEL } from '@/lib/finance';
import { fmtEur } from '@/lib/money';
import { todayInRomania, fmtDayShort } from '@/lib/dates';
import { ExpensesHead } from '@/components/panel/ExpenseForm';
import DeleteExpense from '@/components/panel/DeleteExpense';

export const dynamic = 'force-dynamic';

// Toate cheltuielile anului. Aici se adaugă cele generale; ale unui eveniment se trec în fila lui de Bani.
export default async function Expenses({ searchParams }) {
  await requireBoss();
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const current = Number(today.slice(0, 4));
  const year = /^\d{4}$/.test(sp.an || '') && Math.abs(Number(sp.an) - current) <= 10 ? Number(sp.an) : current;
  const list = await getExpenses({ year });
  const total = list.reduce((s, x) => s + x.amount, 0);

  return (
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
                <th className="adm-hide-sm">Data</th>
                <th>Categorie</th>
                <th className="adm-hide-sm">Ce</th>
                <th className="adm-hide-sm">Eveniment</th>
                <th className="adm-num">Suma</th>
                <th>
                  <span className="sr-only">Șterge</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((x) => (
                <tr key={x.id}>
                  <td className="adm-nowrap adm-hide-sm">{fmtDayShort(x.date)}</td>
                  <td>
                  {EXPENSE_LABEL[x.category]}
                  <span className="adm-muted adm-small adm-block adm-show-sm">{[fmtDayShort(x.date), x.description, x.eventTitle].filter(Boolean).join(' · ')}</span>
                </td>
                  <td className="adm-hide-sm">{x.description}</td>
                  <td className="adm-hide-sm">{x.eventId ? <Link href={`/boss/evenimente/${x.eventId}?tab=bani`}>{x.eventTitle}</Link> : <span className="adm-muted">general</span>}</td>
                  <td className="adm-num">{fmtEur(x.amount)}</td>
                  <td className="adm-num">
                    <DeleteExpense id={x.id} what={`${x.description || EXPENSE_LABEL[x.category]}, ${fmtEur(x.amount)}`} />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                <td className="adm-hide-sm" />
                <td className="adm-hide-sm" colSpan={2} />
                <td className="adm-num">{fmtEur(total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </main>
  );
}

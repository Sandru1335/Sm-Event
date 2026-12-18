import Link from 'next/link';
import { requireBoss } from '@/lib/session';
import { getExpenses, EXPENSE_CATEGORIES, EXPENSE_LABEL } from '@/lib/finance';
import { fmtEur } from '@/lib/money';
import { todayInRomania, fmtDayShort } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import ExpenseForm from '@/components/panel/ExpenseForm';
import DeleteExpense from '@/components/panel/DeleteExpense';

export const dynamic = 'force-dynamic';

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
        <Link href={`/boss/bani?an=${year}`} className="adm-back">
          ← Bani {year}
        </Link>
        <h1 className="adm-title">Cheltuieli {year}</h1>
        <p className="adm-muted adm-lead">
          Toate cheltuielile anului. Aici adaugi cheltuielile generale (chirie, marketing, contabilitate). Pe cele de la un eveniment le treci pe pagina evenimentului, ca să intre în profitul lui.
        </p>

        <ExpenseForm
          categories={EXPENSE_CATEGORIES}
          today={today}
          startOpen={list.length === 0}
        />

        <section className="adm-section">
          <h2 className="adm-h2">
            {list.length} {list.length === 1 ? 'cheltuială' : 'cheltuieli'}, {fmtEur(total)}
          </h2>
          {list.length === 0 ? (
            <p className="adm-muted adm-card">Nicio cheltuială în {year}.</p>
          ) : (
            <div className="adm-card adm-scroll">
              <table className="adm-fin adm-fin--list">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Ce</th>
                    <th>Suma</th>
                    <th aria-label="Șterge" />
                  </tr>
                </thead>
                <tbody>
                  {list.map((x) => (
                    <tr key={x.id}>
                      <td>{fmtDayShort(x.date)}</td>
                      <td>
                        {EXPENSE_LABEL[x.category]}
                        {x.description && <span className="adm-muted">, {x.description}</span>}
                        {x.eventId && (
                          <>
                            {' · '}
                            <Link href={`/boss/evenimente/${x.eventId}`} className="adm-small">
                              {x.eventTitle}
                            </Link>
                          </>
                        )}
                      </td>
                      <td>{fmtEur(x.amount)}</td>
                      <td>
                        <DeleteExpense id={x.id} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  );
}

// Avansul și restul unui contract, cu termenele lor. Aceleași termene apar pe pagina clientului, la Contabilitate și în alerte.
// Fișier fără server și fără bază.

import { addDays } from './calendar.js';
import { todayInRomania } from './dates.js';

// Restul: cu câteva zile înainte de eveniment. Avansul: la câteva zile după contract, dar nu după rest.
// La un contract făcut în ultimul moment, amândouă se plătesc din ziua contractului.
export function paymentPlan(contract, eventDate, settings) {
  if (!contract) return [];
  const made = todayInRomania(new Date(contract.createdAt));
  const beforeEvent = eventDate ? addDays(eventDate, -settings.balanceDays) : '';
  const restDue = beforeEvent && beforeEvent < made ? made : beforeEvent;
  const plan = [];
  if (contract.advance > 0) {
    const due = addDays(made, settings.advanceDays);
    plan.push({ key: 'avans', label: 'Avans', the: 'avansul', amount: contract.advance, due: restDue && restDue < due ? restDue : due, paid: contract.advancePaid });
  }
  const rest = contract.total - contract.advance;
  if (rest > 0) plan.push({ key: 'rest', ...(contract.advance > 0 ? { label: 'Restul', the: 'restul' } : { label: 'Plata', the: 'plata' }), amount: rest, due: restDue, paid: contract.balancePaid });
  return plan;
}

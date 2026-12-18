import { faq } from '@/lib/content';

export default function Faq() {
  return (
    <section className="faq" id="intrebari">
      <h2 className="section-heading">{faq.heading}</h2>
      <div className="faq__list">
        {faq.items.map((item) => (
          <details className="faq__item" key={item.q}>
            <summary>
              <span>{item.q}</span>
              <i className="faq__icon" aria-hidden="true" />
            </summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

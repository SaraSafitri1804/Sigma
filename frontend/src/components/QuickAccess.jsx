import { Link } from 'react-router-dom';
import Icon from './Icon';

// Kartu "folder" horizontal. Tautan ber-hash menggulir ke bagian di halaman yang sama.
export default function QuickAccess({ items }) {
  const scrollToHash = (to) => () => {
    const hash = to.split('#')[1];
    if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' }), 0);
  };

  return (
    <section aria-labelledby="quick-access-title">
      <h2 id="quick-access-title" className="mb-4 text-title-md !font-medium uppercase">Quick Access</h2>
      <div className={`grid grid-cols-2 gap-3 ${items.length === 3 ? 'xl:grid-cols-3' : 'xl:grid-cols-4'}`}>
        {items.map((item, index) => (
          <Link
            key={item.title}
            to={item.to}
            onClick={scrollToHash(item.to)}
            className={`sigma-folder ${index === 0 ? 'sigma-folder-active' : ''}`}
          >
            <Icon name={item.icon} className="text-headline-md" />
            <span className="mt-4 text-label-lg">{item.title}</span>
            <span className="text-body-sm opacity-90">{item.hint}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

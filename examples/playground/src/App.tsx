import { useState, useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';
import { TourGen, type TourGenRouter } from 'tourgen';
import { formatFlowError, validateFlows } from 'tourgen/schema';
import { defaultFlowsJson } from './flows';

// --- Kiçik router: history API + useSyncExternalStore -----------------------

const NAV_EVENT = 'playground:navigate';

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(NAV_EVENT, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(NAV_EVENT, onChange);
  };
}

const getPath = () => window.location.pathname;

function navigate(path: string) {
  if (path === window.location.pathname) return;
  window.history.pushState(null, '', path);
  window.dispatchEvent(new Event(NAV_EVENT));
}

// tourgen startPage və navigate addımları üçün bunu istifadə edir (səhifə yenilənmir).
const router: TourGenRouter = { push: navigate };

function NavLink({ to, tour, children }: { to: string; tour: string; children: ReactNode }) {
  const path = useSyncExternalStore(subscribe, getPath);
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    navigate(to);
  };
  return (
    <a href={to} data-tour={tour} onClick={onClick} className={path === to ? 'active' : undefined}>
      {children}
    </a>
  );
}

// --- Səhifələr -------------------------------------------------------------

function HomePage() {
  const [greetCount, setGreetCount] = useState(0);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [fileName, setFileName] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [note, setNote] = useState('');
  const [notes, setNotes] = useState<string[]>([]);
  const [rows, setRows] = useState(initialRows);

  const saveNote = () => {
    if (note.trim()) setNotes((n) => [...n, note.trim()]);
    setNote('');
    setModalOpen(false);
  };

  return (
    <>
      <section className="card">
        <h2>Əsas elementlər</h2>
        <div className="grid">
          <label>
            Klik
            <button type="button" data-tour="greet" onClick={() => setGreetCount((c) => c + 1)}>
              Salam de {greetCount > 0 && `(${greetCount})`}
            </button>
          </label>
          <label>
            Ad
            <input data-tour="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Adınız" />
          </label>
          <label>
            Şəhər
            <select data-tour="city" value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="">— seçin —</option>
              <option>Bakı</option>
              <option>Gəncə</option>
              <option>Sumqayıt</option>
              <option>Şəki</option>
            </select>
          </label>
          <label>
            Fayl
            <span className="upload" data-tour="file">
              <input type="file" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? '')} />
            </span>
          </label>
        </div>
        <p className="state">
          Vəziyyət: ad = <b>{name || '—'}</b>, şəhər = <b>{city || '—'}</b>, fayl = <b>{fileName || '—'}</b>
        </p>
      </section>

      <section className="card">
        <h2>Modal</h2>
        <button type="button" data-tour="open-modal" onClick={() => setModalOpen(true)}>
          Qeyd əlavə et
        </button>
        <ul data-tour="notes" className="notes">
          {notes.length === 0 ? <li className="muted">Hələ qeyd yoxdur</li> : notes.map((n, i) => <li key={i}>{n}</li>)}
        </ul>
      </section>

      <section className="card">
        <h2>Cədvəl (nth)</h2>
        <table>
          <tbody>
            {rows.map((r) => (
              <tr key={r}>
                <td>{r}</td>
                <td>
                  <button type="button" data-tour="row-delete" onClick={() => setRows((all) => all.filter((x) => x !== r))}>
                    Sil
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length < initialRows.length && (
          <button type="button" className="link" onClick={() => setRows(initialRows)}>
            Sətirləri bərpa et
          </button>
        )}
      </section>

      <section className="card">
        <h2>Uzun siyahı (scroll)</h2>
        <ol className="scroll-box">
          {Array.from({ length: 30 }, (_, i) => (
            <li key={i}>
              <button type="button" className="link" data-tour="scroll-item">
                Element {i + 1}
              </button>
            </li>
          ))}
        </ol>
      </section>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>Yeni qeyd</h3>
            <textarea data-tour="modal-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
            <div className="modal-actions">
              <button type="button" className="link" onClick={() => setModalOpen(false)}>
                Ləğv et
              </button>
              <button type="button" data-tour="modal-save" onClick={saveNote}>
                Yadda saxla
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const initialRows = ['Sətir 1', 'Sətir 2', 'Sətir 3', 'Sətir 4'];

function SettingsPage() {
  const [dark, setDark] = useState(false);
  return (
    <section className="card">
      <h2>Ayarlar</h2>
      <button type="button" data-tour="dark-toggle" aria-pressed={dark} onClick={() => setDark((d) => !d)}>
        Qaranlıq rejim: {dark ? 'açıq' : 'bağlı'}
      </button>
    </section>
  );
}

// --- Flow redaktoru --------------------------------------------------------

const STORAGE_KEY = 'tourgen-playground:flows';

function loadJson(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? defaultFlowsJson;
  } catch {
    return defaultFlowsJson;
  }
}

type Parsed = { flows: unknown[]; errors: string[] };

function parse(json: string): Parsed {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch (e) {
    return { flows: [], errors: [`JSON səhvi: ${(e as Error).message}`] };
  }
  if (!Array.isArray(data)) return { flows: [], errors: ['Massiv olmalıdır: [ { id, name, steps }, ... ]'] };
  return { flows: data, errors: validateFlows(data).errors.map(formatFlowError) };
}

function FlowEditor({ onApply }: { onApply: (p: Parsed) => void }) {
  const [text, setText] = useState(loadJson);
  const [errors, setErrors] = useState(() => parse(text).errors);
  const [saved, setSaved] = useState(false);

  const apply = (json: string) => {
    const result = parse(json);
    setErrors(result.errors);
    setSaved(result.errors.length === 0);
    try {
      localStorage.setItem(STORAGE_KEY, json);
    } catch {
      /* yaddaş əlçatmazdır */
    }
    onApply(result);
  };

  return (
    <section className="card">
      <h2>Flow redaktoru</h2>
      <p className="muted">
        JSON-u dəyişib <b>Tətbiq et</b> basın – flow-lar sağ aşağıdakı paneldə yenilənir. Səhv flow-lar burada və
        konsolda göstərilir, qalanları işləyir.
      </p>
      <textarea
        className="editor"
        spellCheck={false}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setSaved(false);
        }}
      />
      <div className="editor-actions">
        <button type="button" onClick={() => apply(text)}>
          Tətbiq et
        </button>
        <button
          type="button"
          className="link"
          data-tour="editor-reset"
          onClick={() => {
            setText(defaultFlowsJson);
            apply(defaultFlowsJson);
          }}
        >
          Default-a qaytar
        </button>
        {saved && <span className="ok">✓ Tətbiq olundu</span>}
      </div>
      {errors.length > 0 && (
        <pre className="errors">{errors.join('\n')}</pre>
      )}
    </section>
  );
}

// --- Tətbiq ---------------------------------------------------------------

export function App() {
  const path = useSyncExternalStore(subscribe, getPath);
  const [flows, setFlows] = useState(() => parse(loadJson()).flows);

  return (
    <div className="layout">
      <header>
        <strong>tourgen · sınaq meydançası</strong>
        <nav>
          <NavLink to="/" tour="nav-home">
            Ana səhifə
          </NavLink>
          <NavLink to="/settings" tour="nav-settings">
            Ayarlar
          </NavLink>
        </nav>
      </header>
      <main>
        {path === '/settings' ? <SettingsPage /> : <HomePage />}
        <FlowEditor onApply={(p) => setFlows(p.flows)} />
      </main>
      <TourGen flows={flows} router={router} enabled />
    </div>
  );
}

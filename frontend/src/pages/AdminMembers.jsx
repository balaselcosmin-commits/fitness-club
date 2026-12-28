import { useCallback, useState } from 'react';
import { adminApi } from '../api/endpoints.js';
import Field from '../components/Field.jsx';
import Loadable from '../components/Loadable.jsx';
import MembershipList from '../components/MembershipList.jsx';
import Modal from '../components/Modal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { PLAN_NAMES, ROLES } from '../utils/labels.js';

/** Abonamentele unui membru și activarea unuia nou, plătit la recepție. */
function MembershipsDialog({ member, onClose }) {
  const load = useCallback(() => adminApi.userMemberships(member._id), [member._id]);
  const state = useLoad(load);
  const toast = useToast();
  const [plan, setPlan] = useState('monthly');
  const [busy, setBusy] = useState(false);

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminApi.addMembership(member._id, plan);
      toast(`Abonamentul ${PLAN_NAMES[plan]} a fost activat pentru ${member.name}.`);
      state.reload();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={member.name} onClose={onClose}>
      <Loadable state={state} isEmpty={(d) => !d.items.length} empty="Nu are niciun abonament.">
        {({ items }) => <MembershipList items={items} />}
      </Loadable>
      <form className="search" onSubmit={add}>
        <Field label="Abonament nou" as="select" value={plan} onChange={(e) => setPlan(e.target.value)}>
          {Object.entries(PLAN_NAMES).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </Field>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          Activează
        </button>
      </form>
    </Modal>
  );
}

export default function AdminMembers() {
  const { user } = useAuth();
  const toast = useToast();
  const [text, setText] = useState('');
  const [query, setQuery] = useState({ page: 1 });
  const [selected, setSelected] = useState(null);
  const load = useCallback(() => adminApi.users(query), [query]);
  const state = useLoad(load);

  const patch = async (member, changes) => {
    try {
      await adminApi.updateUser(member._id, changes);
      toast(`Contul „${member.name}” a fost actualizat.`);
    } catch (err) {
      toast(err.message, 'error');
    }
    state.reload();
  };
  const search = (e) => {
    e.preventDefault();
    setQuery({ page: 1, ...(text.trim() && { search: text.trim() }) });
  };

  return (
    <>
      <form className="search" role="search" onSubmit={search}>
        <Field
          label="Caută după nume sau e-mail"
          type="search"
          maxLength={80}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          Caută
        </button>
      </form>
      <Loadable state={state} isEmpty={(d) => !d.items.length} empty="Niciun cont găsit.">
        {({ items, page, pages }) => (
          <>
            <div className="panel table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Nume</th>
                    <th>Rol</th>
                    <th>Abonamente</th>
                    <th>Acces</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((m) => {
                    const self = m._id === user._id;
                    return (
                      <tr key={m._id} className={m.active ? undefined : 'inactive'}>
                        <th scope="row">
                          {m.name}
                          <small>{m.email}</small>
                        </th>
                        <td>
                          <select
                            aria-label={`Rolul pentru ${m.name}`}
                            value={m.role}
                            disabled={self}
                            onChange={(e) => patch(m, { role: e.target.value })}
                          >
                            {Object.entries(ROLES).map(([value, name]) => (
                              <option key={value} value={value}>
                                {name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          {m.role === 'member' && (
                            <button
                              type="button"
                              className="btn btn-quiet"
                              onClick={() => setSelected(m)}
                              aria-label={`Abonamentele pentru ${m.name}`}
                            >
                              Vezi
                            </button>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-quiet"
                            disabled={self}
                            onClick={() => patch(m, { active: !m.active })}
                            aria-label={`${m.active ? 'Dezactivează' : 'Reactivează'} contul ${m.name}`}
                          >
                            {m.active ? 'Dezactivează' : 'Reactivează'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <nav className="week-nav" aria-label="Pagini">
                <button
                  type="button"
                  className="btn btn-quiet"
                  disabled={page <= 1}
                  onClick={() => setQuery({ ...query, page: page - 1 })}
                >
                  Înapoi
                </button>
                <span>
                  Pagina {page} din {pages}
                </span>
                <button
                  type="button"
                  className="btn btn-quiet"
                  disabled={page >= pages}
                  onClick={() => setQuery({ ...query, page: page + 1 })}
                >
                  Înainte
                </button>
              </nav>
            )}
          </>
        )}
      </Loadable>
      {selected && <MembershipsDialog member={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

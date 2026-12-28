import { useCallback, useState } from 'react';
import { manageApi } from '../api/endpoints.js';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { nowLocal, weekRange } from '../utils/time.js';
import CheckIn from './CheckIn.jsx';
import ClassForm from './ClassForm.jsx';
import Loadable from './Loadable.jsx';
import ManageClassDialog from './ManageClassDialog.jsx';
import Modal from './Modal.jsx';
import WeekNav from './WeekNav.jsx';
import WeekSchedule from './WeekSchedule.jsx';

/** Orarul administrabil: antrenorul vede clasele proprii, administratorul pe toate. */
export default function ManageSchedule({ role }) {
  const [weekStart, setWeekStart] = useState(() => nowLocal().startOf('week'));
  const [selected, setSelected] = useState(null);
  const [adding, setAdding] = useState(false);
  const [scanning, setScanning] = useState(false);
  const toast = useToast();
  const load = useCallback(() => manageApi.list(role, weekRange(weekStart)), [role, weekStart]);
  const state = useLoad(load);

  const create = async (data) => {
    await manageApi.create(role, data);
    toast('Clasa a fost publicată.');
    setAdding(false);
    state.reload();
  };

  return (
    <>
      <div className="toolbar">
        <WeekNav weekStart={weekStart} onChange={setWeekStart} />
        <div className="toolbar-actions">
          <button type="button" className="btn btn-quiet" onClick={() => setScanning(true)}>
            Check-in cu QR
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            Publică o clasă
          </button>
        </div>
      </div>
      <Loadable state={state} empty="Nu există clase în această săptămână.">
        {(classes) => (
          <WeekSchedule key={weekStart.toISODate()} weekStart={weekStart} classes={classes} onSelect={setSelected} />
        )}
      </Loadable>
      {selected && (
        <ManageClassDialog role={role} gymClass={selected} onClose={() => setSelected(null)} onChanged={state.reload} />
      )}
      {scanning && (
        <Modal title="Check-in" onClose={() => setScanning(false)}>
          <CheckIn role={role} />
        </Modal>
      )}
      {adding && (
        <Modal title="Clasă nouă" onClose={() => setAdding(false)}>
          <ClassForm role={role} submitLabel="Publică clasa" onSubmit={create} />
        </Modal>
      )}
    </>
  );
}

import ManageSchedule from '../components/ManageSchedule.jsx';

export default function TrainerPage() {
  return (
    <>
      <h1>Clasele mele</h1>
      <p className="muted">Alege o clasă ca să vezi participanții și să notezi prezența.</p>
      <ManageSchedule role="trainer" />
    </>
  );
}

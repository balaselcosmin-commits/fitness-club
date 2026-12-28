import { useEffect, useRef, useState } from 'react';
import { manageApi } from '../api/endpoints.js';
import { formatTime } from '../utils/time.js';
import Field from './Field.jsx';

/** Check-in la recepție: scanare cu camera sau introducerea manuală a codului. */
export default function CheckIn({ role }) {
  const video = useRef(null);
  const [scanning, setScanning] = useState(false);
  const [manual, setManual] = useState('');
  const [result, setResult] = useState(null);

  const submit = async (token) => {
    try {
      const { member, gymClass } = await manageApi.checkIn(role, token.trim());
      const detail = gymClass
        ? `Prezent la ${gymClass.title}, ora ${formatTime(gymClass.startsAt)}, ${gymClass.room}.`
        : 'Acces permis. Nu are o clasă rezervată în următoarele 30 de minute.';
      setResult({ ok: true, text: `${member}: ${detail}` });
      setManual('');
    } catch (err) {
      setResult({ ok: false, text: err.message });
    }
  };
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });

  useEffect(() => {
    if (!scanning) return undefined;
    let stream;
    let timer;
    let active = true;
    const start = async () => {
      try {
        const { default: jsQR } = await import('jsqr');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const el = video.current;
        el.srcObject = stream;
        await el.play();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        timer = setInterval(() => {
          if (!el.videoWidth) return;
          canvas.width = el.videoWidth;
          canvas.height = el.videoHeight;
          ctx.drawImage(el, 0, 0);
          const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(data, width, height);
          if (code?.data) {
            clearInterval(timer);
            setScanning(false);
            submitRef.current(code.data);
          }
        }, 250);
      } catch {
        if (active) {
          setScanning(false);
          setResult({ ok: false, text: 'Camera nu poate fi folosită. Verifică permisiunea sau introdu codul manual.' });
        }
      }
    };
    start();
    return () => {
      active = false;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [scanning]);

  return (
    <div className="checkin">
      <div role="status">{result && <p className={result.ok ? 'alert alert-ok' : 'alert'}>{result.text}</p>}</div>
      {scanning && <video ref={video} muted playsInline aria-label="Imaginea camerei" />}
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => {
          setResult(null);
          setScanning((s) => !s);
        }}
      >
        {scanning ? 'Oprește camera' : 'Scanează codul QR'}
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (manual.trim()) submit(manual);
        }}
      >
        <Field
          label="Sau lipește codul"
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          autoComplete="off"
        />
        <button type="submit" className="btn btn-quiet">
          Verifică
        </button>
      </form>
    </div>
  );
}

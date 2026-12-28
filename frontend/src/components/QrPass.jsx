import { useEffect, useState } from 'react';
import { authApi } from '../api/endpoints.js';

/** Codul QR de acces. Tokenul expiră în 5 minute, deci este reînnoit automat. */
export default function QrPass() {
  const [pass, setPass] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const { token } = await authApi.qr();
        // Biblioteca se încarcă doar când membrul deschide codul.
        const { default: QRCode } = await import('qrcode');
        const image = await QRCode.toDataURL(token, { width: 440, margin: 1 });
        if (active) {
          setPass({ token, image });
          setError(null);
        }
      } catch (err) {
        if (active) setError(err.message);
      }
    };
    refresh();
    const timer = setInterval(refresh, 4 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  if (error)
    return (
      <p className="alert" role="alert">
        {error}
      </p>
    );
  if (!pass) return <p role="status">Se generează codul…</p>;
  return (
    <figure className="qr">
      <img src={pass.image} alt="Cod QR pentru intrarea în club" width="220" height="220" />
      <figcaption>
        Arată codul la recepție. Se reînnoiește automat.
        <details>
          <summary>Codul ca text</summary>
          <code>{pass.token}</code>
        </details>
      </figcaption>
    </figure>
  );
}

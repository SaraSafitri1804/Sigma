import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import Modal from './Modal';
import Icon from './Icon';
import { useToast } from './Toast';
import { verifyUrl } from '../lib/api';

export default function QrModal({ doc, onClose }) {
  const toast = useToast();
  const url = doc.verify_url || verifyUrl(doc.token);
  const [img, setImg] = useState('');

  useEffect(() => {
    QRCode.toDataURL(url, {
      width: 360,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' },
    }).then(setImg);
  }, [url]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const t = document.createElement('textarea');
      t.value = url;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    toast('Tautan verifikasi disalin.');
  }

  return (
    <Modal
      title="QR Code Verifikasi"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={copy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded border border-brand-blue text-brand-blue hover:bg-light-primary-container/30 font-body text-label-lg cursor-pointer"
          >
            <Icon name="content_copy" className="text-title-md" /> Salin tautan
          </button>
          <a
            href={img}
            download={`qr-${doc.token}.png`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-lg"
          >
            <Icon name="download" className="text-title-md" /> Unduh PNG
          </a>
        </>
      }
    >
      <p className="font-body text-body-sm text-light-on-surface-variant">{doc.name}</p>
      <div className="self-center rounded-md border border-light-outline-variant p-2 bg-white">
        {img ? <img src={img} alt={`QR Code verifikasi untuk ${doc.name}`} className="w-60 h-60" /> : <div className="w-60 h-60" />}
      </div>
      <p className="font-mono text-mono-sm text-brand-blue text-center break-all">{url}</p>
      <p className="font-body text-body-sm text-light-on-surface-variant text-center">
        Pindai dengan kamera HP apa pun untuk membuka halaman verifikasi.
      </p>
    </Modal>
  );
}

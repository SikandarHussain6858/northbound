import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileText, X, ZoomIn } from 'lucide-react';
import { api } from '../../services/api';

interface ReceiptLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  blobUrl: string;
  bookingReference: string;
  customerName: string;
  paymentReference?: string;
}

export const ReceiptLightboxModal: React.FC<ReceiptLightboxModalProps> = ({
  isOpen,
  onClose,
  blobUrl,
  bookingReference,
  customerName,
  paymentReference
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !blobUrl) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-6 font-poppins"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="w-full max-w-4xl flex items-center justify-between gap-3 text-white mb-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <div className="text-sm sm:text-base font-bold truncate">
            {customerName} · <span className="font-mono text-indigo-300">{bookingReference}</span>
          </div>
          {paymentReference && (
            <div className="text-xs text-slate-300 font-mono truncate">
              Ref: {paymentReference}
            </div>
          )}
        </div>
        <div className="flex items-center space-x-2 shrink-0">
          <a
            href={blobUrl}
            download={`receipt-${bookingReference}.jpg`}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt preview"
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div
        className="max-w-[92vw] max-h-[82dvh] flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={blobUrl}
          alt={`Payment receipt for ${bookingReference}`}
          className="max-w-full max-h-[82dvh] object-contain rounded-2xl bg-white shadow-2xl border border-white/20"
        />
      </div>
    </div>,
    document.body
  );
};

interface ReceiptThumbnailProps {
  receiptUrl: string;
  bookingReference: string;
  customerName: string;
  paymentReference?: string;
}

export const ReceiptThumbnail: React.FC<ReceiptThumbnailProps> = ({
  receiptUrl,
  bookingReference,
  customerName,
  paymentReference
}) => {
  const [preview, setPreview] = useState<{ blobUrl: string; mimeType: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setFailed(false);

    void api
      .fetchProtectedFileBlobUrl(receiptUrl)
      .then((res) => {
        createdUrl = res.blobUrl;
        if (active) setPreview(res);
      })
      .catch(() => {
        if (active) {
          setPreview(null);
          setFailed(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [receiptUrl]);

  if (loading) {
    return <div className="w-11 h-11 rounded-lg bg-slate-100 animate-pulse border border-slate-200" />;
  }

  if (failed || !preview) {
    return <span className="text-[11px] text-rose-600 font-medium">Unavailable</span>;
  }

  if (!preview.mimeType.startsWith('image/')) {
    return (
      <a
        href={preview.blobUrl}
        download={`receipt-${bookingReference}`}
        onClick={(e) => e.stopPropagation()}
        className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold"
        title="Download legacy file receipt"
      >
        <FileText className="w-3.5 h-3.5" />
        <span>File</span>
      </a>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setLightboxOpen(true);
        }}
        title="Click to enlarge receipt"
        className="w-11 h-11 rounded-lg border border-slate-200 overflow-hidden bg-slate-50 relative group/thumb cursor-zoom-in shadow-2xs hover:ring-2 hover:ring-indigo-500/40 transition-all block"
      >
        <img
          src={preview.blobUrl}
          alt={`Receipt ${bookingReference}`}
          className="w-full h-full object-cover"
        />
        <span className="absolute inset-0 bg-black/0 group-hover/thumb:bg-black/35 transition-colors flex items-center justify-center">
          <ZoomIn className="w-3.5 h-3.5 text-white opacity-0 group-hover/thumb:opacity-100 transition-opacity" />
        </span>
      </button>

      <ReceiptLightboxModal
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        blobUrl={preview.blobUrl}
        bookingReference={bookingReference}
        customerName={customerName}
        paymentReference={paymentReference}
      />
    </>
  );
};

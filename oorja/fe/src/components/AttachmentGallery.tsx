import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Eye, FileText, Loader2, Trash2, X, ZoomIn } from "lucide-react";
import {
  ApiError,
  fetchProtectedFileBlobUrl,
  openAdminFile,
  openCustomerFile,
  type BookingAttachment
} from "../lib/api";

export function isImageAttachment(a: Pick<BookingAttachment, "contentType" | "fileName">): boolean {
  if (a.contentType && a.contentType.toLowerCase().startsWith("image/")) return true;
  return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(a.fileName || "");
}

function formatBytes(bytes: number | null | undefined) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function useAttachmentSrc(attachment: BookingAttachment, role: "customer" | "admin", skipInitial = false) {
  const [src, setSrc] = useState<string | null>(() => (skipInitial ? null : attachment.fileUrl || null));
  const [loading, setLoading] = useState<boolean>(() => !skipInitial && !attachment.fileUrl);
  const [failed, setFailed] = useState(false);
  const [triedFallback, setTriedFallback] = useState(false);
  const blobUrlRef = useRef<string | null>(null);

  const authPath = role === "admin" ? attachment.url : attachment.customerUrl;

  useEffect(() => {
    let cancelled = false;
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }

    if (skipInitial) {
      setLoading(false);
      return () => {};
    }

    if (attachment.fileUrl) {
      setSrc(attachment.fileUrl);
      setLoading(false);
      setFailed(false);
      setTriedFallback(false);
      return () => {
        if (blobUrlRef.current) {
          URL.revokeObjectURL(blobUrlRef.current);
          blobUrlRef.current = null;
        }
      };
    }

    setLoading(true);
    setFailed(false);
    setTriedFallback(true);

    fetchProtectedFileBlobUrl(authPath, role)
      .then(blobUrl => {
        if (cancelled) {
          URL.revokeObjectURL(blobUrl);
          return;
        }
        blobUrlRef.current = blobUrl;
        setSrc(blobUrl);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, [attachment.id, attachment.fileUrl, authPath, role, skipInitial]);

  const handleImageError = () => {
    if (triedFallback) {
      setFailed(true);
      setLoading(false);
      return;
    }
    setTriedFallback(true);
    setLoading(true);
    fetchProtectedFileBlobUrl(authPath, role)
      .then(blobUrl => {
        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = blobUrl;
        setSrc(blobUrl);
        setLoading(false);
        setFailed(false);
      })
      .catch(() => {
        setFailed(true);
        setLoading(false);
      });
  };

  return { src, loading, failed, handleImageError };
}

function AttachmentImageCard({
  attachment,
  role,
  busy,
  canDelete,
  compact,
  onPreview,
  onDownload,
  onDelete
}: {
  attachment: BookingAttachment;
  role: "customer" | "admin";
  busy: boolean;
  canDelete: boolean;
  compact?: boolean;
  onPreview: (src: string | null) => void;
  onDownload: () => void;
  onDelete?: () => void;
}) {
  const { src, loading, failed, handleImageError } = useAttachmentSrc(attachment, role);

  return (
    <div className={`att-img-card${compact ? " compact" : ""}`}>
      <button
        type="button"
        className="att-img-thumb"
        onClick={() => onPreview(src)}
        title={`View ${attachment.fileName}`}
      >
        {loading && (
          <div className="att-img-placeholder">
            <Loader2 size={18} className="spin" />
          </div>
        )}
        {!loading && failed && (
          <div className="att-img-placeholder">
            <FileText size={20} />
            <span>Preview unavailable</span>
          </div>
        )}
        {!failed && src && (
          <img
            src={src}
            alt={attachment.fileName}
            loading="lazy"
            onError={handleImageError}
          />
        )}
        <span className="att-img-zoom">
          <ZoomIn size={13} />
        </span>
      </button>
      <div className="att-img-meta">
        <div className="att-img-text" title={attachment.fileName}>
          <b>{attachment.fileName}</b>
          {attachment.sizeBytes ? <span>{formatBytes(attachment.sizeBytes)}</span> : null}
        </div>
        <div className="att-img-btns">
          <button type="button" disabled={busy} title="Download" onClick={onDownload}>
            <Download size={13} />
          </button>
          {canDelete && onDelete && (
            <button type="button" className="danger" disabled={busy} title="Delete" onClick={onDelete}>
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function AttachmentGallery({
  attachments,
  role,
  busyId,
  compact,
  onDelete
}: {
  attachments: BookingAttachment[];
  role: "customer" | "admin";
  busyId?: number | null;
  compact?: boolean;
  onDelete?: (attachmentId: number, fileName: string) => void;
}) {
  const [preview, setPreview] = useState<{ attachment: BookingAttachment; src: string | null } | null>(null);
  const [localBusyId, setLocalBusyId] = useState<number | null>(null);

  if (!attachments || attachments.length === 0) return null;

  const images = attachments.filter(isImageAttachment);
  const files = attachments.filter(a => !isImageAttachment(a));
  const effectiveBusy = busyId ?? localBusyId;

  const openFile = async (a: BookingAttachment, mode: "view" | "download") => {
    setLocalBusyId(a.id);
    try {
      if (role === "admin") {
        await openAdminFile(a.url, a.fileName, mode);
      } else {
        await openCustomerFile(a.customerUrl, a.fileName, mode);
      }
    } catch (e) {
      alert(e instanceof ApiError ? e.message : "Couldn't open this file.");
    } finally {
      setLocalBusyId(null);
    }
  };

  return (
    <div className="att-gallery">
      {images.length > 0 && (
        <div className={`att-img-grid${compact ? " compact" : ""}`}>
          {images.map(a => {
            const canDelete = Boolean(onDelete && (role === "admin" || a.customerDeletable));
            return (
              <AttachmentImageCard
                key={a.id}
                attachment={a}
                role={role}
                busy={effectiveBusy === a.id}
                canDelete={canDelete}
                compact={compact}
                onPreview={src => setPreview({ attachment: a, src })}
                onDownload={() => openFile(a, "download")}
                onDelete={onDelete ? () => onDelete(a.id, a.fileName) : undefined}
              />
            );
          })}
        </div>
      )}

      {files.length > 0 && (
        <ul className="booking-doc-list">
          {files.map(a => {
            const canDelete = Boolean(onDelete && (role === "admin" || a.customerDeletable));
            return (
              <li key={a.id} className="booking-doc-row">
                <FileText size={15} />
                <div className="booking-doc-info">
                  <b>{a.fileName}</b>
                  <span>{formatBytes(a.sizeBytes)}</span>
                </div>
                <button type="button" disabled={effectiveBusy === a.id} title="View" onClick={() => openFile(a, "view")}>
                  <Eye size={14} />
                </button>
                <button type="button" disabled={effectiveBusy === a.id} title="Download" onClick={() => openFile(a, "download")}>
                  <Download size={14} />
                </button>
                {canDelete && onDelete && (
                  <button
                    type="button"
                    className="danger"
                    disabled={effectiveBusy === a.id}
                    title="Delete"
                    onClick={() => onDelete(a.id, a.fileName)}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {preview && (
        <LightboxModal
          attachment={preview.attachment}
          initialSrc={preview.src}
          role={role}
          onDownload={() => openFile(preview.attachment, "download")}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}

function LightboxModal({
  attachment,
  initialSrc,
  role,
  onDownload,
  onClose
}: {
  attachment: BookingAttachment;
  initialSrc: string | null;
  role: "customer" | "admin";
  onDownload: () => void;
  onClose: () => void;
}) {
  const { src, loading, failed, handleImageError } = useAttachmentSrc(attachment, role, Boolean(initialSrc));
  const displaySrc = src || initialSrc;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="att-lightbox" onClick={onClose} role="dialog" aria-modal="true">
      <div className="att-lightbox-card" onClick={e => e.stopPropagation()}>
        <div className="att-lightbox-head">
          <div className="att-lightbox-title">
            <b>{attachment.fileName}</b>
            {attachment.sizeBytes ? <span>{formatBytes(attachment.sizeBytes)}</span> : null}
          </div>
          <div className="att-lightbox-actions">
            <button type="button" className="btn btn-ghost sm" onClick={onDownload}>
              <Download size={14} /> Download
            </button>
            <button type="button" className="btn btn-ghost sm" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="att-lightbox-body">
          {loading && !displaySrc && <Loader2 size={24} className="spin" />}
          {failed && !displaySrc && (
            <p className="muted">Unable to load image preview. Try downloading the file.</p>
          )}
          {displaySrc && (
            <img src={displaySrc} alt={attachment.fileName} onError={handleImageError} />
          )}
        </div>
      </div>
    </div>
  );
}

export function LocalFilePreviews({ files }: { files: File[] }) {
  const previews = useMemo(
    () =>
      files.map(file => ({
        file,
        isImage: file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(file.name),
        url: file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(file.name)
          ? URL.createObjectURL(file)
          : null
      })),
    [files]
  );

  useEffect(() => {
    return () => {
      previews.forEach(p => {
        if (p.url) URL.revokeObjectURL(p.url);
      });
    };
  }, [previews]);

  if (files.length === 0) return null;

  return (
    <div className="att-local-grid">
      {previews.map((p, idx) => (
        <div key={`${p.file.name}_${idx}`} className="att-local-item">
          {p.isImage && p.url ? (
            <img src={p.url} alt={p.file.name} />
          ) : (
            <div className="att-local-doc"><FileText size={18} /></div>
          )}
          <span title={p.file.name}>{p.file.name}</span>
        </div>
      ))}
    </div>
  );
}

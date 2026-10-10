'use client';
import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Maximize2, X } from 'lucide-react';
import type { ArchiveProduct } from '@/lib/archive';

export function ScreenshotGallery({
  screenshots,
  name,
}: {
  screenshots: NonNullable<ArchiveProduct['screenshots']>;
  name: string;
}) {
  const images = [...screenshots].sort((a, b) => a.sort_order - b.sort_order);
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const image = images[selected];
  useEffect(() => {
    if (!expanded) return;
    dialog.current?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
      dialog.current?.close();
      opener.current?.focus();
    };
  }, [expanded]);
  if (!image) return null;
  const caption = (
    <>
      <span>
        {image.caption ?? `${name} interface`}
        {image.attribution && ` · ${image.attribution}`}
      </span>
      {image.source_url && (
        <a href={image.source_url} target="_blank" rel="noreferrer">
          Source <ExternalLink size={14} />
        </a>
      )}
    </>
  );
  return (
    <div className="screenshot-gallery">
      <figure className="record-screenshot">
        <button
          type="button"
          ref={opener}
          className="screenshot-enlarge"
          aria-label={`Enlarge ${name} interface screenshot`}
          onClick={() => setExpanded(true)}
        >
          <img
            src={image.image_url}
            alt={image.caption ?? `${name} interface`}
          />
          <span>
            <Maximize2 size={16} /> Enlarge interface
          </span>
        </button>
        <figcaption>{caption}</figcaption>
      </figure>
      {images.length > 1 && (
        <div
          className="screenshot-thumbnails"
          aria-label="Choose an interface screenshot"
        >
          {images.map((item, index) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected === index}
              aria-label={item.caption ?? `Screenshot ${index + 1}`}
              onClick={() => setSelected(index)}
            >
              <img src={item.image_url} alt="" loading="lazy" />
              <span>{index + 1}</span>
            </button>
          ))}
        </div>
      )}
      <dialog
        ref={dialog}
        className="screenshot-dialog"
        aria-labelledby="screenshot-dialog-title"
        onCancel={() => setExpanded(false)}
        onClose={() => setExpanded(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setExpanded(false);
        }}
        onKeyDown={(event) => {
          if (
            images.length > 1 &&
            ['ArrowLeft', 'ArrowRight'].includes(event.key)
          ) {
            event.preventDefault();
            setSelected(
              (index) =>
                (index + (event.key === 'ArrowRight' ? 1 : images.length - 1)) %
                images.length,
            );
          }
        }}
      >
        <div className="screenshot-dialog-heading">
          <h2 id="screenshot-dialog-title">{name} interface</h2>
          <button
            type="button"
            aria-label="Close enlarged screenshot"
            onClick={() => setExpanded(false)}
          >
            <X />
          </button>
        </div>
        <figure>
          <img
            src={image.image_url}
            alt={image.caption ?? `${name} interface`}
          />
          <figcaption>{caption}</figcaption>
        </figure>
        {images.length > 1 && (
          <div className="gallery-controls">
            <button
              type="button"
              onClick={() =>
                setSelected(
                  (index) => (index + images.length - 1) % images.length,
                )
              }
            >
              Previous screenshot
            </button>
            <span>
              {selected + 1} of {images.length}
            </span>
            <button
              type="button"
              onClick={() =>
                setSelected((index) => (index + 1) % images.length)
              }
            >
              Next screenshot
            </button>
          </div>
        )}
      </dialog>
    </div>
  );
}

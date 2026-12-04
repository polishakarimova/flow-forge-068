import { useId, useRef, useState } from 'react';
import { contentPlatforms } from '@/lib/contentWorkspaceFormats';

const extraIds = ['vk', 'article'];

type Props = {
  platform: string;
  format: string;
  onPlatform: (id: string) => void;
  onFormat: (id: string) => void;
};

export function ContentPlatformBar({ platform, format, onPlatform, onFormat }: Props) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreId = useId();
  const moreButton = useRef<HTMLButtonElement>(null);
  const current = contentPlatforms.find(item => item.id === platform);
  const visible = contentPlatforms.filter(item => !extraIds.includes(item.id) || item.id === platform);
  const extra = contentPlatforms.filter(item => extraIds.includes(item.id));
  const formats = current && current.formats.length > 1 ? [{ id: 'all', label: 'Все форматы' }, ...current.formats] : [];

  function closeMore() {
    setMoreOpen(false);
    moreButton.current?.focus();
  }

  return (
    <div>
      <div className="cw-platforms" role="group" aria-label="Площадки">
        {visible.map(item => (
          <button key={item.id} type="button" aria-label={item.label} aria-pressed={platform === item.id}
            onClick={() => { onPlatform(item.id); setMoreOpen(false); }}>
            {item.id === 'instagram' ? (
              <span className="cw-lockup" aria-hidden="true">
                <img className="cw-symbol" src="/icons/content-workspace/insta-symbol.svg" alt="" />
                <img className="cw-word cw-instagram" src="/icons/content-workspace/insta-word.svg" alt="" />
              </span>
            ) : item.id === 'telegram' ? (
              <span className="cw-lockup" aria-hidden="true">
                <img className="cw-symbol" src="/icons/content-workspace/telegram.svg" alt="" />
                Telegram
              </span>
            ) : item.id === 'youtube' ? (
              <span className="cw-lockup" aria-hidden="true">
                <img className="cw-youtube-for-light" src="/icons/content-workspace/youtube-dark-word.svg" alt="" />
                <img className="cw-youtube-for-dark" src="/icons/content-workspace/youtube-white-word.svg" alt="" />
              </span>
            ) : item.id === 'threads' ? (
              <span className="cw-lockup cw-threads" aria-hidden="true">
                <img src="/icons/content-workspace/threads.svg" alt="" />
              </span>
            ) : item.label}
          </button>
        ))}
        <div className="cw-more" onKeyDown={event => { if (event.key === 'Escape' && moreOpen) closeMore(); }}>
          <button ref={moreButton} type="button" aria-expanded={moreOpen} aria-controls={moreId}
            onClick={() => setMoreOpen(open => !open)}>＋ Площадки</button>
          <div id={moreId} hidden={!moreOpen} role="group" aria-label="Дополнительные площадки">
            {extra.map(item => (
              <button key={item.id} type="button" aria-pressed={platform === item.id}
                onClick={() => { onPlatform(item.id); closeMore(); }}>{item.label}</button>
            ))}
          </div>
        </div>
      </div>
      {formats.length > 0 && (
        <div className="cw-platform-formats" role="group" aria-label="Форматы">
          {formats.map(item => (
            <button key={item.id} type="button" aria-pressed={format === item.id}
              onClick={() => onFormat(item.id)}>{item.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

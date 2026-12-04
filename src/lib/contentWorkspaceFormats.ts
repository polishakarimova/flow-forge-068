type ContentPlatform = {
  id: string;
  label: string;
  formats: { id: string; label: string }[];
};

export const contentPlatforms: ContentPlatform[] = [
  { id: 'all', label: 'Всё', formats: [] },
  { id: 'instagram', label: 'Instagram', formats: [
    { id: 'reels', label: 'Reels' }, { id: 'stories', label: 'Сторис' },
    { id: 'ig_post', label: 'Посты' }, { id: 'carousel', label: 'Карусели' },
  ] },
  { id: 'telegram', label: 'Telegram', formats: [{ id: 'tg_post', label: 'Посты' }, { id: 'tg_story', label: 'Сторис' }] },
  { id: 'youtube', label: 'YouTube', formats: [{ id: 'youtube', label: 'Видео' }] },
  { id: 'threads', label: 'Threads', formats: [{ id: 'threads', label: 'Threads' }] },
  { id: 'vk', label: 'ВК', formats: [{ id: 'vk', label: 'ВК' }] },
  { id: 'article', label: 'Статьи', formats: [{ id: 'article', label: 'Статьи' }] },
];

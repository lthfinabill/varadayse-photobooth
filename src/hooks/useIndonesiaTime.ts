import { useEffect, useState } from 'react';

export function useIndonesiaTime(): string {
  const formatNow = () => {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    return `Indonesia, ${get('day')} ${get('month')} ${get('year')}, ${get('hour')}:${get('minute')}`;
  };

  const [formatted, setFormatted] = useState<string>(formatNow);

  useEffect(() => {
    const timer = setInterval(() => setFormatted(formatNow()), 1000);
    return () => clearInterval(timer);
  }, []);

  return formatted;
}

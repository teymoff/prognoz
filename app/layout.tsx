import './globals.css';
import { ReactNode } from 'react';

export const metadata = {
  title: 'Прогноз',
  description: 'Онлайн домино для 3-4 игроков'
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}

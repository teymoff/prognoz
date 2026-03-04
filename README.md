# Prognoz Demo Projects

В репозитории есть Android-проект `Scorekeeper4` и полноценный веб-лендинг в стиле eSIM-сервиса.

## Веб-сайт (Roamix)
Файлы сайта находятся в папке `web/`:
- `web/index.html`
- `web/styles.css`
- `web/script.js`

### Запуск локально
```bash
cd web
python3 -m http.server 4173
```
Откройте `http://localhost:4173`.

## Android app (оригинальный проект)
- 4 players, names + score buttons (+5/+10/+20/+40, -10/-20/-40)
- Reset Only Points / Reset ALL
- Dark theme (DayNight) and autosave via SharedPreferences
- GitHub Actions builds APK for you

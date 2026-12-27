# Wordrust

Лёгкий настольный текстовый редактор для Windows 10/11. Проект строится на Rust + Tauri 2 + React + TypeScript + TipTap.

> **Статус: ранний прототип.** Сейчас доступны базовое редактирование и внутренний формат `.rwd`. Импорт/экспорт DOCX и PDF ещё не реализованы. Не используйте прототип как замену Word для важных документов.

## Текущие возможности
- Настольная оболочка Tauri 2.
- Интерфейс с лентой вкладок в стиле Microsoft Word.
- Жирный, курсив, подчёркивание и зачёркивание.
- Выравнивание абзацев, маркированные и нумерованные списки.
- Заголовки первого и второго уровня.
- Открытие и сохранение внутреннего формата `.rwd`.
- Сочетание Ctrl+S.

## Стек
- Rust stable
- Tauri 2
- React 18 + TypeScript
- TipTap 2 / ProseMirror
- Vite

## Запуск в Windows 10/11
Требуются Node.js LTS, Rust stable (rustup), Microsoft C++ Build Tools и WebView2 Runtime.

```powershell
npm install
npm run tauri dev
```

## Сборка установщиков локально

```powershell
npm run tauri build
```

Tauri создаёт установщики в `src-tauri/target/release/bundle/`.

## Автоматическая сборка GitHub Actions
Workflow `.github/workflows/windows-build.yml` запускается при push в `main`/ `master`, pull request и вручную через **Actions → Build RustWord for Windows → Run workflow**.

После успешной сборки скачайте **RustWord-Windows-installers** в разделе Artifacts конкретного запуска. Workflow собирает NSIS `.exe` и MSI `.msi`. Артефакты Actions хранятся 14 дней.

## План развития
1. Надёжная сборка и тестирование Windows-приложения.
2. Страничная модель A4, поля, колонтитулы и нумерация.
3. Таблицы, изображения, списки и стили.
4. Импорт/экспорт DOCX с проверкой реальных документов Word.
5. Экспорт PDF, формулы, сноски, оглавление и библиография.
6. Тестирование совместимости на наборе сложных DOCX.

## Совместимость DOCX — важное замечание
DOCX — сложный формат: страницы, стили, таблицы, колонтитулы, сноски, формулы и разрывы страниц имеют множество нюансов. Полная совместимость не достигается одним лишь редактором HTML. Перед выпуском необходимо выбрать и интегрировать документный движок, а затем проверять round-trip: открыть DOCX → изменить → сохранить → сравнить результат в Microsoft Word и LibreOffice.


---

Development repository: https://github.com/Fersiya/Wordrust

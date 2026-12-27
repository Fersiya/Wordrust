import { useCallback, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";

const initial = `<h1>Новый документ</h1><p>Добро пожаловать в <strong>Wordrust</strong> — ваш новый текстовый редактор.</p><p>Здесь появятся инструменты для оформления курсовых, отчётов, НИР и обычных документов.</p>`;

export default function App() {
  const [fileName, setFileName] = useState("Без имени");
  const [saved, setSaved] = useState(true);
  const [activeTab, setActiveTab] = useState("Главная");
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] })
    ],
    content: initial,
    onUpdate: () => setSaved(false),
    editorProps: {
      attributes: { class: "page-content", spellcheck: "true" }
    }
  });
  const fileInput = useRef<HTMLInputElement>(null);

  const saveDocument = useCallback(async () => {
    if (!editor) return;
    const data = JSON.stringify(
      { format: "wordrust-json-v1", html: editor.getHTML() },
      null,
      2
    );
    try {
      const path = await save({
        filters: [{ name: "Wordrust document", extensions: ["rwd"] }]
      });
      if (path) {
        await writeTextFile(path, data);
        setFileName(path.split(/[\\/]/).pop() || "Документ");
        setSaved(true);
      }
    } catch {
      // Native Tauri APIs are unavailable in browser preview.
    }
  }, [editor]);

  const openDocument = useCallback(async () => {
    try {
      const path = await open({
        multiple: false,
        filters: [{ name: "Wordrust document", extensions: ["rwd"] }]
      });
      if (typeof path === "string" && editor) {
        const raw = await readTextFile(path);
        const parsed = JSON.parse(raw);
        if (parsed.format === "wordrust-json-v1") {
          editor.commands.setContent(parsed.html);
          setFileName(path.split(/[\\/]/).pop() || "Документ");
          setSaved(true);
        }
      }
    } catch {
      // Browser preview or invalid file.
    }
  }, [editor]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveDocument();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saveDocument]);

  const cmd = (fn: () => void) => {
    fn();
    editor?.commands.focus();
  };

  const button = (
    label: string,
    action: () => void,
    active = false,
    title = label
  ) => (
    <button
      className={`tool ${active ? "active" : ""}`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={action}
      title={title}
    >
      {label}
    </button>
  );

  if (!editor) return null;

  return (
    <div className="app-shell">
      <header className="titlebar">
        <div className="brand">
          <div className="brand-icon">W</div>
          <span>Wordrust</span>
          <span className="beta">PREVIEW</span>
        </div>
        <div className="doc-title">
          {fileName}{saved ? "" : " •"}
        </div>
        <div className="window-actions">
          <span>—</span><span>□</span><span>×</span>
        </div>
      </header>

      <nav className="tabs">
        {["Файл", "Главная", "Вставка", "Макет", "Ссылки", "Рецензирование", "Вид"].map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "tab selected" : "tab"}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>

      <section className="ribbon">
        {activeTab === "Файл" ? (
          <div className="ribbon-group">
            <button className="large-tool" onClick={() => void openDocument()}>
              📂<span>Открыть</span>
            </button>
            <button className="large-tool" onClick={() => void saveDocument()}>
              💾<span>Сохранить</span>
            </button>
            <span className="hint">
              Пока доступен внутренний формат .rwd. Импорт и экспорт DOCX — следующий этап.
            </span>
          </div>
        ) : (
          <>
            <div className="ribbon-group">
              <div className="selects">
                <select
                  aria-label="Стиль"
                  onChange={() => cmd(() => editor.chain().focus().setParagraph().run())}
                >
                  <option>Обычный</option><option>Заголовок</option>
                </select>
                <select aria-label="Шрифт">
                  <option>Arial</option><option>Times New Roman</option><option>Calibri</option>
                </select>
                <select aria-label="Размер">
                  <option>12</option><option>10</option><option>11</option><option>14</option><option>16</option><option>18</option><option>24</option>
                </select>
              </div>
              <div className="tools">
                {button("B", () => cmd(() => editor.chain().focus().toggleBold().run()), editor.isActive("bold"), "Полужирный")}
                {button("I", () => cmd(() => editor.chain().focus().toggleItalic().run()), editor.isActive("italic"), "Курсив")}
                {button("U", () => cmd(() => editor.chain().focus().toggleUnderline().run()), editor.isActive("underline"), "Подчёркивание")}
                {button("S", () => cmd(() => editor.chain().focus().toggleStrike().run()), editor.isActive("strike"), "Зачёркивание")}
              </div>
              <small>Шрифт</small>
            </div>

            <div className="ribbon-group">
              <div className="tools">
                {button("≡", () => cmd(() => editor.chain().focus().setTextAlign("left").run()), editor.isActive({ textAlign: "left" }), "По левому краю")}
                {button("☰", () => cmd(() => editor.chain().focus().setTextAlign("center").run()), editor.isActive({ textAlign: "center" }), "По центру")}
                {button("≣", () => cmd(() => editor.chain().focus().setTextAlign("right").run()), editor.isActive({ textAlign: "right" }), "По правому краю")}
                {button("☷", () => cmd(() => editor.chain().focus().setTextAlign("justify").run()), editor.isActive({ textAlign: "justify" }), "По ширине")}
              </div>
              <small>Абзац</small>
            </div>

            <div className="ribbon-group">
              <div className="tools">
                {button("• Список", () => cmd(() => editor.chain().focus().toggleBulletList().run()), editor.isActive("bulletList"))}
                {button("1. Список", () => cmd(() => editor.chain().focus().toggleOrderedList().run()), editor.isActive("orderedList"))}
                {button("H1", () => cmd(() => editor.chain().focus().toggleHeading({ level: 1 }).run()), editor.isActive("heading", { level: 1 }))}
                {button("H2", () => cmd(() => editor.chain().focus().toggleHeading({ level: 2 }).run()), editor.isActive("heading", { level: 2 }))}
              </div>
              <small>Стили</small>
            </div>

            <div className="ribbon-group">
              <button className="large-tool" onClick={() => void saveDocument()}>💾<span>Сохранить</span></button>
              <button className="large-tool" onClick={() => void openDocument()}>📂<span>Открыть</span></button>
            </div>
          </>
        )}
      </section>

      <main className="workspace">
        <div className="ruler">
          {["0", "2", "4", "6", "8", "10", "12", "14", "16"].map((n) => <span key={n}>{n}</span>)}
        </div>
        <div className="paper-wrap">
          <article className="paper">
            <EditorContent editor={editor} />
          </article>
        </div>
      </main>

      <footer className="statusbar">
        <span>Страница 1</span>
        <span>Русский</span>
        <span>{saved ? "Все изменения сохранены" : "Есть несохранённые изменения"}</span>
        <span className="zoom">100%</span>
      </footer>
      <input ref={fileInput} hidden type="file" />
    </div>
  );
}

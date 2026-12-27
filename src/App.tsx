import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import mammoth from "mammoth";
import DOMPurify from "dompurify";
import HTMLtoDOCX from "html-to-docx";

const initial = `<h1>Новый документ</h1><p>Добро пожаловать в <strong>Wordrust</strong> — ваш новый текстовый редактор.</p><p>Теперь можно открыть простой документ DOCX, отредактировать его и сохранить обратно.</p>`;

type TabName = "Файл" | "Главная" | "Вставка" | "Макет" | "Ссылки" | "Рецензирование" | "Вид";

export default function App() {
  const [fileName, setFileName] = useState("Без имени");
  const [saved, setSaved] = useState(true);
  const [activeTab, setActiveTab] = useState<TabName>("Главная");
  const [notice, setNotice] = useState("Готово");
  const fileInput = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell
    ],
    content: initial,
    onUpdate: () => setSaved(false),
    editorProps: {
      attributes: { class: "page-content", spellcheck: "true" }
    }
  });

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
        setNotice("Документ сохранён");
      }
    } catch (error) {
      setNotice("Не удалось сохранить RWD: " + String(error));
    }
  }, [editor]);

  const openDocument = useCallback(() => {
    fileInput.current?.click();
  }, []);

  const handleFileChange = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !editor) return;
    try {
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith(".rwd")) {
        const parsed = JSON.parse(await file.text());
        if (parsed.format !== "wordrust-json-v1" || typeof parsed.html !== "string") {
          throw new Error("Это не поддерживаемый файл RWD");
        }
        editor.commands.setContent(DOMPurify.sanitize(parsed.html, { USE_PROFILES: { html: true } }));
        setNotice("Внутренний документ открыт");
      } else if (lowerName.endsWith(".docx")) {
        const result = await mammoth.convertToHtml(
          { arrayBuffer: await file.arrayBuffer() },
          {
            styleMap: [
              "p[style-name='Title'] => h1:fresh",
              "p[style-name='Subtitle'] => h2:fresh",
              "p[style-name='Heading 1'] => h1:fresh",
              "p[style-name='Heading 2'] => h2:fresh"
            ]
          }
        );
        const safeHtml = DOMPurify.sanitize(result.value, { USE_PROFILES: { html: true } });
        editor.commands.setContent(safeHtml || "<p></p>");
        const warningCount = result.messages.length;
        setNotice(warningCount ? "DOCX открыт; замечаний преобразования: " + warningCount : "DOCX открыт");
      } else {
        throw new Error("Выберите файл .docx или .rwd");
      }
      setFileName(file.name);
      setSaved(true);
    } catch (error) {
      setNotice("Не удалось открыть файл: " + String(error));
    } finally {
      event.target.value = "";
    }
  }, [editor]);

  const exportDocx = useCallback(async () => {
    if (!editor) return;
    try {
      const html = "<!doctype html><html><head><meta charset='utf-8'><style>" +
        "body{font-family:'Times New Roman';font-size:12pt;line-height:1.5}" +
        "table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:5pt}" +
        "p{margin:0 0 6pt}h1,h2,h3{font-weight:bold}" +
        "</style></head><body>" + editor.getHTML() + "</body></html>";
      const blob = await HTMLtoDOCX(html, null, {
        pageSize: { width: 11906, height: 16838 },
        margins: { top: 1134, right: 850, bottom: 1134, left: 1701 },
        font: "Times New Roman",
        fontSize: "12pt"
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = (fileName.replace(/\.(rwd|docx)$/i, "") || "Документ") + ".docx";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setNotice("DOCX сформирован. Проверьте сложное форматирование в Word.");
    } catch (error) {
      setNotice("Не удалось экспортировать DOCX: " + String(error));
    }
  }, [editor, fileName]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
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

  const button = (label: string, action: () => void, active = false, title = label) => (
    <button
      className={active ? "tool active" : "tool"}
      onMouseDown={(event) => event.preventDefault()}
      onClick={action}
      title={title}
      type="button"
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
        <div className="doc-title">{fileName}{saved ? "" : " •"}</div>
        <div className="window-actions"><span>—</span><span>□</span><span>×</span></div>
      </header>

      <nav className="tabs">
        {(["Файл", "Главная", "Вставка", "Макет", "Ссылки", "Рецензирование", "Вид"] as TabName[]).map((tab) => (
          <button key={tab} className={activeTab === tab ? "tab selected" : "tab"} onClick={() => setActiveTab(tab)}>
            {tab}
          </button>
        ))}
      </nav>

      <section className="ribbon">
        {activeTab === "Файл" && (
          <div className="ribbon-group">
            <button className="large-tool" onClick={openDocument}>📂<span>Открыть DOCX / RWD</span></button>
            <button className="large-tool" onClick={() => void saveDocument()}>💾<span>Сохранить RWD</span></button>
            <button className="large-tool" onClick={() => void exportDocx()}>📄<span>Экспорт DOCX</span></button>
            <span className="hint">DOCX поддерживает базовое преобразование текста, заголовков, списков и таблиц. Сложная вёрстка может измениться.</span>
          </div>
        )}

        {activeTab === "Главная" && (
          <>
            <div className="ribbon-group">
              <div className="selects">
                <select aria-label="Стиль абзаца" onChange={() => cmd(() => editor.chain().focus().setParagraph().run())}>
                  <option>Обычный</option><option>Заголовок</option>
                </select>
                <select aria-label="Шрифт"><option>Times New Roman</option><option>Arial</option><option>Calibri</option></select>
                <select aria-label="Размер шрифта"><option>12</option><option>10</option><option>11</option><option>14</option><option>16</option><option>18</option><option>24</option></select>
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
          </>
        )}

        {activeTab === "Вставка" && (
          <div className="ribbon-group">
            <button className="large-tool" onClick={() => cmd(() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}>▦<span>Таблица 3×3</span></button>
            <span className="hint">Добавляет редактируемую таблицу с заголовочной строкой.</span>
          </div>
        )}

        {activeTab === "Макет" && (
          <div className="ribbon-group layout-info">
            <strong>Страница A4 · книжная ориентация</strong>
            <span>Поля экспорта DOCX: слева 3 см, справа 1,5 см, сверху и снизу 2 см.</span>
            <span>Область редактирования отображается на листе A4.</span>
          </div>
        )}

        {["Ссылки", "Рецензирование", "Вид"].includes(activeTab) && (
          <div className="ribbon-group"><span className="hint">Инструменты этой вкладки будут добавлены в следующих версиях.</span></div>
        )}
      </section>

      <main className="workspace">
        <div className="ruler">{["0", "2", "4", "6", "8", "10", "12", "14", "16"].map((n) => <span key={n}>{n}</span>)}</div>
        <div className="paper-wrap">
          <article className="paper">
            <EditorContent editor={editor} />
          </article>
        </div>
      </main>

      <footer className="statusbar">
        <span>Страница 1 · A4</span>
        <span>Русский</span>
        <span>{saved ? "Изменения сохранены" : "Есть несохранённые изменения"}</span>
        <span className="notice">{notice}</span>
        <span className="zoom">100%</span>
      </footer>

      <input ref={fileInput} hidden type="file" accept=".docx,.rwd" onChange={handleFileChange} />
    </div>
  );
}

import { Palette, Moon, Sun } from "lucide-react";
import { usePreferences } from "../store";
export const palettes = [
  { id: "violet", name: "Violet", color: "#7160df" },
  { id: "ocean", name: "Ocean", color: "#1678bc" },
  { id: "emerald", name: "Emerald", color: "#16836a" },
  { id: "rose", name: "Rose", color: "#bc4d7e" },
  { id: "amber", name: "Amber", color: "#a56c17" },
  { id: "graphite", name: "Graphite", color: "#526174" },
];
export function Appearance() {
  const { dark, palette, readable, motion, toggleTheme, setAppearance } =
    usePreferences();
  return (
    <details className="appearance-control">
      <summary aria-label="Appearance settings">
        <Palette size={19} />
        <span>Appearance</span>
      </summary>
      <section aria-label="App appearance">
        <header>
          <strong>Make it yours</strong>
          <small>Applies across your workspace. Artwork stays unchanged.</small>
        </header>
        <div className="appearance-swatches">
          {palettes.map((p) => (
            <button
              key={p.id}
              aria-label={`${p.name} theme`}
              aria-pressed={(palette || "violet") === p.id}
              onClick={() => setAppearance({ palette: p.id })}
            >
              <span style={{ background: p.color }} />
              {p.name}
            </button>
          ))}
        </div>
        <button onClick={toggleTheme}>
          {dark ? <Sun size={16} /> : <Moon size={16} />}{" "}
          {dark ? "Switch to light mode" : "Switch to dark mode"}
        </button>
        <label>
          <input
            type="checkbox"
            checked={readable !== false}
            onChange={(e) => setAppearance({ readable: e.target.checked })}
          />{" "}
          Bolder, easier-to-read interface
        </label>
        <label>
          <input
            type="checkbox"
            checked={motion !== false}
            onChange={(e) => setAppearance({ motion: e.target.checked })}
          />{" "}
          Interface animations
        </label>
        <small>
          Your device’s reduced-motion preference takes priority. Preferences
          are saved locally.
        </small>
      </section>
    </details>
  );
}

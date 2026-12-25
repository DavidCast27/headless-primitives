import { ComponentDemo } from "../types";
import "../styles/command.css";
import type { CommandSelectDetail, HeadlessCommand } from "@headless-primitives/command";
import type { HeadlessDialog } from "@headless-primitives/dialog";

const COUNTRIES = ["Argentina", "Brazil", "Chile", "Colombia", "Ecuador", "Paraguay", "Uruguay"];

/** Simulates a server that filters and takes a while to answer. */
function searchCountries(query: string): Promise<string[]> {
  const text = query.trim().toLowerCase();
  const results = COUNTRIES.filter((name) => name.toLowerCase().includes(text));
  return new Promise((resolve) => setTimeout(() => resolve(results), 600));
}

export const commandDemo: ComponentDemo = {
  title: "Command",
  description: "Command palette with a search input, grouped items and keyboard selection.",
  html: `
    <div class="command-demo">
      <section class="command-demo-section">
        <h3>Grouped</h3>
        <hp-command id="command-demo-grouped" label="Commands">
          <hp-command-input>
            <input type="text" placeholder="Type a command..." />
          </hp-command-input>
          <hp-command-list>
            <hp-command-group label="Files">
              <hp-command-item value="new-file">New file <kbd>N</kbd></hp-command-item>
              <hp-command-item value="open-file">Open file <kbd>O</kbd></hp-command-item>
              <hp-command-item value="save-all">Save all <kbd>S</kbd></hp-command-item>
              <hp-command-item value="delete-file" disabled>Delete file</hp-command-item>
            </hp-command-group>
            <hp-command-separator></hp-command-separator>
            <hp-command-group label="View">
              <hp-command-item value="toggle-sidebar">Toggle sidebar</hp-command-item>
              <hp-command-item value="toggle-terminal">Toggle terminal</hp-command-item>
              <hp-command-item value="zoom-in">Zoom in</hp-command-item>
              <hp-command-item value="zoom-out">Zoom out</hp-command-item>
            </hp-command-group>
            <hp-command-separator></hp-command-separator>
            <hp-command-group label="Settings">
              <hp-command-item value="theme">Change theme</hp-command-item>
              <hp-command-item value="shortcuts">Keyboard shortcuts</hp-command-item>
            </hp-command-group>
          </hp-command-list>
          <hp-command-empty>No commands found.</hp-command-empty>
        </hp-command>
      </section>

      <section class="command-demo-section">
        <h3>Async results</h3>
        <hp-command id="command-demo-async" filter="none" label="Countries">
          <hp-command-input>
            <input type="text" placeholder="Search countries..." />
          </hp-command-input>
          <hp-command-list></hp-command-list>
          <hp-command-empty>No countries found.</hp-command-empty>
          <hp-command-loading>Searching...</hp-command-loading>
        </hp-command>
      </section>

      <section class="command-demo-section">
        <h3>Inside a dialog</h3>
        <hp-dialog id="command-demo-dialog">
          <hp-dialog-trigger class="command-demo-trigger">
            Open palette <kbd>⌘K / Ctrl K</kbd>
          </hp-dialog-trigger>
          <hp-dialog-backdrop class="command-demo-backdrop"></hp-dialog-backdrop>
          <hp-dialog-content class="command-demo-dialog" aria-label="Command palette">
            <hp-command label="Commands">
              <hp-command-input>
                <input type="text" placeholder="Where to?" />
              </hp-command-input>
              <hp-command-list>
                <hp-command-group label="Go to">
                  <hp-command-item value="home">Home</hp-command-item>
                  <hp-command-item value="projects">Projects</hp-command-item>
                  <hp-command-item value="team">Team</hp-command-item>
                </hp-command-group>
                <hp-command-group label="Account">
                  <hp-command-item value="profile">Profile</hp-command-item>
                  <hp-command-item value="billing">Billing</hp-command-item>
                  <hp-command-item value="sign-out">Sign out</hp-command-item>
                </hp-command-group>
              </hp-command-list>
              <hp-command-empty>No results.</hp-command-empty>
            </hp-command>
          </hp-dialog-content>
        </hp-dialog>
      </section>

      <p>Last executed value: <output id="command-demo-output">none</output></p>
    </div>
  `,
  init: () => {
    const output = document.getElementById("command-demo-output");
    document.querySelectorAll<HeadlessCommand>(".command-demo hp-command").forEach((palette) => {
      palette.addEventListener("hp-select", (event) => {
        // Other components emit hp-select too, and it bubbles
        if (event.target !== palette || !output) return;
        output.textContent = (event as CustomEvent<CommandSelectDetail>).detail.value;
      });
    });

    initAsync(document.querySelector<HeadlessCommand>("#command-demo-async"));
    initDialog(document.querySelector<HeadlessDialog>("#command-demo-dialog"));
  },
};

function initAsync(palette: HeadlessCommand | null) {
  const list = palette?.querySelector("hp-command-list");
  if (!palette || !list) return;
  let lastRequest = 0;

  const search = async (query: string) => {
    const request = ++lastRequest;
    // Without the old results, Enter cannot run one that does not match the new query
    list.replaceChildren();
    palette.loading = true;
    const names = await searchCountries(query);
    // A newer search is in progress
    if (request !== lastRequest) return;
    list.replaceChildren(
      ...names.map((name) => {
        const item = document.createElement("hp-command-item");
        item.textContent = name;
        return item;
      }),
    );
    palette.loading = false;
  };

  palette.addEventListener("input", (event) => {
    void search((event.target as HTMLInputElement).value);
  });
  void search("");
}

function initDialog(dialog: HeadlessDialog | null) {
  const palette = dialog?.querySelector<HeadlessCommand>("hp-command");
  if (!dialog || !palette) return;

  const onShortcut = (event: KeyboardEvent) => {
    // The playground replaces the demo without telling it
    if (!dialog.isConnected) {
      document.removeEventListener("keydown", onShortcut);
      return;
    }
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
    event.preventDefault();
    dialog.open();
  };
  document.addEventListener("keydown", onShortcut);

  palette.addEventListener("hp-select", (event) => {
    if (event.target === palette) dialog.close();
  });
  dialog.addEventListener("hp-close", (event) => {
    // Overlays inside the dialog emit hp-close too
    if (event.target === dialog) palette.search = "";
  });
}

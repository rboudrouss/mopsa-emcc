import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon, DownloadIcon, FileIcon, LayersIcon, Undo2Icon } from "lucide-react";
import { downloadZip, triggerDownload } from "@/lib/download";
import { keepAndLeave, keepIn, leave } from "@/lib/keep";
import { readFile } from "@/lib/mopsa-client";
import { useAppStore } from "@/lib/store";
import { getAllFilePaths } from "@/lib/tree";

/** The files of the session, by path. */
function useSessionFiles() {
  const fileTree = useAppStore((s) => s.fileTree);
  return getAllFilePaths(fileTree).map((f) => f.path);
}

function download(files: string[]) {
  if (files.length === 1) {
    const name = files[0].split("/").pop()!;
    triggerDownload(new Blob([readFile("/" + files[0])], { type: "text/plain" }), name);
    return;
  }
  void downloadZip(
    files.map((path) => ({ path, content: readFile("/" + path) })),
    `${keepIn().name}.zip`,
  );
}

/**
 * The ways out of a temporary session: Keep a copy (at the root, or as in
 * the link; in one workspace; downloaded), and Back to my files.
 */
export function LinkActions() {
  const files = useSessionFiles();
  const fileTree = useAppStore((s) => s.fileTree);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) =>
      root.current && !root.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  const atRoot = files.every((p) => !p.includes("/"));
  const oneWorkspace = fileTree.length === 1 && fileTree[0].isWorkspace;
  const workspace = keepIn().name;
  return (
    <>
      <div ref={root} className="link-menu">
        <button
          className="keep"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          disabled={!files.length}
        >
          Keep a copy <ChevronDownIcon size={13} />
        </button>
        {open && (
          <div className="link-menu-list" role="menu">
            <button role="menuitem" onClick={() => keepAndLeave("as-is")}>
              <FileIcon size={13} />
              <span>
                {atRoot
                  ? `At the root, as ${files.length === 1 ? "a draft" : "drafts"}`
                  : "In my files, as in the link"}
                <span className="muted">
                  {atRoot ? "each file analysed on its own" : "beside my own files"}
                </span>
              </span>
            </button>
            {!oneWorkspace && (
              <button role="menuitem" onClick={() => keepAndLeave("workspace")}>
                <LayersIcon size={13} />
                <span>
                  In a workspace {workspace}/
                  <span className="muted">its files analysed together</span>
                </span>
              </button>
            )}
            <button
              role="menuitem"
              onClick={() => {
                download(files);
                setOpen(false);
              }}
            >
              <DownloadIcon size={13} />
              <span>
                {files.length === 1 ? `Download ${files[0].split("/").pop()}` : "Download as a zip"}
                <span className="muted">nothing kept in this browser</span>
              </span>
            </button>
          </div>
        )}
      </div>
      <button onClick={leave} title="Leave this link and reopen your own files as you left them">
        <Undo2Icon size={13} /> Back to my files
      </button>
    </>
  );
}

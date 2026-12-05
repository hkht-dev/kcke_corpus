/** The "Embed" dialog: live preview, options and the two copyable snippets for one item. Loaded on demand by EmbedButton. */
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Dialog } from "@/components/ui";
import { Configurator } from "./Configurator";
import { EMBED_PAGE, refLabel, type EmbedKind, type EmbedTarget } from "./lib";

const NOUN: Record<EmbedKind, string> = { verse: "verse", letter: "letter", talk: "talk", today: "widget", "daily-verse": "widget" };

export default function EmbedDialog({ open, target, onClose }: { open: boolean; target: EmbedTarget; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} size="xl" className="max-w-5xl" bodyClassName="py-5"
      title={<>Embed this {NOUN[target.kind]}{target.kind === "verse" && target.id && <span className="font-normal text-muted"> · {refLabel(target.id)}</span>}</>}
      description="Show this passage on your own website or blog. The card links back to the full text here."
      footer={<>
        <Link to={EMBED_PAGE} onClick={onClose} className="mr-auto inline-flex items-center gap-1 text-sm text-accent underline-offset-4 hover:underline">All widgets and options<ArrowRight aria-hidden className="size-3.5" /></Link>
        <button type="button" onClick={onClose} className="btn btn-sm">Done</button>
      </>}>
      <Configurator target={target} />
    </Dialog>
  );
}

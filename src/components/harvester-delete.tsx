import { useState } from "react";
import { Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export type DeleteHandler = (
  kind: "source" | "job" | "reference",
  ids: string[],
) => Promise<string | null>;

type Props = {
  kind: Parameters<DeleteHandler>[0];
  ids: string[];
  label: string;
  bulk?: boolean;
  hasImage?: boolean;
  disabled: boolean;
  onDelete: DeleteHandler;
};

export function HarvesterDelete({ kind, ids, label, bulk, hasImage, disabled, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const descriptions = {
    source: "This removes the saved source and its settings. You can only delete a source with no jobs or references.",
    job: "This removes the job from your queue. Your source and acquired references will stay in the archive.",
    reference: hasImage
      ? "This removes the reference and its saved image. If another reference uses the image, the file stays."
      : "This removes the link and its details from your archive.",
  };

  const bulkDetails = {
    source: "Only unused sources can be deleted. Sources linked to jobs or references are kept.",
    job: "Remove these jobs from the queue. Sources and acquired references stay in the archive.",
    reference: "Remove the selected references and any saved images no longer used by other references.",
  };
  const target = bulk ? `${ids.length} selected ${kind}${ids.length === 1 ? "" : "s"}` : kind;
  const unavailable = disabled || ids.length === 0;

  async function confirm() {
    if (pending || unavailable) return;
    setPending(true);
    setError("");
    try {
      const problem = await onDelete(kind, ids);
      if (problem) setError(problem);
      else setOpen(false);
    } catch {
      setError("Could not confirm deletion. Refresh the archive before trying again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setError("");
        setOpen(next);
      }}
    >
      <AlertDialogTrigger asChild>
        <button
          type="button"
          className="harvester-delete"
          aria-label={bulk ? `Delete ${target}` : `Delete ${kind} ${label}`}
          disabled={unavailable}
        >
          <Trash2 aria-hidden="true" size={15} />
          {bulk ? `Delete selected (${ids.length})` : "Delete"}
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent className="harvester-confirm">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {target}?</AlertDialogTitle>
          <AlertDialogDescription>
            {!bulk && <strong>{label}</strong>}
            {bulk ? bulkDetails[kind] : descriptions[kind]} This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p className="harvester-error" role="alert">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <button
            type="button"
            className="primary-button"
            disabled={pending || unavailable}
            onClick={() => void confirm()}
          >
            {pending ? "Deleting…" : `Delete ${target}`}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

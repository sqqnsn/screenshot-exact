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
  id: string,
) => Promise<string | null>;

type Props = {
  kind: Parameters<DeleteHandler>[0];
  id: string;
  label: string;
  hasImage?: boolean;
  disabled: boolean;
  onDelete: DeleteHandler;
};

export function HarvesterDelete({ kind, id, label, hasImage, disabled, onDelete }: Props) {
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

  async function confirm() {
    if (pending || disabled) return;
    setPending(true);
    setError("");
    try {
      const problem = await onDelete(kind, id);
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
          aria-label={`Delete ${kind} ${label}`}
          disabled={disabled}
        >
          <Trash2 aria-hidden="true" size={15} />
          Delete
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent className="harvester-confirm">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {kind}?</AlertDialogTitle>
          <AlertDialogDescription>
            <strong>{label}</strong>
            {descriptions[kind]} This cannot be undone.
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
            disabled={pending || disabled}
            onClick={() => void confirm()}
          >
            {pending ? "Deleting…" : `Delete ${kind}`}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

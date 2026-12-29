import { redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// Session presence only chooses the destination. The authenticated layout
// verifies the user, and every private query still checks its own bearer token.
export async function enterArchive(section: "overview" | "collections" | "pieces") {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error("Your archive session could not be checked.");
  if (data.session) {
    throw redirect({ to: "/archive", search: { section, page: 0 }, replace: true });
  }
}

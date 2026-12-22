import { RecipeProvider } from "@/lib/contexts/recipe-context";
import { AppShell } from "@/components/app-shell";
import { ToastHost } from "@/components/ui";

export default function WorkspaceLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <RecipeProvider>
      <AppShell>
        {children}
        <ToastHost />
      </AppShell>
    </RecipeProvider>
  );
}

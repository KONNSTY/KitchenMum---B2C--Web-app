import { AuthForm } from "@/components/auth-form";
export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  return <AuthForm mode="signup" next={(await searchParams).next} />;
}

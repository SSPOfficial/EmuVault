import AuthForm from "@/components/AuthForm";
import { signup } from "@/lib/auth/actions";

export default function SignupPage() {
  return (<><h1 className="mb-6 text-center text-2xl font-bold">Create account</h1><AuthForm action={signup} mode="signup" /></>);
}

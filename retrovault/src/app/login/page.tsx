import AuthForm from "@/components/AuthForm";
import { login } from "@/lib/auth/actions";

export default function LoginPage() {
  return (<><h1 className="mb-6 text-center text-2xl font-bold">Sign in</h1><AuthForm action={login} mode="login" /></>);
}

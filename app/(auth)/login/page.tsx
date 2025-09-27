import { LoginForm } from "@/app/components/auth/login-form";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In - Domain Name Finder",
  description: "Sign in to your account",
};

export default function LoginPage() {
  return (
    <div className="container flex items-center justify-center">
      <LoginForm />
    </div>
  );
}
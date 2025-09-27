import { RegisterForm } from "@/app/components/auth/register-form";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign Up - Domain Name Finder",
  description: "Create a new account",
};

export default function RegisterPage() {
  return (
    <div className="container flex items-center justify-center">
      <RegisterForm />
    </div>
  );
}
import { Suspense } from "react";
import { AuthForm } from "./AuthForm";

export const metadata = { title: "Inloggen" };

export default function InloggenPage() {
  return (
    <Suspense>
      <AuthForm />
    </Suspense>
  );
}
